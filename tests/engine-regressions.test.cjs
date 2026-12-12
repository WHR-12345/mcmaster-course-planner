"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const e = require("../extension/engine.js");

function context(settings) {
  return {
    completed: new Set(), earlier: new Set(), registered: new Map(), planned: new Map(),
    schedule: new Map(), rules: new Map(), permissions: new Set(), ...settings,
  };
}

test("official attached A/B notation works in requisites with slash-separated alternatives", () => {
  const rules = e.courseRules("TEST 4AA3 | PNB 4SC6A/B / LINGUIST 4Y06 A / B S; MATH 3AA3");
  const { prior } = rules.get("TEST 4AA3");
  assert.deepEqual(prior, [["PNB 4SC6", "LINGUIST 4Y06"], ["MATH 3AA3"]]);
  assert.equal(e.courseCode("PNB 4SC6A/B"), "PNB 4SC6");
  assert.throws(() => e.courseCode("PNB 4SC6A"), /课号/);
  assert.deepEqual(e.requisites("TEST 4AA3", context({ rules, completed: new Set(["PNB 4SC6", "MATH 3AA3"]) })), []);
});

test("temporary calendar overlap needs an actual occurrence of the shared weekday", () => {
  const read = text => e.schedule(text).get("TEST 3AB3");
  const rows = read([
    "TEST 3AB3 | C01 | Mon 09:00-10:00 | open | 2027-02-01..2027-02-04",
    "TEST 3AB3 | C02 | Mon 09:00-10:00 | open | 2027-02-04..2027-02-09",
    "TEST 3AB3 | C03 | Mon 09:00-10:00 | open | 2027-02-01..2027-02-01",
    "TEST 3AB3 | C04 | Mon 10:00-11:00 | open",
  ].join("\n"));
  assert.equal(e.overlaps(rows[0], rows[1]), false);
  assert.equal(e.overlaps(rows[0], rows[2]), true);
  assert.equal(e.overlaps(rows[2], rows[3]), false);
});

test("TBA registered courses in a disjoint date segment do not make a known section uncertain", () => {
  const schedule = e.schedule([
    "TEST 3AB3 | C01 | Mon 09:00-10:00 | open | 2027-02-08..2027-02-15",
    "TEST 3AC3 | C01 | TBA | open | 2027-02-01..2027-02-07",
  ].join("\n"));
  const registered = e.registered("TEST 3AC3 | C01");
  assert.equal(e.assess("TEST 3AB3", context({ schedule, registered })).options[0].uncertain, false);
});

test("requirement rows accept localized UI category labels and reject inconsistent unit notation", () => {
  for (const label of ["Restricted elective", "Option restreinte"]) {
    assert.equal(e.reportGroups("Group | " + label + " | 1.50 | ANY")[0].kind, "限选");
  }
  for (const units of ["0x30", "1e2", "0.001"]) {
    assert.throws(() => e.reportGroups("Group | Required | " + units + " | ANY"), /第 1 行/);
  }
});

test("an infeasible planned course cannot supply concurrent or co-requisite projected units", () => {
  const schedule = e.schedule([
    "TEST 3AB3 | C01 | ASYNC | open",
    "TEST 3AC3 | C01 | ASYNC | open",
    "TEST 3AD3 | C01 | ASYNC | full",
    "TEST 3AE3 | C01 | ASYNC | open",
    "TEST 3AF3 | C01 | ASYNC | open",
  ].join("\n"));
  const rules = e.courseRules([
    "TEST 3AB3 | | TEST 3AC3",
    "TEST 3AC3 | | | TEST 3AD3",
    "TEST 3AD3 | ",
    "TEST 3AE3 | | | TEST 3AF3",
    "TEST 3AF3 | | | TEST 3AE3",
  ].join("\n"));
  const planned = new Map([...schedule.keys()].map(code => [code, "C01"]));
  assert.deepEqual([...e.viablePlan(context({ schedule, rules, planned })).keys()], ["TEST 3AE3", "TEST 3AF3"]);
});

test("mutually conflicting selected sections are excluded independently of insertion order", () => {
  const schedule = e.schedule([
    "TEST 3AB3 | C01 | Mon 09:00-10:00 | open",
    "TEST 3AC3 | C01 | Mon 09:30-10:30 | open",
  ].join("\n"));
  const codes = [...schedule.keys()];
  const rules = e.courseRules(codes.map(code => code + " |").join("\n"));
  for (const order of [codes, [...codes].reverse()]) {
    const planned = new Map(order.map(code => [code, "C01"]));
    assert.equal(e.viablePlan(context({ schedule, rules, planned })).size, 0);
  }
});

test("a verified term rule takes precedence over fallback requirements", () => {
  const code = "TEST 3AD3";
  const permissions = new Set([code]);
  assert.deepEqual(e.requisites(code, context({ permissions })).map(issue => issue.tag), ["需系里批准", "条件待核验"]);
  const rules = e.courseRules(code + " |");
  assert.deepEqual(e.requisites(code, context({ rules, permissions })), []);
});

test("a single credit assignment can also satisfy its group’s nested communication requirement", () => {
  const [group] = e.reportGroups("Independent project | Required | 3 | TEST 4AA3");
  group.communication = ["TEST 4AA3"];
  const completed = new Set(["TEST 4AA3"]);
  const result = e.allocate([group], completed, [], new Set(), new Map([["TEST 4AA3", 3]]));
  assert.equal(result.groups[0].remaining, 0);
  assert.equal(result.groups[0].communicationMet, true);
});

test("large overlapping elective lists allocate each course once within a responsive budget", { timeout: 3_000 }, () => {
  const groupText = Array.from({ length: 12 }, (_, i) => "Elective " + i + " | Elective | 6 | ANY").join("\n");
  const groups = e.reportGroups(groupText);
  const credits = new Map(Array.from({ length: 26 }, (_, i) => ["TEST 3" + String.fromCharCode(65 + i) + "03", 3]));
  const start = performance.now();
  const result = e.allocate(groups, new Set(credits.keys()), [], new Set(), credits);
  assert.equal(result.assignments.size, 24);
  assert.ok(result.groups.every(group => group.remaining === 0));
  assert.ok(performance.now() - start < 2000);
});

test("allocation reassigns shared courses where a greedy choice would miss a requirement", () => {
  const groups = e.reportGroups([
    "Group one | Required | 3 | TEST 3AA3, TEST 3AB3",
    "Group two | Required | 6 | TEST 3AA3, TEST 3AC3",
    "Group three | Required | 3 | TEST 3AC3, TEST 3AD3",
  ].join("\n"));
  const credits = new Map([["TEST 3AA3", 3], ["TEST 3AB3", 3], ["TEST 3AC3", 3], ["TEST 3AD3", 3]]);
  const allocation = e.allocate(groups, new Set(credits.keys()), [], new Set(), credits);
  assert.deepEqual(allocation.groups.map(group => group.remaining), [0, 0, 0]);
  assert.equal(allocation.assignments.get("TEST 3AA3"), "report-2");
  assert.equal(allocation.assignments.get("TEST 3AC3"), "report-2");
});
