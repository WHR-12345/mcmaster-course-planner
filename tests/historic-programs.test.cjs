"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const engine = require("../extension/engine.js");
const digests = require("../extension/calendar-digests.js");

// Keep the independent reference data close to the links to the original pages.
const document = readFileSync(join(__dirname, "../tools/historical-programs.md"), "utf8");
const { seed, frame, pdf, cases } = JSON.parse(document.match(/```json\s*([\s\S]+?)```/)[1]);
const script = readFileSync(join(__dirname, "../extension/calendar.js"), "utf8");
const calendar = vm.runInNewContext(script + "\nplannerCalendar;", {
  plannerCalendarIndex: require("../extension/calendar-index.js"),
  URL, AbortController, clearTimeout, setTimeout,
  fetch: async () => { throw new Error("Offline regression fixture"); },
});

test("replay the historical draw without consulting generated course or program data", () => {
  assert.equal(seed, "McMaster-2022-2026-v0.6.1");
  assert.equal(new Set(frame.flatMap(([, names]) => names)).size, 33);
  const seen = new Set();
  const draw = [];
  for (let year = 2022; year <= 2026; year++) {
    assert.equal(digests[year], pdf[year][1], "Check source revisions for " + year);
    for (const [stratum, names] of frame) {
      const ranked = names.filter(name => !seen.has(name)).map(name => [
        createHash("sha256").update([seed, year, stratum, name].join("|")).digest("hex"), name,
      ]).sort();
      const name = ranked[0][1];
      seen.add(name);
      const title = stratum === "Engineering" ? name + ", " + name + " Co-op (B.Eng.)"
        : "Honours " + name + (stratum === "Science" ? " (B.Sc.)" : " (B.A.)");
      draw.push([year, title]);
    }
  }
  assert.equal(seen.size, 20);
  assert.deepEqual(draw, cases.map(({ year, name }) => [year, name]));
  assert.equal(cases.flatMap(c => c.targets).length, 49);
  assert.equal(cases.filter(c => c.degree && c.cap).length, 15);
});

function unique(groups, predicate, description) {
  const matches = groups.filter(predicate);
  assert.equal(matches.length, 1, description + " must match exactly once");
  return matches[0];
}

function checkTarget(groups, [units, each, ...codes]) {
  const list = [...codes].sort().join(", ");
  const target = unique(groups, g => g.mode === "allocate" &&
    [...g.codes].sort().join(", ") === list, list);
  assert.equal(target.units, units, list);
  const count = units / each;
  // The sampled one-of lists all require a single course from at most five.
  // These have the same priority as a named requirement in the planner.
  assert.equal(target.kind, count === 1 ? "必修" : "Core", list);
  assert.ok(Number.isInteger(count) && count >= 1 && count <= codes.length);
  const credits = new Map(codes.map(code => [code, each]));
  const chosen = codes.slice(0, count);
  const exercise = (completed, planned, eligible, expected) => {
    const result = engine.allocate(groups, new Set(completed), planned, new Set(eligible), credits);
    assert.equal(result.searchLimited, false, list);
    assert.equal(result.groups.find(g => g.id === target.id).remaining, units - expected, list);
    const assigned = [...result.assignments].filter(([, id]) => id === target.id);
    assert.equal(assigned.length, expected / each, list);
  };
  exercise(chosen, [], [], units);
  exercise([], chosen, chosen, units);
  exercise([], chosen, [], 0);
  if (codes.length > 1) {
    for (let start = 1; start <= codes.length - count; start++) {
      exercise(codes.slice(start, start + count), [], [], units);
    }
    exercise(chosen.slice(1), [], [], units - each);
  }
}

for (const { year, name, title, page, degree, cap, targets, zero, manual } of cases) {
  test(year + "–" + (year + 1) + " p." + page + " • " + name, async () => {
    const result = await calendar.lookup(year, { name, type: "undergraduate" });
    assert.equal(result.year, year + "-" + (year + 1));
    assert.equal(result.status, "review");
    assert.equal(result.offline, true);
    assert.equal(result.verified, false);
    assert.equal(result.method, "snapshot");
    assert.equal(result.source, pdf[year][0] + "#page=" + title);
    const groups = engine.reportGroups(result.groups);
    if (zero) {
      assert.ok(result.pending.some(item => item.includes(zero)));
      assert.ok(!groups.some(g => g.codes.includes(zero)), "No invented tutorial credit");
    }
    if (manual) assert.ok(result.pending.some(item => /Unparsed unit blocks: [1-9]/.test(item)));
    if (degree) {
      // Common test inputs for the audit rows only. No claim about program eligibility.
      const credits = new Map([["ARTHIST 1A03", 3], ["IARTS 2CC3", 3]]);
      const audit = engine.allocate(groups, new Set(credits.keys()), [], new Set(), credits).groups;
      const total = unique(audit, g => g.mode === "audit" && g.any, "Degree total");
      const first = unique(audit, g => g.mode === "cap" && g.levels?.join() === "1,1", "Level I cap");
      assert.deepEqual([total.units, total.earned, total.remaining], [degree, 6, degree - 6]);
      assert.deepEqual([first.units, first.earned, first.remaining], [cap, 3, 0]);
    }
    for (const target of targets) checkTarget(groups, target);
  });
}
