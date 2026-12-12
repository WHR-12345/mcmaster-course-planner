"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const e = require("../extension/engine.js");
const a = "TEST 2AA3", b = "TEST 2BB3";
const mon = "Mon 09:00-10:00", tue = "Tue 09:00-10:00";
const row = (code, id, time, date = "", part = "") => [code, id, time, "open", date, part].join("|");
const make = (rows, overrides) => ({sections: rows.join("\n"), rules: a + "|\n" + b + "|", ...overrides});
const ctx = (term, completed = "") => e.termContext({current: "Winter 2027", terms: {"Winter 2027": term}, completed});

test("registration supersedes a saved plan, including preview maps and the raw engine path", () => {
  const term = make([row(a,"C1",mon), row(a,"C2",tue), row(b,"C1",mon)], {
    registered: a + "|C2", planned: {[a]: "C1", [b]: "C1"},
  });
  const context = ctx(term);
  assert.equal(context.planned.has(a), false);
  assert.equal(context.viablePlans.get(b), "C1");
  assert.equal(term.planned[a], "C1");
  context.planned.set(a, "C1");
  assert.equal(e.assess(b, context).status, "eligible");
  term.registered = a + "|C1";
  const actual = e.assess(a, ctx(term));
  assert.equal(actual.status, "registered");
  assert.ok(actual.issues.some(i => i.tag === "时间冲突" && i.severity === "hard"));
  assert.equal(e.assess(b, ctx(term)).status, "blocked");
});

test("stale completed and earlier plans cannot occupy a slot, explicit registration can", () => {
  const term = make([row(a,"C1",mon), row(b,"C1",mon)], {planned:{[a]:"C1"}});
  assert.equal(e.assess(b, ctx(term, a)).status, "eligible");
  assert.equal(e.assess(b, ctx({...term, earlier:a})).status, "eligible");
  assert.equal(e.assess(b, ctx({...term, registered:a+"|C1"}, a)).status, "blocked");
});

test("a clash plus a B-only alternate with no previous A leaves no selectable bundle", () => {
  const term = make([row(a,"C1",mon), row(b,"C1",mon), row(b,"C2",tue,"","B")], {registered:a+"|C1"});
  const result = e.assess(b, ctx(term));
  assert.equal(result.status, "blocked");
  assert.ok(result.options.every(o => !o.selectable));
  assert.ok(result.issues.some(i => i.tag === "跨学期课程缺少 A 部分"));
});

test("even TBA cannot interfere when the shared date interval contains no actual class", () => {
  const term = make([row(a,"C1","TBA","2027-02-02..2027-02-07"),
    row(b,"C1",mon,"2027-02-01..2027-02-08"),
    row(b,"C2","Sun 23:00-23:30","2027-02-07..2027-02-07")], {registered:a+"|C1"});
  assert.deepEqual(e.assess(b, ctx(term)).options.map(x => x.uncertain), [false,true]);
  term.sections = term.sections.replace("TBA", "Sun 23:30-23:40");
  assert.deepEqual(e.assess(b, ctx(term)).options.map(x => x.clashes.length), [0,0]);
  term.sections = term.sections.replace("23:30-23:40", "23:29-23:40");
  assert.deepEqual(e.assess(b, ctx(term)).options.map(x => x.clashes.length), [0,1]);
});

test("a repeated day in one slot is not a self-clash, separate components still are", () => {
  const term = make([row(a,"C1","Mon, M 09:00-10:00"), row(a,"C2+L2",mon+"; "+mon),
    row(a,"C3+T3+L3",mon+"; Mon 09:59-10:20; TBA")]);
  assert.deepEqual(e.assess(a, ctx(term)).options.map(o => o.selectable), [true,false,false]);
});

test("a combined session sees both spring and summer meetings even for a repeated course code", () => {
  const current = "Spring/Summer 2027";
  const pair = {current, terms:{
    "Spring 2027":make([row(a,"S1",mon)], {registered:a+"|S1"}),
    "Summer 2027":make([row(a,"S2",tue)], {registered:a+"|S2"}),
    [current]:make([row(b,"X1",mon),row(b,"X2",tue)]),
  }};
  assert.deepEqual(e.assess(b,e.termContext(pair)).options.map(o=>o.clashes), [[a+" S1"],[a+" S2"]]);
});
