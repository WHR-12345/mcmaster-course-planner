"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const pathways = require("../extension/pathways.js");
const engine = require("../extension/engine.js");
const state = require("../extension/planner-state.js");
const source = name => readFileSync(join(__dirname, "../extension", name), "utf8");
const program = runInNewContext(`${source("catalog.js")}\n${source("program.js")}\nmathStatsProgram;`);

test("both confirmed calendar editions allow either optional project to supply six of fifteen upper-year units", () => {
  for (const archive of program.archives.values()) {
    const units = program.archiveUnits(archive);
    for (const course of ["STATS 4T06", "MATH 4P06"]) {
      assert.equal(units.get(course), 6);
      const selected = new Set([course]);
      const progress = engine.allocate(archive.groups, new Set(), selected, selected, units);
      assert.equal(progress.assignments.get(course), "upper");
      assert.equal(progress.groups.find(group => group.id === "upper").remaining, 9);
      assert.equal(progress.groups.find(group => group.id === "upper").communicationMet, true);
      assert.equal(progress.groups.find(group => group.id === "degree-total").earned, 6);
    }
  }
});

test("the 2025 calendar’s inconsistent stochastic-processes codes are flagged without inventing Core equivalence", () => {
  const archive = program.archives.get("2025-26");
  const core = archive.groups.find(group => group.id === "core");
  assert.ok(archive.notes.some(note => note.course === "STATS 3U03" && note.text.includes("STATS 3J03")));
  assert.ok(!engine.matches(core, "STATS 3U03"));
  assert.ok(!engine.matches(core, "STATS 3J03"));
  assert.ok(engine.matches(program.archive.groups.find(group => group.id === "core"), "STATS 3U03"));
});

test("research options reject mutual credit conflicts and already enrolled alternative projects", () => {
  const first = "MATH 4P06";
  const second = "STATS 4T06";
  const research = new Set([first, second]);
  assert.deepEqual([...pathways.eligibleScenario(research, new Set(), new Map())], []);
  assert.deepEqual([...pathways.eligibleScenario(new Set([second]), new Set(["ISCI 4A12"]), new Map())], []);
  assert.deepEqual(pathways.incompatibleWith(first, new Set(["PHYSICS 4P06", "ISCI 4A12"]), new Map()), ["PHYSICS 4P06", "ISCI 4A12"]);
  assert.deepEqual([...pathways.eligibleScenario(new Set([first]), new Set([first]), new Map())], [first]);
});

test("a verified project conflict is detected in schedule planning without manual antirequisite rows", () => {
  const context = {
    completed: new Set(["PHYSICS 4P06"]), earlier: new Set(), registered: new Map(), planned: new Map(),
    schedule: new Map(), rules: engine.courseRules("STATS 4T06 |"), permissions: new Set(),
    creditConflicts: pathways.conflictsFor,
  };
  assert.ok(engine.assess("STATS 4T06", context).issues.some(issue => issue.tag === "学分冲突"));
});

test("registered course and linked thesis cannot create duplicate credit", () => {
  const code = "STATS 4T06";
  const milestones = engine.milestones(`Written report | thesis | pending | 0 | ${code}`);
  assert.equal(engine.summaryCredits(new Set(), new Set([code]), new Map([[code, 6]]), milestones).projected, 6);
  assert.equal(engine.summaryCredits(new Set(), new Set(), new Map([[code, 6]]), milestones).alerts, 1);
});

test("reading II counts as upper-year mathematics without automatically ticking scientific communication", () => {
  for (const archive of program.archives.values()) {
    const upper = archive.groups.find(group => group.id === "upper");
    assert.ok(engine.matches(upper, "MATH 4WW3"));
    assert.ok(!upper.communication.includes("MATH 4WW3"));
    assert.ok(upper.communication.includes("MATH 4W03"));
    assert.ok(upper.communication.includes("STATS 4W03"));
  }
});

test("a degree scenario is isolated per term and restores unique course codes", () => {
  const personal = state.restorePersonal({ terms: { "Fall 2026": { degreeOptions: ["STATS 4T06", "STATS 4T06", "?"] },
    "Winter 2027": {} } }, "Fall 2026", program.archives);
  assert.deepEqual(personal.terms["Fall 2026"].degreeOptions, ["STATS 4T06"]);
  assert.deepEqual(personal.terms["Winter 2027"].degreeOptions, []);
});
