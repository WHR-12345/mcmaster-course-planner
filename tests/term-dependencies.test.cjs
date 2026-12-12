"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const e = require("../extension/engine.js");
const { readDisplayedGuestSchedule } = require("../extension/timetable.js");

const a = "DEPT 2X03", b = "DEPT 2XX3", c = "DEPT 3X03", d = "DEPT 4X03";
const single = (code, prior = "") => ({
  sections: code + " | C01 | ASYNC | open",
  rules: code + " | " + prior,
  planned: { [code]: "C01" },
});
const profile = (terms, current = Object.keys(terms)[0]) => ({ current, completed: "", terms });

test("a winter prerequisite unlocks conditionally after a fall plan, then cascades on removal and recovery", () => {
  const p = profile({
    "Winter 2027": single(b, a),
    "Fall 2027": single(d, c),
    "Spring/Summer 2027": single(c, b),
    "Fall 2026": single(a),
  });
  const original = structuredClone(p);
  let ctx = e.termContext(p);
  assert.deepEqual([...ctx.inherited], [a]);
  assert.equal(e.assess(b, ctx).status, "conditional");
  assert.equal(ctx.viablePlans.get(b), "C01");
  assert.deepEqual(ctx.invalidByTerm, new Map());
  assert.deepEqual(p, original);
  delete p.terms["Fall 2026"].planned[a];
  ctx = e.termContext(p);
  assert.equal(e.assess(b, ctx).status, "blocked");
  assert.equal(e.assess(b, ctx).options[0].selectable, false);
  assert.deepEqual([...ctx.invalidByTerm], [["Winter 2027", [b]], ["Spring/Summer 2027", [c]], ["Fall 2027", [d]]]);
  assert.equal(ctx.viablePlans.size, 0);
  assert.equal(p.terms["Winter 2027"].planned[b], "C01");
  p.current = "Fall 2026";
  assert.deepEqual(e.termContext(p, { planned: new Map([[a, "C01"]]) }).invalidByTerm, new Map());
  assert.deepEqual(p.terms[p.current].planned, {});
  p.terms[p.current].registered = a + " | C01";
  assert.deepEqual(e.termContext(p).invalidByTerm, new Map());
  p.current = "Winter 2027";
  p.completed = a;
  p.terms["Fall 2026"] = single(a);
  ctx = e.termContext(p);
  assert.equal(e.assess(b, ctx).status, "eligible");
  assert.equal(ctx.invalidByTerm.size, 0);
});

test("future, same-term and invalid earlier plans cannot fulfill a strict prerequisite", () => {
  const p = profile({ "Winter 2027": single(b, a), "Fall 2027": single(a) });
  assert.equal(e.assess(b, e.termContext(p)).status, "blocked");
  p.terms["Fall 2026"] = { ...single(a), sections: a + " | C01 | ASYNC | full" };
  assert.equal(e.assess(b, e.termContext(p)).status, "blocked");
  p.terms[p.current].registered = a + "|";
  assert.equal(e.assess(b, e.termContext(p)).status, "blocked");
  p.terms[p.current].registered = "";
  p.terms[p.current].earlier = a;
  const ctx = e.termContext(p);
  assert.equal(e.assess(b, ctx).status, "conditional");
  assert.equal(ctx.inherited.size, 0);
});

test("mutual corequisites can be staged together, removal invalidates all dependants", () => {
  const p = profile({ "Fall 2026": {
    sections: [a,b,c,d].map(code => single(code).sections).join("\n"),
    rules: [a + "|||"+ b, b + "|||" + a, c + "||" + b, d + "|||" + c].join("\n"),
    planned: {},
  } });
  for (const code of [a,b,c,d]) {
    const entry = e.assess(code, e.termContext(p));
    assert.ok(entry.options[0].selectable);
    p.terms[p.current].planned[code] = "C01";
  }
  let ctx = e.termContext(p);
  assert.equal(ctx.viablePlans.size, 4);
  assert.equal(e.assess(d, ctx).status, "conditional");
  delete p.terms[p.current].planned[a];
  ctx = e.termContext(p);
  assert.equal(ctx.viablePlans.size, 0);
  assert.equal(e.assess(d, ctx).status, "blocked");
  assert.equal(e.assess(d, ctx).issues[0].tag, "缺同修");
  assert.equal(e.assess(a, ctx).options[0].selectable, true);
});

test("earlier plans transfer exclusions in both directions and do not duplicate credits", () => {
  const earlier = single(a);
  const p = profile({ "2026 Fall": { ...earlier, rules: a + "||||" + b },
    "Winter 2027": { ...single(b), sections: [single(b).sections, earlier.sections].join("\n") } }, "Winter 2027");
  let ctx = e.termContext(p);
  assert.equal(e.assess(a, ctx).status, "blocked");
  assert.equal(e.assess(b, ctx).issues[0].tag, "学分冲突");
  p.terms["2026 Fall"].rules = a + "|";
  p.terms[p.current].rules = b + "||||" + a;
  ctx = e.termContext(p);
  assert.equal(e.assess(b, ctx).options[0].selectable, false);
});

test("A alone cannot grant credit, B needs A, and the pair feeds next-term prerequisites once", () => {
  const first = single(a), second = single(a);
  first.sections += " | | A";
  second.sections += " | | B";
  const p = profile({ "Fall 2026": first, "Winter 2027": second, "Summer 2027": single(b,a) }, "Winter 2027");
  let ctx = e.termContext(p);
  assert.equal(ctx.earlier.has(a), false);
  assert.equal(ctx.viablePlans.size, 1);
  assert.equal(ctx.invalidByTerm.size, 0);
  p.current = "Summer 2027";
  assert.deepEqual([...e.termContext(p).earlier], [a]);
  delete first.planned[a];
  ctx = e.termContext(p);
  assert.deepEqual([...ctx.invalidByTerm], [["Winter 2027", [a]], ["Summer 2027", [b]]]);
});

test("Spring and Summer run sequentially while the combined period can conflict with both", () => {
  const item = (code, dates) => ({ ...single(code), sections: code + " | C01 | Wed 10:00-10:50 | open | " + dates });
  const p = profile({
    "Spring 2027": item(a, "2027-05-03..2027-06-18"),
    "Summer 2027": { ...item(b, "2027-06-21..2027-08-06"), rules: b + "|" + a },
  }, "Summer 2027");
  assert.equal(e.assess(b, e.termContext(p)).status, "conditional");
  p.terms["Spring/Summer 2027"] = item(c, "2027-05-03..2027-08-06");
  const ctx = e.termContext(p);
  assert.equal(ctx.earlier.has(c), false);
  assert.equal(ctx.invalidByTerm.size, 3);
  assert.equal(e.assess(b, ctx).options[0].clashes.length, 1);
  p.terms["Spring/Summer 2027"] = single(b);
  assert.ok(e.assess(b, e.termContext(p)).issues.some(issue => issue.tag === "学分冲突"));
});

test("time and availability must belong to the same section, including stale saved sections", () => {
  const term = {
    sections: [a + " | C01 | TBA | open", a + " | C02 | ASYNC | unknown", a + " | C03 | ASYNC | full"].join("\n"),
    rules: a + "|", planned: {},
  };
  const p = profile({ "Winter 2027": term });
  assert.equal(e.assess(a, e.termContext(p)).status, "unknown");
  term.sections += "\n" + a + " | C04 | ASYNC | open";
  assert.equal(e.assess(a, e.termContext(p)).status, "eligible");
  for (const unavailable of ["C03","C05"]) {
    term.planned[a] = unavailable;
    const result = e.assess(a, e.termContext(p));
    assert.equal(result.status, "blocked");
    assert.ok(result.options.find(o => o.id === "C04").selectable);
  }
  term.planned[a] = "C01";
  assert.equal(e.assess(a, e.termContext(p)).status, "unknown");
  term.planned[a] = "C04";
  term.rules = "";
  assert.equal(e.assess(a, e.termContext(p)).status, "unknown");
});

function guest(name, times) {
  const element = innerText => ({ innerText, getClientRects: () => [{}] });
  const heading = { ...element(a), parentElement: element(a + "\n2027 " + name + ": Jul 1 - Aug 3\n" + times),
    closest: () => ({ querySelectorAll: () => [element("LEC C01 - TUT T01 - LAB L01\nSeats: Available\nSeats: Available\nSeats: Available")] }) };
  const document = { querySelectorAll: query => query === "button" ? [element("SIGN IN")] : [heading] };
  const location = { protocol: "https:", hostname: "mytimetable.mcmaster.ca", pathname: "/criteria.jsp" };
  return vm.runInNewContext("(" + readDisplayedGuestSchedule.toString() + ")()", { document, location });
}

test("a TBA lab does not hide a conflicting tutorial and a mixed online bundle retains all known times", () => {
  const times = "Mon : 8:30 AM to 9:20 AM\nThu : 10:30 AM to 11:20 AM\n";
  const partial = guest("Summer", times + "Time to be announced");
  assert.equal(partial.term, "Summer 2027");
  const term = { sections: partial.rows[0] + "\n" + b + " | C01 | Thu 11:00-12:00 | open",
    registered: b + " | C01", rules: a + "|" };
  const p = profile({ "Summer 2027": term });
  const entry = e.assess(a, e.termContext(p));
  assert.equal(entry.status, "blocked");
  assert.equal(entry.options[0].clashes.length, 1);
  term.registered = "";
  assert.equal(e.assess(a, e.termContext(p)).status, "unknown");
  term.sections = guest("Summer", times + "Online – Asynchronous").rows[0];
  assert.equal(e.assess(a, e.termContext(p)).status, "eligible");
});

test("internal lecture, tutorial and lab overlaps disqualify only that bundle", () => {
  const p = profile({ "Spring 2027": { rules: a+"|", sections: [
    a + "| C01+T01+L01 | Tue 12:30-13:30; Wed 11:30-12:15; Wed 12:00-13:00 | open",
    a + "| C01+T01+L02 | Tue 12:30-13:30; Wed 11:30-12:15; Wed 12:15-13:00 | open",
  ].join("\n") } });
  const result = e.assess(a,e.termContext(p));
  assert.equal(result.status, "eligible");
  assert.deepEqual(result.options.map(o=>o.selectable),[false,true]);
});

test("partial elective pools collapse equivalent allocations and bound dissimilar overlapping groups", { timeout: 3000 }, () => {
  const codes = Array.from({ length: 15 }, (_, i) => "TEST 3" + String.fromCharCode(65 + i) + "03");
  const units = new Map(codes.map(code => [code, 3]));
  for (const distinct of [false, true]) {
    const groups = e.reportGroups(Array.from({ length: 12 }, (_, i) =>
      "Pool " + i + "|Elective|4|ANY" + (distinct ? "; EXCEPT: " + codes[i] : "")).join("\n"));
    const plan = e.allocate(groups, new Set(codes), [], new Set(), units);
    assert.equal(plan.searchLimited, distinct);
    assert.equal(plan.assignments.size, 15);
    assert.equal(plan.groups.reduce((sum, group) => sum + group.remaining, 0), 9);
    for (const [code, id] of plan.assignments) assert.ok(e.matches(groups.find(g => g.id === id), code));
  }
});
