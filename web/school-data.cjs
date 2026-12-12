"use strict";

// Run at build time. Only university-wide facts and hashes are published.
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const terms = require("../extension/term-online.js");
const calendar = require("../extension/calendar.js");
const digests = require("../extension/calendar-digests.js");
const destination = join(__dirname, "school-data.json");
const maxBytes = 32 * 1024 * 1024;
const validTime = value => typeof value === "string" && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;

async function measure(url, get) {
  const res = await get(url, { method: "GET", credentials: "omit", referrerPolicy: "no-referrer",
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: { Accept: "application/pdf" } });
  if (res.status !== 200 || (res.url && res.url !== url) || !res.body ||
      Number(res.headers.get("content-length")) > maxBytes ||
      !/^application\/(?:pdf|octet-stream)\b/i.test(res.headers.get("content-type") || "")) {
    throw Error("unexpected response");
  }
  const hash = createHash("sha256");
  let size = 0, prefix = "", tail = "";
  for await (const bytes of res.body) {
    size += bytes.length;
    if (size > maxBytes) throw Error("oversized PDF");
    const block = Buffer.from(bytes);
    if (prefix.length < 5) prefix += block.subarray(0, 5 - prefix.length).toString("latin1");
    tail = (tail + block.subarray(-1024).toString("latin1")).slice(-1024);
    hash.update(bytes);
  }
  if (size < 100000 || prefix !== "%PDF-" || !tail.includes("%%EOF")) throw Error("invalid PDF");
  return { url, sha256: hash.digest("hex"), checkedAt: new Date().toISOString() };
}

function publicDates(data) {
  if (data?.source !== terms.source || data.status !== "ok" || !validTime(data.checkedAt)
      || !Array.isArray(data.terms) || !data.terms.length) return;
  const rows = [];
  for (const row of data.terms) {
    const { term, start, end, deadline, timetable } = row || {};
    if (typeof term !== "string" || !/^(?:Fall|Winter|Spring|Summer|Spring\/Summer) 20\d\d$/.test(term)
        || !start || !end || start >= end || ![start, end, deadline, timetable].every(
          date => date === "" || typeof date === "string" && /^20\d\d-\d\d-\d\d$/.test(date))) return;
    rows.push({ term, start, end, deadline, timetable });
  }
  return { status: "ok", source: terms.source, terms: rows, checkedAt: data.checkedAt };
}

async function build(previous = {}, { get = fetch, refresh = terms.refresh, warn = console.warn } = {}) {
  let dates;
  try { dates = publicDates(await refresh({ force: true })); } catch { /* Use last verified dates. */ }
  if (!dates) {
    dates = publicDates(previous.dates);
    if (!dates) throw Error("No verified registrar dates available");
    warn("Retaining prior term dates checked " + dates.checkedAt);
  }
  const calendars = {};
  for (const [year, expected] of Object.entries(digests)) {
    const url = calendar.local(year).pdfSource;
    if (!/^https:\/\/(?:registrar\.mcmaster\.ca|academiccalendars\.romcmaster\.ca)\/[\w+./-]+\.pdf$/.test(url))
      throw Error("Unrecognized calendar URL for " + year);
    let record;
    try { record = await measure(url, get); }
    catch {
      const old = previous.calendars?.[year];
      if (old?.url !== url || typeof old.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(old.sha256) || !validTime(old.checkedAt))
        throw Error("No measured PDF available for " + year);
      record = { url, sha256: old.sha256, checkedAt: old.checkedAt };
      warn(year + " PDF unavailable. Retaining prior measurement from " + record.checkedAt);
    }
    if (record.sha256 !== expected) warn(year + " PDF differs from the shipped index. Review before relying on it.");
    calendars[year] = record;
  }
  return { dates, calendars };
}

async function main() {
  let previous = {};
  try { previous = JSON.parse(readFileSync(destination, "utf8")); }
  catch (e) { if (e.code !== "ENOENT") throw e; }
  const document = await build(previous);
  writeFileSync(destination, JSON.stringify(document, null, 2) + "\n");
  console.log(document.dates.terms.length + " terms, " + Object.keys(document.calendars).length + " PDF measurements");
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { build };
