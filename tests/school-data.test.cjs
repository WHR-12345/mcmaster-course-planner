"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { build } = require("../web/school-data.cjs");
const published = require("../web/school-data.json");
const digests = require("../extension/calendar-digests.js");
const offline = async () => { throw Error("offline"); };

test("school snapshot falls back independently without changing checks or persisting extra fields", async () => {
  const previous = structuredClone(published);
  previous.dates.terms[0].extra = "not public";
  previous.calendars[2024].extra = "not public";
  assert.deepEqual(Object.keys(published.calendars), Object.keys(digests));
  const cached = await build(previous, { refresh: offline, get: offline, warn() {} });
  assert.deepEqual(cached, published);
  previous.calendars[2025] = previous.calendars[2024];
  await assert.rejects(build(previous, { refresh: offline, get: offline, warn() {} }), /2025/);
  await assert.rejects(build({}, { refresh: offline, get: offline, warn() {} }), /registrar dates/);
});

test("school refresh measures new bytes, leaves unverified years unchanged and flags edition drift", async () => {
  const bytes = Buffer.from("%PDF-1.7\n" + "x".repeat(100000) + "\n%%EOF");
  const warnings = [], calls = [];
  const current = await build(published, {
    refresh: async () => ({ ...published.dates, status: "unavailable" }),
    warn: message => warnings.push(message),
    get: async (url, options) => {
      calls.push([url, options]);
      if (url === published.calendars[2023].url) return new Response(bytes, { headers: { "Content-Type": "application/pdf" } });
      return new Response("Unexpected document", { headers: { "Content-Type": "text/html" } });
    },
  });
  assert.deepEqual(calls.map(([url]) => url), Object.values(published.calendars).map(row => row.url));
  for (const [, options] of calls) {
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.deepEqual(options.headers, { Accept: "application/pdf" });
  }
  assert.deepEqual(current.dates, published.dates);
  assert.equal(current.calendars[2023].sha256, createHash("sha256").update(bytes).digest("hex"));
  assert.ok(warnings.some(value => value.includes("2023 PDF differs")));
  for (const year of [2022, 2024, 2025, 2026]) assert.deepEqual(current.calendars[year], published.calendars[year]);
});
