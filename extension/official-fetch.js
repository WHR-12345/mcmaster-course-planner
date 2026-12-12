"use strict";

// The extension reads school pages with its declared host permissions.
// A web page must use its own narrowly scoped public-document endpoint.
async function plannerPublicFetch(source, options) {
  if (location.protocol === "file:") throw Error("Offline file");
  if (!/^https?:$/.test(location.protocol)) return fetch(source,options);
  const aliases = {
    "https://academiccalendars.romcmaster.ca":"calendar",
    "https://registrar.mcmaster.ca":"registrar",
    "https://gs.mcmaster.ca":"graduate"
  };
  const url = new URL(source);
  const service = aliases[url.origin];
  if (!service || url.username || url.password) throw Error("Unknown source");
  const path = "/school/" + service + url.pathname + url.search;
  const response = await fetch(path, {...options,credentials:"omit",mode:"same-origin",redirect:"error"});
  if (response.url && response.url !== new URL(path,location.origin).href) throw Error("Unverified response");
  // Return only the bytes. The calling code verifies the edition and program.
  return new Response(response.body,{status:response.status,headers:response.headers});
}
