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
function client(documents = []) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({url, options});
    const content = documents[calls.length - 1];
    return { status: content ? 200 : 202, text: async () => content || "", url };
  };
  const source = ["catalog.js", "program.js", "calendar-index.js", "calendar.js"]
    .map(file => fs.readFileSync(path.join(__dirname, "../extension", file), "utf8")).join("\n");
  const api = vm.runInNewContext(source + "\nplannerCalendar;", {URL, fetch, setTimeout, clearTimeout, AbortController});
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
  const earlier = await api.lookup(2023,item);
  assert.equal(earlier.status,"unavailable");
  assert.equal(earlier.source,"https://registrar.mcmaster.ca/undergraduate-calendar-overview/");
  assert.equal(earlier.groups,"");
  const grad = await api.lookup(2027,{...item,type:"graduate"});
  assert.equal(grad.status,"unavailable");
  assert.equal(grad.groups,"");
  assert.equal(api.local(2026,"graduate").programs.length,0);
  assert.ok(calls.at(-1).url.endsWith("catoid=81"));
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
    assert.equal(calls.length,3);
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
  for (const year of [2024,2025,2026]) {
    const {programs} = api.local(year);
    const ids = new Set();
    let withCourses = 0;
    for(const p of programs) {
      assert.ok(!ids.has(p.id));
      ids.add(p.id);
      const result = await api.lookup(year,p);
      assert.equal(result.status,"review",p.name);
      assert.equal(result.source,p.source);
      const groups = engine.reportGroups(result.groups);
      if(groups.some(g=>g.codes.length))withCourses++;
      const fixed = groups.filter(g=>g.codes.length===1).map(g=>g.codes[0]);
      assert.equal(new Set(fixed).size,fixed.length,p.name);
      for(const g of groups)assert.ok(g.units>0);
    }
    assert.ok(withCourses>=200);
  }
});
