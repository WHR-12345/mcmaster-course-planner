"use strict";

// Text-only parsing in the extension. Only McMaster public calendars are allowed.
// A calendar that changed must never inherit the previous edition's numeric rules.
const onlineCalendarPDF = (() => {
  const documents = new Map();
  const MAX = 32 * 1024 * 1024;
  const normalize = text => text.normalize("NFKD").toLowerCase().replace(/&/g,"and")
    .replace(/\bhonou?rs?\b/g,"honours").replace(/[^a-z0-9]/g,"");
  const hosts = new Set(["academiccalendars.romcmaster.ca","registrar.mcmaster.ca","gs.mcmaster.ca"]);
  function official(source) {
    const url = new URL(source);
    if (url.protocol !== "https:" || !hosts.has(url.hostname) || url.username || url.password || url.port ||
        !/\.pdf$/i.test(url.pathname)) throw Error("Expected an official calendar PDF");
    url.hash = "";
    return url.href;
  }
  async function download(source) {
    const response = await (typeof plannerPublicFetch === "function" ? plannerPublicFetch : fetch)(official(source), {credentials:"omit",referrerPolicy:"no-referrer",
      cache:"no-cache",redirect:"error",signal:AbortSignal.timeout(15000)});
    if (response.status !== 200 || Number(response.headers.get("content-length")) > MAX) throw Error("Unavailable PDF");
    const chunks = [];
    let size = 0;
    const reader = response.body.getReader();
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if ((size+=value.length)>MAX) { await reader.cancel(); throw Error("Large PDF"); }
      chunks.push(value);
    }
    const data = new Uint8Array(await new Blob(chunks).arrayBuffer());
    if (!new TextDecoder().decode(data.slice(0,6)).startsWith("%PDF-")) throw Error("Not a PDF");
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256",data))]
      .map(n=>n.toString(16).padStart(2,"0")).join("");
    return {data,hash};
  }
  async function openDownloaded(entry) {
    const lib=await import("./vendor/pdfjs/pdf.min.mjs");
    lib.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdfjs/pdf.worker.min.mjs",location.href).href;
    const doc=await lib.getDocument({data:entry.data, isEvalSupported:false, disableFontFace:true,
      useWasm:false, useWorkerFetch:false, stopAtErrors:true}).promise;
    const pages = new Map();
    async function page(n) {
      if(n<1||n>doc.numPages)return [];
      if(!pages.has(n)) pages.set(n,(async()=>{
        const p = await doc.getPage(n);
        const words = (await p.getTextContent()).items;
        const rows=[];
        for (const w of words) {
          if (!w.str?.trim()) continue;
          const [x,y]=w.transform.slice(-2);
          if (y>p.view[3]-24 && doc.numPages>25 && n>2) continue;
          const previous=rows.at(-1);
          const text=w.str.trim();
          const same = previous && Math.abs(previous.y-y)<1.4 && x>=previous.x && x-previous.end<45;
          if (same) {
            previous.text+=(x-previous.end>0.85 || previous.text==="•" ? " ":"")+text;
            previous.end=x+w.width;
          } else rows.push({text,x,y,end:x+w.width,heading:w.height>=10.7 && w.height<18 && /[a-z]/i.test(text)});
        }
        p.cleanup();
        return rows;
      })());
      return pages.get(n);
    }
    return {doc,page};
  }
  async function get(source,refresh) {
    const url=official(source);
    const prev=documents.get(url);
    if (prev && !prev.complete) return prev.promise;
    if (prev && !refresh && prev.until>Date.now()) return prev.promise;
    const ref={complete:false,until:Date.now()+300000};
    ref.promise=download(url).then(async payload=>{
      if(prev) {
        const item=await prev.promise.catch(()=>null);
        if(item?.hash===payload.hash) return item;
        if(item?.pdf) item.pdf.then(p=>p.doc.destroy()).catch(()=>{});
      }
      return payload;
    }).catch(err=>{documents.delete(url);throw err;}).finally(()=>{ref.complete=true;});
    documents.set(url,ref);
    // Keep a small working set while a student compares programs.
    if(documents.size>3) {
      const victim=[...documents.keys()].find(k=>k!==url && documents.get(k).complete);
      if (victim) {
        documents.get(victim).promise.then(async e=>(await e.pdf)?.doc.destroy()).catch(()=>{});
        documents.delete(victim);
      }
    }
    return ref.promise;
  }
  function editionMatches(text,year,type) {
    const normalized=text.toLowerCase().replace(/\s+/g," ").replace(/[–—]/g,"-").replace(/\s*-\s*/g,"-");
    const name = type === "graduate" ? /\bgraduate (?:studies )?calendar\b/ : /\bundergraduate calendar\b/;
    return name.test(normalized) && normalized.includes("mcmaster") &&
      normalized.includes(year) && ![...normalized.matchAll(/\b(20\d\d-20\d\d)\b/g)].some(m=>m[1]!==year);
  }
  function headings(rows) {
    const results=[];
    for(let i=0;i<rows.length;i++) {
      if(!rows[i].heading)continue;
      const start=i;
      let title=rows[i].text;
      while (i+1<rows.length && rows[i+1].heading && i-start<3 && !/\)$/.test(title) &&
        Math.abs(rows[i].x-rows[i+1].x)<20 && Math.abs(rows[i].y-rows[i+1].y)<22) title+=" "+rows[++i].text;
      results.push({title,start,end:i});
    }
    return results;
  }
  function titleMatches(title,name) {
    const key=normalize(name), short=normalize(title);
    return key===short || (key.startsWith("bachelorofscienceinnursing") && key.endsWith(short) && short.includes("stream"));
  }
  async function find(scope,name,hint,type) {
    const {doc,page}=scope;
    const indexes=[];
    const seen=new Set();
    const consider=n=>{if(n>0&&n<=doc.numPages&&!seen.has(n)){seen.add(n);indexes.push(n);}};
    if(hint) for(let i=0;i<=5;i++){consider(hint+i);consider(hint-i);}
    // Without a known page, scan program headings, not course descriptions.
    for(let i=1;i<=Math.min(doc.numPages, type==="graduate"?600:540);i++)consider(i);
    const candidate=async n=>{
      const rows=await page(n);
      const match=headings(rows).find(h=>titleMatches(h.title,name));
      if(!match)return null;
      let part=rows.slice(match.end+1),lines=[];
      for(let offset=0;offset<9;offset++) {
        const end=part.findIndex(r=>r.heading);
        lines.push(...part.slice(0,end<0?part.length:end).map(r=>r.text));
        if(end>=0||n+offset===doc.numPages)return {lines,page:n};
        part=await page(n+offset+1);
      }
      return null;
    };
    for(const n of indexes){const hit=await candidate(n);if(hit)return hit;}
    return null;
  }
  async function openForYear(entry,year,type,known) {
    if(!entry.pdf)entry.pdf=openDownloaded(entry);
    const scope=await entry.pdf;
    if(!known) {
      const cover=(await scope.page(1)).map(r=>r.text).join(" ");
      if (!editionMatches(cover,year,type))return null;
    }
    return scope;
  }
  const knownDigest=(year,type)=>typeof plannerCalendarDigests!=="undefined" && type==="undergraduate" ?
    plannerCalendarDigests[year.slice(0,4)] : "";
  async function readPdf({year,type,name,source,page,groups,refresh=false}) {
    if (typeof publishedData !== "undefined" && publishedData.enabled)
      return publishedData.pdf({year,source,page,groups,refresh});
    const entry=await get(source,refresh);
    const digest=knownDigest(year,type);
    const known=entry.hash===digest;
    const changed=!!digest && !known;
    const confirmed=known && !!page;
    const partial={verified:confirmed,changed,page,groups:confirmed?groups:"",clauses:[],pending:[]};
    try {
      const scope=await openForYear(entry,year,type,known);
      if(!scope)return partial;
      const match=await find(scope,name,page,type);
      if(!match || !match.lines.length)return partial;
      const lines=match.lines.map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);
      const parsed=typeof plannerCalendar!=="undefined" && plannerCalendar.parseLines ?
        plannerCalendar.parseLines(lines,type) : {};
      // An intentionally empty draft (admission only, several pathways, etc.)
      // must stay empty even if the generic reader finds a number in the text.
      const numeric=confirmed ? groups || "" : parsed.groups || "";
      return {verified:true, changed, page:match.page, groups:numeric, clauses:lines,
        // For an identical indexed PDF the structured review list is available.
        // A wrapped page line is not an independent requirement.
        pending:confirmed ? [] : parsed.pending || []};
    } catch { return partial; }
  }
  async function namesFromPDF(year,type,source) {
    const entry=await get(source,false);
    const scope=await openForYear(entry,year,type,knownDigest(year,type)===entry.hash);
    if(!scope)return [];
    if (!scope.names) scope.names=(async()=>{
      const items=new Map();
      for(let n=1;n<=Math.min(scope.doc.numPages,type==="graduate"?600:540);n++){
        for(const {title} of headings(await scope.page(n))) {
          if(!/\((?:B\.|M\.|PH\.D)|^(?:HONOURS COMMERCE|BUSINESS I|ENGINEERING I|SOCIAL SCIENCES I|HUMANITIES I)\b/i.test(title))continue;
          const key=normalize(title);
          const saved=typeof mathStatsProgram!=="undefined" && mathStatsProgram.programs.find(p=>p.type===type && normalize(p.name)===key);
          items.set(key,{name:saved?.name||title,id:saved?.id||(type==="graduate"?"sgs:":"ug:")+title,type,source:official(source)+"#page="+n});
        }
      }
      return [...items.values()];
    })();
    return scope.names;
  }
  async function pages({year,type="undergraduate",source}) {
    const entry=await get(source,false);
    const scope=await openForYear(entry,year,type,knownDigest(year,type)===entry.hash);
    return scope && {numPages:scope.doc.numPages,page:scope.page};
  }
  return {readPdf,namesFromPDF,headings,editionMatches,official,find,pages};
})();
if(typeof module!=="undefined") module.exports=onlineCalendarPDF;
