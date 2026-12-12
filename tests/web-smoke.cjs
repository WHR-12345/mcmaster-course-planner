"use strict";
// Run node web/build-site.cjs first, then node tests/web-smoke.cjs. Pass
// --live to check the published project in isolated, unsigned browser contexts.
const { chromium } = require("playwright");
const { readFileSync }=require("node:fs");
const { join }=require("node:path");
const assert=require("node:assert/strict");
const cases=JSON.parse(readFileSync(join(__dirname,"../tools/historical-programs.md"),"utf8")
  .match(/```json\s*([\s\S]+?)```/)[1]).cases;
const url="https://whr-12345.github.io/mcmaster-course-planner/";
const live=process.argv.includes("--live");
const test=require("node:test");
test("published layout loads English with isolated program selections and correct dated evidence",async()=>{
 const browser=await chromium.launch({headless:true,...(process.platform==="win32"?{channel:"msedge"}:{})});
 const errors=[];
 const counts={};
 try{
  for(const [i,sample] of cases.entries()){
   const page=await browser.newPage({locale:i%2?"fr-CA":"zh-CN",viewport:{width:i%2?390:1200,height:880}});
   page.on("pageerror",err=>errors.push(err.message));
   page.setDefaultTimeout(live?14000:3500);
   if(!live)await page.route("**/*",route=>{
     const path=route.request().url().slice(url.length)||"index.html";
     return /^[a-z-]+\.(?:html|js|css|json)$/.test(path) ?
       route.fulfill({path:join(__dirname,"../dist",path)}) : route.abort();
   });
   try{
    await page.goto(url);
    const el=id=>page.locator(id);
    await el("#guide[open]").waitFor();
    assert.equal(await el("#guide-language").inputValue(),"en");
    await page.waitForFunction(()=>document.getElementById("guide-sync").textContent.includes("terms · Checked"));
    await el("#guide button[type=submit]").click();
    assert.equal(await el("#program-selected").innerText(),"");
    await el("#entry-year").selectOption(String(sample.year));
    await el("#program-search").fill(sample.name);
    const option=el("#program-results button").filter({has:page.getByText(sample.name,{exact:true})}).first();
    await option.click();
    await el("#rule-source strong").waitFor();
    const note=await el("#rule-source strong").innerText();
    assert.match(note,/Calendar PDF checked on/,sample.name+" "+note);
    assert.equal(await el("#program-selected").innerText(),sample.name);
    assert.match(await el("#rule-source a").first().getAttribute("href"),new RegExp("#page="+sample.title+"$"));
    const rules=await el("#rule-preview").innerText();
    for(const [, , ...courses] of sample.targets || []) for(const code of courses)
      assert.ok(rules.includes(code),sample.name+" missing "+code);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),sample.name);
    if(i===0){
      await el("#rule-preview button").first().click();
      await el("#progress article").first().waitFor();
      await el("#locale").selectOption("zh-CN");
      await page.reload();
      await el("#guide[open]").waitFor();
      assert.equal(await el("#locale").inputValue(),"en");
      assert.match(await el("#degree-scope").innerText(),/2022–2023/);
      await el("#guide-refresh").click();
      await el("#rule-source strong").waitFor();
    }
    counts[sample.year]=(counts[sample.year]||0)+1;
   } finally {await page.close();}
  }
  assert.equal(cases.length,20);
  assert.deepEqual(errors,[]);
  console.log(live?"Published":"Local build",counts);
 } finally {await browser.close();}
});
