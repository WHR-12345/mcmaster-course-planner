"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const e = require("../extension/engine.js");
const { suggest } = require("../extension/replan.js");

const a = "MATH 1A03", b = "ART 1AA3", c = "MATH 1B03";
const base = [
  a + "|A|Mon 08:30-09:20|open",
  a + "|B|Tue 08:30-09:20|open",
  b + "|C+T|Thu 08:30-09:20;Mon 08:45-09:30|open",
];
function context(rows = base, planned = { [a]: "A" }, registered = "", rules = [a+"|",b+"|",c+"|"]) {
  return e.termContext({current: "Fall 2026", terms: { "Fall 2026": {
    sections: rows.join("\n"), planned, registered, rules: rules.join("\n"),
  }}});
}

test("move a planned lecture around a tutorial, leaving original plan untouched", () => {
  const ctx = context();
  const result = suggest(e, ctx, b);
  assert.deepEqual(result.moves, [{ code:a, from:"A", to:"B" }]);
  assert.equal(result.section, "C+T");
  assert.deepEqual([...result.planned], [[a,"B"],[b,"C+T"]]);
  assert.deepEqual([...ctx.planned], [[a,"A"]]);
  assert.deepEqual([...e.viablePlan({...ctx, planned:result.planned})], [...result.planned]);
  assert.equal(suggest(e, context([...base, b+"|D|Wed 11:00-12:00|open"]), b), null);
});

test("repair an invalid saved plan and allow up to two linked moves", () => {
  const rows = [...base, c+"|D|Tue 09:00-10:00|open", c+"|E|Fri 08:30-09:20|open"];
  const result = suggest(e, context(rows, { [a]:"A", [b]:"C+T", [c]:"D" }), b);
  assert.deepEqual(result.moves, [{ code:a, from:"A", to:"B" }, { code:c, from:"D", to:"E" }]);
  assert.equal(suggest(e, context(rows, { [a]:"A" }, c+"|D"), b), null);
  assert.equal(suggest(e, context(rows, {}, a+"|A"), b), null);
});

test("skip unavailable, partial, internally conflicting or uncertain options", () => {
  for (const option of ["TBA|open","Tue 08:30-09:20|reserved","Wed 09:00-10:00|full",
    "Wed 09:00-10:00|unknown", "Wed 09:00-10:00;TBA|open", "Tue 08:30-09:20;Tue 08:50-09:30|open"]) {
    assert.equal(suggest(e, context([base[0], a+"|B|"+option, base[2]]), b), null, option);
  }
  assert.equal(suggest(e, context(base,{[a]:"A"}, c+"|Missing"), b), null);
});

test("missing requirements, permissions and credit conflicts cannot be solved by swaps", () => {
  for (const rule of ["",b+"|"+c,b+"||||"+a,b+"|||||yes",b+"|||"+c]) {
    assert.equal(suggest(e,context(base,{[a]:"A"},"",[a+"|",rule]),b), null, rule);
  }
  assert.equal(suggest(e,context(base,{[a]:"A"},b+"|C+T"),b), null);
});
