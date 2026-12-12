// Fixed school domains, bounded public document paths, no user-supplied headers,
// authentication, redirects or arbitrary fetch targets.
const endpoints = {
  registrar:"https://registrar.mcmaster.ca",
  calendar:"https://academiccalendars.romcmaster.ca",
  graduate:"https://gs.mcmaster.ca"
};
export function schoolSource(path) {
  const match = /^\/school\/(registrar|calendar|graduate)(\/.*)$/.exec(path);
  if (!match) return null;
  const [,site,file] = match;
  const valid = site === "registrar" ?
    /^\/(?:dates-and-deadlines|undergraduate-calendar-overview)\/$/.test(file) ||
    /^\/wp-content\/uploads\/20\d\d\/\d\d\/[\w+.-]{1,140}\.pdf$/i.test(file) && /ug|undergraduate|calendar/i.test(file.split("/").at(-1)) :
    site === "graduate" ? /^\/(?:programs|program\/[a-z0-9-]{1,100})\/$/.test(file) :
    /^\/(?:index\.php\?catoid=\d{1,4}|content\.php\?catoid=\d{1,4}&navoid=\d{1,8}|preview_program\.php\?catoid=\d{1,4}&poid=\d{1,8}|mime\/media\/view\/\d{1,4}\/\d{1,8}\/[\w+.-]{1,140}\.pdf)?$/i.test(file);
  return valid ? endpoints[site]+file : null;
}
export async function schoolDocument(request,get=fetch) {
  const url=new URL(request.url);
  const source=schoolSource(url.pathname+url.search);
  if (!source || request.method!=="GET") return new Response(null,{status:404});
  const isPdf=/\.pdf$/i.test(source);
  const max=isPdf ? 32*1024*1024 : 5000000;
  const fail=()=>new Response(null,{status:503,headers:{"Cache-Control":"no-store"}});
  try {
    const result=await get(source,{method:"GET",redirect:"error",credentials:"omit",
      headers:{Accept:isPdf?"application/pdf":"text/html"},signal:AbortSignal.timeout(isPdf?13500:6000),
      cf:{cacheTtlByStatus:{"200-200":300,"201-599":-1}}});
    if(result.status!==200 || !result.body || (result.url && result.url!==source) ||
      Number(result.headers.get("content-length"))>max)return fail();
    const kind=result.headers.get("content-type")||"";
    if(isPdf ? !/application\/(pdf|octet-stream)/i.test(kind) : !/text\/html/i.test(kind))return fail();
    let size=0;
    const bounded=result.body.pipeThrough(new TransformStream({
      transform(chunk,controller) {
        if((size+=chunk.byteLength)>max)throw new Error("Document too large");
        controller.enqueue(chunk);
      }
    }));
    // Never serve third-party HTML as executable content on the planner origin.
    return new Response(bounded,{headers:{
      "Content-Type":"application/octet-stream","Content-Disposition":"attachment",
      "X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy":"same-origin","Cache-Control":"no-store"
    }});
  } catch {return fail();}
}
