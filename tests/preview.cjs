"use strict";

const { createServer } = require("node:http");
const { readdirSync, readFileSync } = require("node:fs");
const { join, extname } = require("node:path");

const directory = join(__dirname, "../extension");
const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript" };
const assets = new Set(readdirSync(directory).filter(file => mime[extname(file)]));
assets.add("vendor/pdfjs/pdf.min.mjs");
assets.add("vendor/pdfjs/pdf.worker.min.mjs");
const port = Number(process.argv[2] || 41830);

const { Readable } = require("node:stream");
createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const { pathname } = url;
  if (pathname.startsWith("/school/")) {
    if (request.method!=="GET" || request.headers.host!=="127.0.0.1:"+port) return response.writeHead(403).end();
    const { schoolDocument } = await import("../web/public-documents.mjs");
    const doc = await schoolDocument(new Request(url));
    response.writeHead(doc.status,Object.fromEntries(doc.headers));
    if (doc.body) Readable.fromWeb(doc.body).on("error",()=>response.destroy()).pipe(response);
    else response.end();
    return;
  }
  const file = pathname === "/" ? "planner.html" : pathname.slice(1);
  if (!assets.has(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": `${mime[extname(file)]}; charset=utf-8`, "Cache-Control": "no-store" });
  response.end(readFileSync(join(directory, file)));
}).listen(port, "127.0.0.1", () => console.log(`Preview ready at http://127.0.0.1:${port}/`));
