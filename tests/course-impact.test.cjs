"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const engine = require("../extension/engine.js");
const { compare } = require("../extension/course-impact.js");

const asset = name => readFileSync(join(__dirname, "../extension", name), "utf8");
const program = runInNewContext(`${asset("catalog.js")}\n${asset("program.js")}\nmathStatsProgram;`);

const thesis = "STATS 4T06";
const peer = "MATH 4FM3";
const rows = [
  `${thesis} | C01 | Mon 14:00-15:00 | open`,
  `${thesis} | C02 | Tue 14:00-15:00 | open`,
  `${peer} | C01 | Mon 14:00-15:00 | open`,
];

function view({ planned = [], registered = [], completed = [], earlier = [], scheduleRows = rows,
  conditional = [], activities = [], customGroups } = {}) {
  const groups = customGroups || program.archive.groups;
  const context = { completed: new Set(completed), earlier: new Set(earlier), registered: new Map(registered),
    planned: new Map(planned), schedule: engine.schedule(scheduleRows.join("\n")),
    rules: engine.courseRules(`${thesis} |\n${peer} |`), permissions: program.departmentPermissions };
  const credits = program.archiveUnits(program.archive);
  const viablePlans = engine.viablePlan(context);
  const alreadyProjected = [...registered].filter(([code, section]) => !engine.firstHalf(code, section, context.schedule))
    .map(([code]) => code).concat(earlier);
  const additional = [...viablePlans].filter(([code, section]) => !engine.firstHalf(code, section, context.schedule))
    .map(([code]) => code).concat(conditional);
  const projectedCodes = new Set([...alreadyProjected, ...additional]);
  const pool = customGroups ? new Set(additional) : projectedCodes;
  const projected = engine.allocate(groups, customGroups ? new Set() : context.completed, pool, pool, credits,
    new Set([...completed, ...alreadyProjected]));
  return { context, projected, credits, viablePlans, projectedCodes, activities,
    creditProgress: engine.summaryCredits(context.completed, projectedCodes, credits, activities) };
}

test("a six-unit thesis counts in the upper-year group and scientific communication without gaining duplicate units", () => {
  const before = view();
  const activity = { title: "Senior research project", type: "thesis", status: "planned", units: 0, linkedCourse: thesis };
  const after = view({ planned: [[thesis, "C01"]], activities: [activity] });
  const result = compare(thesis, before, after, engine);
  assert.equal(result.countStatus, "counted");
  assert.equal(result.units, 6);
  assert.equal(result.candidateProjectedUnits, 6);
  assert.equal(result.netUnits, 6);
  assert.equal(result.projectedTotal, 6);
  assert.equal(result.assignedGroup.id, "upper");
  assert.deepEqual(Array.from(result.communication, ({ group, assigned, wasMet, isMet }) => [group.id, assigned, wasMet, isMet]),
    [["upper", true, false, true]]);
  assert.deepEqual(result.groupChanges.map(({ group, remainingBefore, remainingAfter }) => [group.id, remainingBefore, remainingAfter]),
    [["upper", 15, 9], ["degree-total", 120, 114]]);
  assert.deepEqual(result.linkedActivities, [activity]);
});

test("a report's remaining groups only change for a new plan even when already-registered units are in the total", () => {
  const customGroups = engine.reportGroups("Senior requirement | Required | 3 | STATS 4T06, MATH 4FM3");
  const before = view({ customGroups, registered: [[peer, "C01"]] });
  const alreadyRegistered = compare(peer, before, before, engine);
  assert.equal(alreadyRegistered.candidateProjectedUnits, 3);
  assert.equal(alreadyRegistered.assignedGroup, null);
  assert.equal(alreadyRegistered.netUnits, 0);
  const result = compare(thesis, before, view({ customGroups, registered: [[peer, "C01"]], planned: [[thesis, "C02"]] }), engine);
  assert.equal(result.netUnits, 6);
  assert.equal(result.projectedTotal, 9);
  assert.deepEqual(result.groupChanges.map(({ remainingBefore, remainingAfter }) => [remainingBefore, remainingAfter]), [[3, 0]]);
});

test("conditional credit scenarios can explain a thesis before its section is published", () => {
  const withoutSections = view({ scheduleRows: [] });
  const illustrative = view({ scheduleRows: [], conditional: [thesis] });
  const result = compare(thesis, withoutSections, illustrative, engine);
  assert.equal(illustrative.viablePlans.has(thesis), false);
  assert.equal(result.countStatus, "counted");
  assert.equal(result.netUnits, 6);
  assert.equal(result.assignedGroup.id, "upper");
});

test("Part A is informative but has no projected course credits until Part B", () => {
  const partA = [`${thesis} | C01 | Mon 14:00-15:00 | open | 2026-09-08..2026-12-08 | A`];
  const before = view({ scheduleRows: partA });
  const result = compare(thesis, before, view({ scheduleRows: partA, planned: [[thesis, "C01"]] }), engine);
  assert.equal(result.countStatus, "part-a");
  assert.equal(result.candidateProjectedUnits, 0);
  assert.equal(result.netUnits, 0);
  assert.equal(result.communication[0].assigned, false);
  assert.equal(result.communication[0].isMet, false);
});

test("changing an existing plan reports the net schedule impact and displaced course", () => {
  const before = view({ planned: [[peer, "C01"], [thesis, "C02"]] });
  const after = view({ planned: [[peer, "C01"], [thesis, "C01"]] });
  const result = compare(thesis, before, after, engine);
  assert.equal(result.countStatus, "blocked");
  assert.equal(result.candidateProjectedUnits, 0);
  assert.equal(result.netUnits, -9);
  assert.deepEqual(result.displacedCourses, [peer]);
  assert.deepEqual(result.reassignedCourses, [{ code: peer, before: "upper", after: null }]);
});

test("a completed thesis is visible in its degree group without changing confirmed or projected credits", () => {
  const before = view({ completed: [thesis] });
  const result = compare(thesis, before, before, engine);
  assert.equal(result.countStatus, "already-completed");
  assert.equal(result.units, 6);
  assert.equal(result.candidateProjectedUnits, 0);
  assert.equal(result.netUnits, 0);
  assert.equal(result.projectedTotal, 6);
  assert.equal(result.assignedGroup.id, "upper");
  assert.equal(result.communication[0].wasMet, true);
  assert.deepEqual(result.groupChanges, []);
});

test("an eligible course can have several uses while its units are assigned to only one requirement group", () => {
  const code = "MATH 3MB3";
  const scheduleRows = [`${code} | C01 | Mon 10:00-11:00 | open`];
  const planned = [[code, "C01"]];
  const neededForCore = compare(code, view({ scheduleRows }), view({ scheduleRows, planned }), engine);
  assert.deepEqual(Array.from(neededForCore.eligibleGroups, group => group.id), ["core", "upper"]);
  assert.equal(neededForCore.assignedGroup.id, "core");
  assert.equal(neededForCore.communication[0].isMet, false);
  assert.equal(neededForCore.netUnits, 3);
  const completed = ["MATH 2ET3", "MATH 3GR3", "MATH 3F03"];
  const afterCoreMet = compare(code, view({ scheduleRows, completed }), view({ scheduleRows, completed, planned }), engine);
  assert.equal(afterCoreMet.assignedGroup.id, "upper");
  assert.equal(afterCoreMet.communication[0].assigned, true);
  assert.equal(afterCoreMet.communication[0].isMet, true);
  assert.equal(afterCoreMet.netUnits, 3);
});
