"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const reader = require("../extension/online-pdf.js");
const courses = require("../extension/course-online.js");

const config = { year: "2026-2027", type: "undergraduate", source: "https://registrar.mcmaster.ca/calendar.pdf#page=2" };
const row = (text, heading = false) => ({text, heading});
function fixture(t, extra = {}) {
  const source = {
    1: [row("Course Listings. . . . 10"), row("Aid & Awards . . . . 16")],
    3: [row("TEST 2AB3 - NOT A COURSE LISTING", true)],
    10: [row("TEST 2AB3 - SEMINAR", true), row("IN TESTING", true),
      row("Description mentions TEST 2AX3 - NOT A HEADING."),
      row("Prerequisite(s): One of TEST 1AA3, 1BB3"), row("or permission of the instructor"),
      row("Prerequisite(s) (Effective 2027-2028): TEST 1CC3"),
      row("Corequisites: LABS 1A00"), row("Antirequisite(s): TEST 2AX3"),
      row("Students may take TEST 1ZZ3 later."),
      row("TEST 3AA6 A/B - YEAR-LONG", true), row("Corequisite:")],
    11: [row("TEST 2BX3"), row("Not open to students with credit in TEST 3AB6."),
      row("TEST 3ZZ3 - DIFFERENT", true), row("Prerequisite: TEST 2ZZ3")],
    ...extra,
  };
  const counts = {};
  const page = async n => {
    counts[n] = (counts[n] || 0) + 1;
    return source[n] || [];
  };
  global.onlineCalendarPDF = {official: reader.official, pages: async options =>
    options.year === config.year ? {numPages: 20, page} : null };
  t.after(() => { delete global.onlineCalendarPDF; });
  return counts;
}

test("requires a heading in Course Listings and preserves alternatives, future wording and exclusions", async t => {
  const counts = fixture(t);
  const match = await courses.lookup(config, "test2ab3");
  assert.deepEqual(match, {
    status: "review", source: "https://registrar.mcmaster.ca/calendar.pdf#page=10",
    prerequisites: ["One of TEST 1AA3, 1BB3 or permission of the instructor"],
    corequisites: ["LABS 1A00"], antirequisites: ["TEST 2AX3"],
    notes: ["Prerequisite(s) (Effective 2027-2028): TEST 1CC3", "Students may take TEST 1ZZ3 later."],
  });
  assert.equal((await courses.lookup(config, "TEST 2AX3")).status, "unavailable");
  const next = await courses.lookup(config, "TEST 3AA6");
  assert.deepEqual(next.corequisites, ["TEST 2BX3"]);
  assert.deepEqual(next.antirequisites, ["Not open to students with credit in TEST 3AB6."]);
  assert.deepEqual(next.prerequisites, []);
  assert.equal(counts[15], 1);
});

test("does not merge duplicated, malformed or unrelated course descriptions", async t => {
  fixture(t, {15: [row("TEST 2AB3 - DUPLICATE", true), row("Prerequisites: OTHER 2ZZ3")]});
  for (const code of ["TEST 2AB3", "BAD", "TEST 2A"]) {
    assert.equal((await courses.lookup(config,code)).status,"unavailable");
  }
});

test("no assumed listing bounds, wrong year, official redirect or graduate fallback", async t => {
  fixture(t, {1: []});
  for (const options of [config, {...config,year:"2027-2028"}, {...config,year:"2026-2028"},
    {...config,type:"graduate"}, {...config,source:"https://example.org/2026.pdf"}]) {
    assert.equal((await courses.lookup(options,"TEST 2AB3")).status,"unavailable");
  }
});
