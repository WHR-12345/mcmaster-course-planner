"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const engine = require("../extension/engine.js");

const read = name => fs.readFileSync(path.join(__dirname, "../extension", name), "utf8");
const directory = vm.runInNewContext(`${read("catalog.js")}\n${read("program.js")}\nmathStatsProgram;`);

test("program lookup recognizes student shorthand and reordered words", () => {
  for (const query of ["Honor M", "Honours Math & Stats", "Honours Math & Stats BSc", "math stats honors", "Hónours Maths and Stats"]) {
    assert.equal(directory.searchPrograms(query)[0].id, directory.baseProgram.id);
  }
  const coOp = directory.searchPrograms("math stats co op");
  assert.ok(coOp.some(item => item.name === "Honours Mathematics and Statistics Co-op (B.Sc.)"));
  assert.ok(coOp.every(item => item.name.includes("Co-op")));
  assert.equal(directory.searchPrograms("%").length, 0);
});

test("catalogue search recognizes degree and stream abbreviations without changing IDs", () => {
  const chemistry = directory.searchPrograms("Chemistry Ph.D.");
  assert.deepEqual(Array.from(chemistry, item => item.id), ["sgs:Chemistry:PhD"]);
  assert.ok(directory.searchPrograms("Nursing RPN").some(item => item.name.includes("(E) Stream")));
  const [mba] = directory.searchPrograms("MBA");
  assert.equal(mba.id, "sgs:Business Administration (MBA):MBA");
  assert.equal(mba.name, "Business Administration (MBA)");
  const [mdPhD] = directory.searchPrograms("MD/PhD");
  assert.equal(mdPhD.id, "sgs:MD/PhD:MD/PhD");
  assert.equal(mdPhD.name, "MD/PhD");
});

test("Social Work source targets its admission requirements instead of the faculty overview", () => {
  const [honours] = directory.searchPrograms("Honours Bachelor of Social Work");
  assert.equal(honours.id, "ug:Honours Bachelor of Social Work (B.S.W.)");
  assert.ok(honours.source.endsWith("#page=456"));
});

test("the UI's localized report categories are accepted by the report parser", () => {
  const translate = vm.runInNewContext(read("localize.js") + "\n(language, key) => { uiLanguage = language; return t(key); };");
  for (const language of ["en", "fr", "zh-CN"]) {
    for (const kind of ["必修", "Core", "限选"]) {
      const label = translate(language, kind);
      const [group] = engine.reportGroups(`Requirement | ${label} | 3 | MATH 3X03`);
      assert.equal(group.kind, kind);
    }
  }
  assert.equal(translate("fr", "核心课程清单"), "Liste des cours du tronc commun");
  assert.equal(translate("zh-CN", "核心课程清单"), "核心课程清单");
});
