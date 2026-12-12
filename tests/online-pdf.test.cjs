"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const pdf = require("../extension/online-pdf.js");

test("PDF retrieval accepts only official HTTPS PDF endpoints and drops page anchors", () => {
  const source = "https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf";
  assert.equal(pdf.official(source+"#page=30"),source);
  for (const url of ["http://registrar.mcmaster.ca/ug.pdf","https://user@gs.mcmaster.ca/a.pdf",
    "https://registrar.mcmaster.ca.example.com/a.pdf","https://gs.mcmaster.ca:444/a.pdf",
    "https://academiccalendars.romcmaster.ca/previews.php?file=ug.pdf"]) assert.throws(()=>pdf.official(url));
});

test("unknown PDF must match the selected year, university and degree type", () => {
  const cover = "McMaster University Undergraduate Calendar 2026 – 2027";
  const valid = text => pdf.editionMatches(text,"2026-2027","undergraduate");
  assert.ok(valid(cover));
  assert.equal(valid(cover+" and 2025-2026"),false);
  assert.equal(valid(cover.replace("McMaster","Other")),false);
  assert.equal(valid(cover.replace("2026 – 2027","2025–2026")),false);
  assert.equal(pdf.editionMatches(cover,"2026-2027","graduate"),false);
  assert.equal(pdf.editionMatches(cover.replace("Undergraduate","Graduate Studies"),"2026-2027","graduate"),true);
});

test("a page hint never selects the next degree or a neighbouring option", async () => {
  const heading = (text,y=600)=>({text,x:20,y,heading:true});
  const pages = [
    [heading("Chemistry (B.Sc.)"),{text:"Requirements"},{text:"90 units total"}],
    [heading("Honours Chemistry"),heading("(B.Sc.)",584),{text:"Requirements"}],
    [{text:"120 units total"},heading("Honours Chemistry (Co-op)"),{text:"Placements"}]
  ];
  const book = {doc:{numPages:pages.length},page: async n=>pages[n-1]};
  assert.deepEqual(await pdf.find(book,"Honors Chemistry (B.Sc.)",1,"undergraduate"),
    {page:2,lines:["Requirements","120 units total"]});
  assert.equal(await pdf.find(book,"Chemistry (MSc)",1,"graduate"),null);
});

test("empty HTML or a challenge in place of a PDF never verifies a rule", async t => {
  const original = globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  for (const status of [202,200]) {
    globalThis.fetch=async (url,options)=>{
      assert.equal(options.credentials,"omit");
      assert.equal(options.redirect,"error");
      return new Response("<html>pending</html>",{status});
    };
    await assert.rejects(pdf.readPdf({year:"2026-2027",type:"undergraduate",name:"Test",
      source:"https://registrar.mcmaster.ca/test.pdf",page:1,groups:"Old draft"}),/Unavailable PDF|Not a PDF/);
  }
});
