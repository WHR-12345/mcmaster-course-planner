"use strict";
const {mkdirSync,copyFileSync,readFileSync,writeFileSync} = require("node:fs");
const {join} = require("node:path");
const source=join(__dirname,"..","extension");
const dist=join(__dirname,"..","dist");
const html=readFileSync(join(source,"planner.html"),"utf8")
  .replace("<head>",'<head>\n  <meta name="planner-source" content="published">')
  .replace("</head>",'  <meta name="description" content="A student-built course planning tool for McMaster. Review degree requirements and plan across terms.">\n</head>')
  .replace("</main>",'<footer class="public-footer"><a href="https://github.com/WHR-12345/mcmaster-course-planner" target="_blank" rel="noreferrer">GitHub</a> · <a href="https://registrar.mcmaster.ca/undergraduate-calendar-overview/" target="_blank" rel="noreferrer">McMaster Calendar</a> · <a href="https://registrar.mcmaster.ca/build-degree/mytimetable/" target="_blank" rel="noreferrer">MyTimetable</a></footer></main>');
mkdirSync(dist,{recursive:true});
const assets=[...html.matchAll(/(?:src|href)="([a-z-]+\.(?:js|css))"/g)].map(match=>match[1]);
for (const file of assets) copyFileSync(join(source,file),join(dist,file));
copyFileSync(join(__dirname,"school-data.json"),join(dist,"school-data.json"));
writeFileSync(join(dist,"index.html"),html);
writeFileSync(join(dist,".nojekyll"),"");
console.log("Built "+assets.length+" planner assets and one dated feed.");
