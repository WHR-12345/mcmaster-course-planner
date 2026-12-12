"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const engine = require("../extension/engine.js");
const origin = "https://academiccalendars.romcmaster.ca";
const item = {name: "Example (B.Sc.)", type: "undergraduate"};
const home = '<option value="80">Undergraduate Calendar 2027-2028</option>' +
  '<option value="81">School of Graduate Studies Calendar, 2027-2028</option>';
const label = '<span id="acalog-catalog-name">Undergraduate Calendar 2027-2028</span>';
const navigation = label + '<a href="/content.php?catoid=80&navoid=123">Programs (by Degree) and Minors</a>';
const list = label + '<a href="preview_program.php?catoid=80&amp;poid=12">Example (B.Sc.)</a>';
const program = label + '<h1 id="acalog-content">Example (B.Sc.)</h1>' +
  '<h2>Admission</h2><h3>3 units</h3><ul><li>EXAMPLE 1X03</li></ul>' +
  '<h2>Requirements</h2><p>120 units total, of which no more than 48 units may be Level I</p>' +
  '<h3>3 units</h3><ul><li>EXAMPLE 2A03 - Systems</li></ul>' +
  '<h3>3 units</h3><p>from</p><ul><li>EXAMPLE 2B03</li><li>EXAMPLE 2C03</li></ul>' +
  '<h3>6 units from</h3><ul><li>EXAMPLE 3A03</li><li>EXAMPLE 3B03</li><li>EXAMPLE 3C03</li></ul>' +
  '<h3>3 units</h3><ul><li>EXAMPLE 3D03 or EXAMPLE 3E03</li></ul>' +
  '<h2>Requirements for students in 2024 or before</h2><h3>3 units</h3><ul><li>EXAMPLE 3F03</li></ul>';
function client(documents = [], clock = Date) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({url, options});
    const content = documents[calls.length - 1];
    return { status: content ? 200 : 202, text: async () => content || "", url };
  };
  const source = ["catalog.js", "program.js", "calendar-index.js", "calendar.js"]
    .map(file => fs.readFileSync(path.join(__dirname, "../extension", file), "utf8")).join("\n");
  const api = vm.runInNewContext(source + "\nplannerCalendar;", {URL, fetch, setTimeout, clearTimeout, AbortController,Date:clock});
  return {api, calls};
}

test("live program is year-specific, reads explicit requirements only, and makes no personal requests", async () => {
  const {api, calls} = client([home, navigation, list, program]);
  const result = await api.lookup("2027–28", item);
  assert.equal(result.year, "2027-2028");
  assert.equal(result.offline, false);
  assert.equal(result.status, "review");
  const groups = engine.reportGroups(result.groups);
  assert.deepEqual(groups.map(g => g.units), [120, 48, 3, 3, 6]);
  assert.deepEqual(groups.at(-1).codes, ["EXAMPLE 3A03", "EXAMPLE 3B03", "EXAMPLE 3C03"]);
  assert.match(result.groups, /One of/);
  assert.doesNotMatch(result.groups, /1X03|3D03|3E03|3F03/);
  assert.ok(result.source.endsWith("catoid=80&poid=12"));
  assert.equal(calls.length, 4);
  for (const {url,options} of calls) {
    assert.equal(new URL(url).origin, origin);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.doesNotMatch(url, /Example/i);
  }
  await api.lookup(2027, item);
  assert.equal(calls.length, 4);
});

test("missing editions, malformed years and graduate lookups cannot inherit undergraduate rules", async () => {
  const {api,calls} = client([home, navigation]);
  assert.equal((await api.lookup("2026–28", item)).status, "unavailable");
  assert.equal(calls.length, 0);
  assert.equal((await api.lookup(2028, item)).status, "unpublished");
  const earlier = await api.lookup(2021,item);
  assert.equal(earlier.status,"unavailable");
  assert.equal(earlier.source,"https://registrar.mcmaster.ca/undergraduate-calendar-overview/");
  assert.equal(earlier.groups,"");
  const grad = await api.lookup(2027,{...item,type:"graduate"});
  assert.equal(grad.status,"unavailable");
  assert.equal(grad.groups,"");
  assert.equal(api.local(2026,"graduate").programs.length,0);
  assert.ok(calls.some(request=>request.url.endsWith("catoid=81")));
  assert.ok(calls.every(request=>!request.url.includes("preview_program")));
});

test("ignores external links and refuses year, degree and title mismatches", async () => {
  for (const modified of [
    list.replace("preview_program.php","https://example.invalid/preview_program.php"),
    list.replace("catoid=80","catoid=81"),
    list.replace("Example (B.Sc.)","Example (B.A.)"),
    list.replace("2027-2028","2026-2027"),
  ]) {
    const {api,calls} = client([home,navigation,modified,program]);
    assert.equal((await api.lookup(2027,item)).groups,"");
    assert.ok(calls.every(request=>!request.url.includes("preview_program") && !request.url.includes("example.invalid")));
  }
  const duplicate = list + list.replace("poid=12","poid=13");
  assert.equal((await client([home,navigation,duplicate]).api.lookup(2027,item)).status,"ambiguous");
  assert.equal((await client([home,navigation,list,program.replace("2027-2028","2026-2027")]).api.lookup(2027,item)).groups,"");
  assert.equal((await client([home,navigation,list,program.replace("Example (B.Sc.)","Example (B.A.)")]).api.lookup(2027,item)).groups,"");
});

test("an empty HTTP 202 response uses only the chosen year’s PDF, never a student profile or a default program",async()=>{
  const {api} = client();
  for (const year of [2024,2025,2026]) {
    const index = api.local(year);
    assert.ok(index.programs.length >= 280);
    const math = index.programs.find(p=>p.id==="math-stats-honours");
    assert.ok(math);
    const result = await api.lookup(year,math);
    assert.ok(result.offline);
    assert.equal(result.status,"review");
    assert.equal(result.year,year+"-"+(year+1));
    assert.ok(result.source.includes(".pdf#page="));
    assert.match(result.groups,year===2024?/MATH 2X03/:/MATH 2MC3/);
    if(year===2026)assert.match(result.groups,/4 of 17/);
  }
  assert.equal((await api.lookup(2026,item)).status,"not-found");
  assert.equal((await api.lookup(2027,item)).status,"unavailable");
});

test("every packaged degree draft round-trips through the allocation parser",async()=>{
  const {api} = client();
  const index = require("../extension/calendar-index.js");
  for (const year of Object.keys(index).map(Number)) {
    const {programs} = api.local(year);
    assert.equal(programs.length,index[year].length);
    const ids = new Set();
    let withCourses = 0;
    for(const p of programs) {
      assert.ok(!ids.has(p.id));
      ids.add(p.id);
      const result = await api.lookup(year,p);
      assert.equal(result.status,"review",p.name);
      assert.equal(result.source,p.source);
      const groups = engine.reportGroups(result.groups);
      const [,,entries,metadata] = index[year].find(([name])=>name===p.name);
      assert.equal(groups.length,entries.length,p.name);
      if (metadata?.omitted) assert.ok(result.pending.some(text=>text.includes(String(metadata.omitted))),p.name);
      for (const code of metadata?.zero || []) assert.ok(result.pending.some(text=>text.includes(code)),code);
      if(groups.some(g=>g.codes.length))withCourses++;
      const fixed = groups.filter(g=>g.codes.length===1).map(g=>g.codes[0]);
      assert.equal(new Set(fixed).size,fixed.length,p.name);
      for(const g of groups)assert.ok(g.units>0);
    }
    assert.ok(withCourses>=200);
  }
});

test("a pending request retries once, refresh ignores the short-lived public-page cache", async()=>{
  const {api,calls}=client([null, home, navigation, list, program, home, navigation, list, program]);
  const first=await api.lookup(2027,item);
  assert.equal(first.method,"html");
  assert.ok(first.clauses.some(s=>s.includes("3D03")));
  assert.ok(first.pending.some(s=>s.includes("3D03")));
  assert.equal(calls[0].url,calls[1].url);
  assert.equal(calls.length,5);
  const again=await api.lookup(2027,item,{refresh:true});
  assert.equal(again.verified,true);
  assert.equal(calls.length,9);
  assert.ok(calls.every(call=>call.options.cache==="no-store"));
});

test("a future edition can use the exact annual PDF when the program listing is pending", async()=>{
  const src="/mime/media/view/80/35419/UG-Calendar-2027.pdf";
  const annual = navigation +
    '<a href="/mime/media/view/80/35412/Dates.pdf">2027–28 UGRD Calendar Sessional Dates</a>' +
    '<a href="https://example.invalid/mime/media/view/80/35411/Other.pdf">2027-2028 UGRD Calendar</a>' +
    '<a href="/mime/media/view/80/35413/old.pdf">2026-2027 UGRD calendar</a>' +
    '<a href="' + src + '">2027 - 2028 Undergraduate Calendar (PDF)</a>';
  const {api,calls}=client([home,annual,null,null]);
  const index=await api.directory(2027);
  assert.equal(index.pdfSource,origin+src);
  assert.equal(index.programs.length,0);
  const result=await api.lookup(2027,item,{readPdf:async args=>{
    assert.equal(args.source,origin+src);
    assert.equal(args.page,null);
    assert.equal(args.name,item.name);
    assert.equal(args.year,"2027-2028");
    return {verified:true,page:72,groups:"EXAMPLE 2A03 | Required | 3 | EXAMPLE 2A03",
      clauses:["Requirements","3 units","EXAMPLE 2A03","Thesis"],pending:["Thesis"]};
  }});
  assert.equal(result.source,origin+src+"#page=72");
  assert.equal(result.method,"pdf");
  assert.ok(result.groups.includes("2A03"));
  assert.ok(result.pending.includes("Thesis"));
  assert.equal(result.clauses.length,4);
  assert.equal(calls.length,4);
});

test("official registrar metadata can supply an unlisted year but rejects a wrong file or host",async()=>{
  const options = '<select>'+
    '<option value="https://example.invalid/wp-content/uploads/2028/02/UG.pdf">2028/2029</option>'+
    '<option value="https://registrar.mcmaster.ca/wp-content/uploads/2028/02/UG-2026-2027.pdf">2028/2029</option>'+
    '<option value="https://registrar.mcmaster.ca/wp-content/uploads/2028/02/UG-2028-2029.pdf">2028/2029</option></select>';
  const {api}=client([home,options]);
  const result=await api.directory("2028–29");
  assert.equal(result.pdfSource,"https://registrar.mcmaster.ca/wp-content/uploads/2028/02/UG-2028-2029.pdf");
  assert.equal((await api.directory(2029)).status,"unpublished");
});

test("changed or unverified official PDFs never quietly produce old matching groups",async()=>{
  const {api}=client(["<html>unavailable</html>","<html>unavailable</html>"]);
  const math=api.local(2026).programs.find(p=>p.id==="math-stats-honours");
  for(const verified of [true,false]){
    const stale=await api.lookup(2026,math,{readPdf:async options=>{
      assert.equal(options.page,350);
      assert.ok(options.groups.includes("MATH 2C03"));
      assert.ok(options.source.endsWith(".pdf"));
      return {verified,changed:true,groups:"",clauses:["new edition"],pending:["check new note"],notes:["changed source"]};
    }});
    assert.equal(stale.method,"pdf");
    assert.equal(stale.status,"changed");
    assert.equal(stale.changed,true);
    assert.equal(stale.groups,"");
    assert.equal(stale.verified,verified);
    assert.equal(stale.clauses[0],"new edition");
    assert.ok(stale.notes.includes("changed source"));
    assert.ok(!stale.source.includes("#page="));
  }
  const confirmed=await api.lookup(2026,math,{readPdf:async()=>({verified:true})});
  assert.equal(confirmed.method,"pdf");
  assert.equal(confirmed.offline,false);
  assert.match(confirmed.groups,/MATH 2C03/);
  const fallback=await api.lookup(2026,math,{readPdf:async()=>{throw Error("temporary failure");}});
  assert.equal(fallback.method,"snapshot");
  assert.equal(fallback.verified,false);
});

test("current graduate directory is only a search aid and never used for historical rules",async()=>{
  const gs='<span id="acalog-catalog-name">School of Graduate Studies Calendar, 2027-2028</span>';
  const listing='<h3 class="card-title">Chemistry</h3>'+
    '<h5><span class="badge badge-secondary"> MSc</span><span class="badge"> PhD</span></h5>'+
    '<a href="https://gs.mcmaster.ca/program/chemistry/">Program Details</a>';
  const {api}=client([home,gs,listing]);
  const dir=await api.directory(2027,"graduate");
  assert.equal(dir.referenceOnly,true);
  assert.equal(dir.programs.length,2);
  assert.ok(dir.programs.some(p=>p.id==="sgs:Chemistry:PhD"));
  const current=await api.lookup(2027,dir.programs[0]);
  assert.equal(current.groups,"");
  assert.equal(current.programSource,"https://gs.mcmaster.ca/program/chemistry/");
  const older=await api.directory(2026,"graduate");
  assert.equal(older.programs.length,0);
});

test("explicit requirements support lists, variable credits and graduate milestones without guessing",()=>{
  const {api}=client();
  const under=api.parseLines(["Core Course List","• FILM 2C03","• FILM 3D06","• FILM 3E03",
    "Requirements","120 units total","6 units","from","• the Core Course List",
    "3 units from MATH 2LA3 or MATH 2R03","3 units","• FILM 2K03 if approved by advisor",
    "LEVEL IV: 30 UNITS (2026–2027 ONLY)","3 units","• FILM 4N03"]);
  const parsed=engine.reportGroups(under.groups);
  assert.deepEqual(parsed.map(g=>g.units),[120,6,3]);
  assert.equal(parsed[1].kind,"Core");
  assert.deepEqual(parsed[1].codes,["FILM 2C03","FILM 3D06","FILM 3E03"]);
  assert.ok(under.pending.some(s=>s.includes("advisor")));
  assert.ok(!under.groups.includes("4N03"));
  const graduate=api.parseLines(["Degree Requirements","3 units","• MATH 701","6 units","• STATS 702","• STATS 703","Thesis defence"],"graduate");
  assert.equal(engine.reportGroups(graduate.groups)[0].units,3);
  assert.doesNotMatch(graduate.groups,/702|703/);
  assert.ok(graduate.pending.includes("Thesis defence"));
});

const gsLabel = '<span id="acalog-catalog-name">School of Graduate Studies Calendar, 2027-2028</span>';
const gsList = '<h3 class="card-title">Mathematics</h3><h5><span class="badge">MSc</span>' +
  '<span class="badge">PhD</span></h5><a href="https://gs.mcmaster.ca/program/mathematics/">Program Details</a>';
const gsDegree = (degree,id,type) => '<h3 class="card-title"><a href="#detail">' +
  '<div><span></span>Mathematics (' + degree + ')</div></a></h3>' +
  '<div><a href="' + origin + '/preview_program.php?catoid=81&amp;poid=' + id + '">View Graduate Calendar</a>' +
  '<dt>Length</dt><dd>12 months</dd><dt>Type</dt><dd>' + type + '</dd></div>';
const gsMasters = gsDegree("MSc",123,"Course-based, Thesis");
const gsDoctoral = gsDegree("PhD",124,"Thesis");
const gsDetails = '<h2>Degree Options</h2>' + gsMasters + gsDoctoral;
const gsRequirements = gsLabel + '<h1 id="acalog-content">Mathematics (M.Sc.)</h1>' +
  '<h2>Program Requirements</h2><h3>3 units</h3><ul><li>MATH 701</li></ul><p>Complete a thesis defence</p>';
const gsItem = {name:"Mathematics (MSc)",type:"graduate"};

test("calendar outage uses current GS references only, respecting September in Hamilton", async()=>{
  const clock = {now:()=>Date.parse("2027-09-01T02:00:00Z")}; // August 31 in Hamilton
  const {api,calls}=client([null,null,gsList,gsDetails],clock);
  const result=await api.lookup(2026,gsItem);
  assert.equal(result.programType,"Course-based, Thesis");
  assert.equal(result.programSource,"https://gs.mcmaster.ca/program/mathematics/");
  assert.equal(result.referenceOnly,true);
  assert.equal(result.verified,false);
  assert.equal(result.groups,"");
  assert.equal((await api.directory(2025,"graduate")).programs.length,0);
  assert.equal((await api.directory(2027,"graduate")).programs.length,0);
  assert.equal(calls.length,4);
  assert.ok(calls.every(({url})=>!url.includes("preview_program")));
});

test("simultaneous forced refreshes share pending requests, later refresh fetches again",async()=>{
  const {api,calls}=client([home,navigation,list,program,home,navigation,list,program]);
  const lookup=()=>api.lookup(2027,item,{refresh:true});
  const a=await Promise.all([lookup(),lookup()]);
  assert.ok(a.every(x=>x.verified && x.groups));
  assert.equal(calls.length,4);
  assert.ok((await lookup()).verified);
  assert.equal(calls.length,8);
});

test("graduate degree card resolves only the selected degree, cohort and direct calendar",async()=>{
  const {api,calls}=client([home,gsLabel,gsList,gsDetails,gsRequirements]);
  const current=await api.lookup(2027,gsItem);
  assert.equal(current.method,"html");
  assert.equal(current.referenceOnly,false);
  assert.equal(current.verified,true);
  assert.equal(current.source,origin+"/preview_program.php?catoid=81&poid=123");
  assert.equal(current.programType,"Course-based, Thesis");
  assert.match(current.groups,/MATH 701/);
  assert.ok(current.pending.some(s=>s.includes("thesis")));
  assert.equal(calls.length,5);
  assert.ok(calls.every(c=>c.options.credentials==="omit" && c.options.redirect==="error"));
});

test("an unavailable graduate calendar leaves the selected program type as reference only",async()=>{
  const {api}=client([home,gsLabel,gsList,gsDetails,null,null]);
  const current=await api.lookup(2027,{...gsItem,name:"Mathematics (PhD)"});
  assert.equal(current.programSource,"https://gs.mcmaster.ca/program/mathematics/");
  assert.equal(current.source,origin+"/preview_program.php?catoid=81&poid=124");
  assert.equal(current.verified,false);
  assert.equal(current.groups,"");
  assert.equal(current.referenceOnly,true);
  assert.equal(current.programType,"Thesis");
  assert.ok(current.notes.some(s=>s.includes("Thesis")));
  assert.ok(!current.notes.some(s=>s.includes("Course-based")));
});

test("wrong host, stale edition, another degree and duplicate options never supply graduate credits",async()=>{
  for(const details of [gsDoctoral,gsMasters+gsMasters,gsMasters.replace(origin,"https://example.invalid"),
    gsMasters.replace("catoid=81","catoid=80"),gsMasters.replace("poid=123","poid=notnumeric")]){
    const {api,calls}=client([home,gsLabel,gsList,details,gsRequirements]);
    const result=await api.lookup(2027,gsItem);
    assert.equal(result.groups,"");
    assert.equal(result.referenceOnly,true);
    assert.equal(calls.length,4);
    assert.ok(!result.source.includes("poid="));
  }
  for(const content of [gsRequirements.replace("2027-2028","2026-2027"),gsRequirements.replace("M.Sc.","PhD")]){
    const {api}=client([home,gsLabel,gsList,gsDetails,content]);
    const result=await api.lookup(2027,gsItem);
    assert.equal(result.groups,"");
    assert.equal(result.referenceOnly,true);
    assert.ok(!result.source.includes("poid="));
  }
});
