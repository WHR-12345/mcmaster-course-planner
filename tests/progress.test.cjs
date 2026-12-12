"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const e = require("../extension/engine.js");
const progress = require("../extension/progress.js");

const read = name => fs.readFileSync(path.join(__dirname, "../extension", name), "utf8");
const directory = vm.runInNewContext(read("catalog.js") + "\n" + read("program.js") + "\nmathStatsProgram;");

function summary(groups, credits, completed, planned, standalone = 0) {
  const earned = new Set(completed);
  const expected = new Set(planned);
  return progress.rows(
    e.allocate(groups, earned, [], new Set(), credits, earned, standalone),
    e.allocate(groups, earned, expected, expected, credits, earned, standalone),
    credits, { completed: earned, projectedCodes: expected },
  );
}

test("program lookup is faculty neutral, preserves existing IDs and expands common abbreviations", () => {
  assert.notEqual(directory.programs[0].id, directory.baseProgram.id);
  assert.equal(directory.searchPrograms("Honor life sci")[0].name, "Honours Life Sciences (B.Sc.)");
  assert.equal(directory.searchPrograms("Econ BA")[0].id, "ug:Economics (B.A.)");
  assert.ok(directory.searchPrograms("CS").some(item => item.name.startsWith("Honours Computer Science,")));
  const supplied = [{ name: "Zephyr B", available: true }, { name: "Zephyr A" }];
  assert.equal(directory.searchPrograms("zeph", supplied)[0].name, "Zephyr A");
  const credits = directory.archiveUnits({ groups: [{ codes: ["PSYCH 701", "EDUC 1AA3", "NURSING 4K10"] }] });
  assert.equal(credits.has("PSYCH 701"), false);
  assert.equal(credits.get("NURSING 4K10"), 10);
});

test("one of and N of groups compare confirmed and projected, without double-counting a shared course", () => {
  const groups = e.reportGroups([
    "One of two | Required | 3 | CHEM 1AA3, CHEM 1AB3",
    "Choose two | Core | 6 | CHEM 1AA3, CHEM 1AC3, CHEM 1AD3",
    "Total | Required | 12 | ANY | audit",
  ].join("\n"));
  const credits = new Map(groups.flatMap(group => group.codes).map(code => [code, 3]));
  const [single, two, total] = summary(groups, credits, ["CHEM 1AA3"], ["CHEM 1AC3", "CHEM 1AD3"], 3);
  assert.equal(single.done, true);
  assert.equal(single.choiceCount, 1);
  assert.equal(two.choiceCount, 2);
  assert.equal(two.earned, 0);
  assert.equal(two.projected, 6);
  assert.deepEqual(two.projectedCourses, ["CHEM 1AC3", "CHEM 1AD3"]);
  assert.equal(two.done, false);
  assert.equal(two.projectedDone, true);
  assert.equal(total.earned, 6);
  assert.equal(total.projected, 12);
  assert.equal(total.choiceCount, null);
});

test("group assignments are not unioned across a later reallocation", () => {
  const groups = e.reportGroups("One | Required | 3 | BIO 1AA3, BIO 1AB3\nTwo | Core | 3 | BIO 1AA3");
  const [one, two] = summary(groups, new Map([["BIO 1AA3", 3], ["BIO 1AB3", 3]]), ["BIO 1AA3"], ["BIO 1AB3"]);
  assert.deepEqual(one.earnedCourses, ["BIO 1AA3"]);
  assert.deepEqual(one.projectedCourses, ["BIO 1AB3"]);
  assert.deepEqual(two.earnedCourses, []);
  assert.deepEqual(two.projectedCourses, ["BIO 1AA3"]);
});

test("mixed credits and unmet sub-rules never generate a misleading course count or green check", () => {
  const rules = e.reportGroups("Research | Core | 6 | BIOL 3AA6, BIOL 3AB3, BIOL 3AC3");
  rules[0].communication = ["BIOL 3AC3"];
  const credits = new Map([["BIOL 3AA6", 6], ["BIOL 3AB3", 3], ["BIOL 3AC3", 3]]);
  const [course] = summary(rules, credits, ["BIOL 3AA6"], ["BIOL 3AC3"]);
  assert.equal(course.choiceCount, null);
  assert.equal(course.remaining, 0);
  assert.equal(course.done, false);
  assert.equal(course.projectedDone, true);
});

test("zero-credit training and level caps need actual evidence", () => {
  const groups = e.reportGroups("Workshop | Required | 0 | SGS 101\nCap | Required | 3 | ANY | cap");
  const credits = new Map([["SGS 101", 0], ["ENGLISH 1AA3", 3]]);
  const [training, cap] = summary(groups, credits, ["ENGLISH 1AA3"], ["SGS 101", "CHEM 700"]);
  assert.equal(training.done, false);
  assert.equal(training.projectedDone, true);
  assert.equal(cap.done, true);
  assert.equal(cap.projectedDone, false);
  assert.deepEqual(cap.unknown, ["CHEM 700"]);
});

test("re-importing completed codes deduplicates with existing text and never rewrites credit conflicts", () => {
  const result = progress.preview("econ1aa3, BIO 1CC3\nBIO1CC3\nnot a course\n", "ECON 1AA3", "ECON 1AA3 | 3");
  assert.equal(result.completed, "ECON 1AA3, BIO 1CC3");
  assert.deepEqual(result.added, ["BIO 1CC3"]);
  assert.deepEqual(result.duplicates, ["ECON 1AA3", "BIO 1CC3"]);
  assert.deepEqual(result.skipped, [3]);
  const conflict = progress.preview("Course,Units,Status\nECON 1AA3,4,Completed\nCHEM 701,1,Passed\nCHEM 701,3,Completed", result.completed, result.credits);
  assert.deepEqual(conflict.conflicts, ["ECON 1AA3", "CHEM 701"]);
  assert.equal(conflict.completed, result.completed);
  assert.equal(conflict.credits, result.credits);
});

test("CSV import excludes failed, unknown and malformed rows and never returns unrelated personal columns", () => {
  const raw = [
    '\uFEFF"Course","Status","Units","Label"',
    '"BIO 1AA3",Completed,3.000,"sample, label"',
    'BIO 1AB3,Withdrawn,3,"ignore"',
    'BIO 1AC3,In progress,3,"ignore"',
    'BIO 1AD3,,3,"ignore"',
    '"BIO 1AE3"bad,Completed,3,"bad quotes"',
    'BIO 1AF3,Passed,0,"zero earned"',
    '=foo(),Passed,3,"bad code"',
    'SGS 101,Passed,0,"another ""label"""',
  ].join("\r\n");
  const result = progress.preview(raw);
  assert.deepEqual(result.skipped, [3, 4, 5, 6, 7, 8]);
  assert.deepEqual(result.added, ["BIO 1AA3", "SGS 101"]);
  assert.equal(result.credits, "BIO 1AA3 | 3\nSGS 101 | 0");
  assert.doesNotMatch(JSON.stringify(result), /ignore|label|zero earned/);
});

test("a table without completion evidence is skipped, split subject and catalog columns work", () => {
  assert.equal(progress.preview("Course,Units\nCHEM 700,3").completed, "");
  const input = "Subject\tCatalog Number\tGrade\tUnits\nPSYCH\t701\tA-\t1.500\nPSYCH\t702\tF\t3\nPSYCH\t703\tIP\t3";
  const result = progress.preview(input);
  assert.equal(result.completed, "PSYCH 701");
  assert.equal(result.credits, "PSYCH 701 | 1.5");
  assert.deepEqual(result.skipped, [3, 4]);
  assert.deepEqual(progress.preview("").added, []);
});

test("a quoted multiline description cannot be mistaken for another completed course", () => {
  const rows = [
    'Course,Units,Status,Title',
    'BIO 1AA3,3,Failed,"title',
    'BIO 1AB3,3,Passed,example',
    'end"',
    'BIO 1AC3,3,Passed,valid',
  ];
  const result = progress.preview(rows.join("\n"));
  assert.deepEqual(result.skipped, [2, 3, 4]);
  assert.deepEqual(result.added, ["BIO 1AC3"]);
});

test("2026 honours archive separates current requirements from the older cohort on the same official page", () => {
  const archive = directory.archives.get("2026-27");
  assert.ok(archive.source.endsWith("ug-book-2026+pdf.pdf#page=351"));
  const find = id => archive.groups.find(group => group.id === id);
  assert.equal(find("degree-total").units, 120);
  assert.equal(find("level-one-cap").units, 48);
  assert.equal(find("MATH 2XX3"), undefined);
  assert.equal(find("core").units, 12);
  assert.equal(find("core").codes.length, 17);
  assert.ok(find("core").codes.includes("MATH 2XB3"));
  assert.ok(find("core").codes.includes("STATS 3U03"));
  assert.ok(!directory.archives.get("2025-26").groups.find(g => g.id === "core").codes.includes("STATS 3U03"));
  assert.equal(find("upper").communication.length, 23);
  assert.equal(find("upper").units, 15);
  assert.ok(find("upper").communication.includes("STATS 4T06"));
  assert.ok(find("upper").communication.includes("MATH 4P06"));
  assert.ok(!find("upper").communication.includes("MATH 4WW3"));
  const credits = directory.archiveUnits(archive);
  const rows = summary(archive.groups, credits, ["MATH 1ZB3", "MATH 1ZC3"], []);
  const calculus = rows.find(row => row.group.id === "admission-calculus-2");
  assert.equal(calculus.earned, 3);
  assert.equal(calculus.done, false, "a course code alone cannot prove a C+");
  assert.equal(rows.find(row => row.group.id === "admission-algebra").done, true);
});

test("2026 scientific communication is nested within the upper-year allocation, not an additional credit award", () => {
  const archive = directory.archives.get("2026-27");
  const credits = directory.archiveUnits(archive);
  const completed = ["MATH 2LA3", "MATH 2XB3", "STATS 2DA3", "STATS 2MB3", "MATH 3MB3"];
  const rows = summary(archive.groups, credits, completed, ["MATH 4P06"]);
  const core = rows.find(r => r.group.id === "core");
  const upper = rows.find(r => r.group.id === "upper");
  assert.equal(core.choiceCount, 4);
  assert.equal(core.done, true);
  assert.ok(core.earnedCourses.includes("MATH 3MB3"));
  assert.equal(upper.earned, 0);
  assert.equal(upper.projected, 6);
  assert.equal(upper.remaining, 9);
  assert.equal(upper.group.communicationMet, true);
  assert.equal(rows.find(r => r.group.id === "degree-total").projected, 21);
});
