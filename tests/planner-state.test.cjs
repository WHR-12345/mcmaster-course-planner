"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const state = require("../extension/planner-state.js");

const modes = new Map([["2024-25", {}], ["2025-26", {}]]);

test("Fall and the following Winter and Spring/Summer use the same course calendar", () => {
  for (const term of ["Fall 2026", "Winter 2027", "Spring/Summer 2027", "Spring 2027", "Summer 2027"]) {
    assert.equal(state.academicYear(term), "2026-2027");
  }
  assert.equal(state.academicYear("Fall 2027"), "2027-2028");
  assert.equal(state.academicYear("Old timetable"), "");
  assert.equal(state.normalizeTerm("2027 spring / summer"), "Spring/Summer 2027");
});

test("new profiles start in the current term without changing the pinned rule year", () => {
  assert.equal(state.standardTerm(new Date(2027, 8, 7)), "Fall 2027");
  assert.equal(state.standardTerm(new Date(2027, 0, 4)), "Winter 2027");
  const profile = state.restorePersonal({ mode: "2024-25" }, "Fall 2027", modes);
  assert.equal(profile.current, "Fall 2027");
  assert.equal(profile.mode, "2024-25");
  assert.deepEqual(Object.keys(profile.terms), ["Fall 2027"]);
});

test("v2 report migration keeps archived applicability, drafts with year aliases, and nonstandard historical terms", () => {
  const profile = state.restorePersonal({
    mode: "report", version: "2024–2025 calendar, verified 2026-12-06", groups: "old rules", current: "winter 2027",
    terms: { "winter 2027": { sections: "older import" }, "Winter 2027": { sections: "later import" },
      "Summer block 2026": { rules: "summer rules" } },
  }, "Fall 2027", modes);
  assert.equal(profile.cohort, "2024-2025");
  assert.equal(profile.current, "winter 2027");
  assert.equal(profile.terms[profile.current].sections, "older import");
  assert.equal(profile.terms["Winter 2027"].sections, "later import");
  assert.equal(profile.terms["Summer block 2026"].rules, "summer rules");
  assert.equal(profile.groups, "old rules");
});

test("stored incomplete term data is repaired without inventing a verification year", () => {
  const record = JSON.parse('{"mode":"missing","version":"Reviewed 2026-12-06","current":"missing","terms":{"__proto__":{},"Winter 2027":{"planned":{"MATH 3MB3":"C01","MATH 3IA3":null}},"Fall 2026":null}}');
  const repaired = state.restorePersonal(record, "Fall 2027", modes);
  assert.equal(repaired.mode, "report");
  assert.equal(repaired.cohort, "");
  assert.equal(repaired.current, "Winter 2027");
  assert.equal(repaired.terms[repaired.current].sections, "");
  assert.deepEqual(repaired.terms[repaired.current].planned, { "MATH 3MB3": "C01" });
  assert.equal(Object.hasOwn(repaired.terms, "__proto__"), false);
});

test("a cohort label must describe consecutive years and accepts the prior preset format", () => {
  assert.equal(state.cohortYear("2025-26"), "2025-2026");
  assert.equal(state.cohortYear("2024–2025"), "2024-2025");
  assert.equal(state.cohortYear("2024–2026"), "");
  assert.equal(state.cohortYear("2027"), "");
});

test("dated rows from other academic years are flagged without rejecting undated or overlapping year-long courses", () => {
  const section = dates => [{ dates }];
  const rows = new Map([
    ["PAST 1A03", section(["2025-09-05", "2025-12-12"])],
    ["MATH 4T06", section(["2026-09-05", "2027-04-07"])],
    ["LATE 1A03", section(["2027-09-05", "2027-12-12"])],
    ["NURSING 4K10", section(["2026-12-30", "2027-02-01"])],
    ["OPEN 1A03", section(null)],
  ]);
  assert.deepEqual(state.datedSectionsOutsideAcademicYear("Winter 2027", rows), ["PAST 1A03", "LATE 1A03"]);
  assert.deepEqual(state.datedSectionsOutsideAcademicYear("Old snapshot", rows), []);
});
