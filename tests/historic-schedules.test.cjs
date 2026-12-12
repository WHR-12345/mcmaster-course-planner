"use strict";

// Sources, scope and exclusions: ../tools/historical-sections.md
// The IDs below are local test handles. An outline gives meeting times, not
// availability, linkage permissions, academic eligibility or registration.
const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../extension/engine.js");

// One label identifies the course and its lecture pattern. Each alternative
// adds its own lecture, tutorial or lab slots to those common meetings.
function bundles(code, common, alternatives) {
  return Object.entries(alternatives).map(([id, slots]) =>
    ({ code, id, row: [code,id,[common, slots].filter(Boolean).join("; "),"unknown"].join(" | ") }));
}

// Explicit hand comparisons, independent of the scheduling implementation.
// The year groups follow the publication's teaching term, not the URL date.
const history = [
  {
    term: "Winter 2022",
    items: [
      ...bundles("ECON 2Z03", "", {
        E1: "Mon Wed 14:30-15:20; Fri 16:30-17:20; Mon 13:30-14:20",
        E2: "Mon 19:00-22:00; Mon 18:00-19:00",
      }),
      ...bundles("ANTHROP 2U03", "", { A: "Mon Wed Thu 13:30-14:20" }),
      ...bundles("POLSCI 2H03", "", { P: "Mon 12:30-13:20; Tue 13:30-14:20" }),
      ...bundles("HLTHAGE 2F03", "", { H: "Mon Wed 11:30-12:20; Fri 13:30-14:20" }),
    ],
    collisions: ["E1 A"], pairs: 9,
  },
  {
    term: "Fall 2023",
    items: [
      ...bundles("MECHENG 2Q04", "", {
        M: "Mon Thu 15:30-16:20; Tue 16:30-17:20; Fri 16:30-18:20",
      }),
      ...bundles("PROCTECH 2CE3", "Wed 14:30-16:20; Fri 08:30-09:20", {
        PM08: "Mon 08:30-10:50", PM12: "Mon 12:00-14:20", PM15: "Mon 15:00-17:20",
        PM18: "Mon 18:00-20:20", PT18: "Thu 18:30-20:50", PF15: "Fri 15:00-17:20", PF18: "Fri 18:00-20:20",
      }),
      ...bundles("GENTECH 3LS3", "Tue 19:30-21:20", {
        G1: "Tue 14:30-15:20", G2: "Tue 15:30-16:20", G3: "Fri 09:30-10:20",
        G4: "Fri 10:30-11:20", G5: "Mon 14:30-15:20",
      }),
    ],
    collisions: ["M PM15", "M PF15", "M PF18", "PM15 G5"], pairs: 47,
  },
  {
    term: "Fall 2024",
    items: [
      ...bundles("MATH 2R03", "Mon Wed 08:30-09:20; Fri 10:30-11:20", {
        M1: "Mon 10:30-11:20", M2: "Tue 13:30-14:20",
      }),
      ...bundles("IBEHS 4P04", "Mon Wed 13:30-14:20", {
        I1: "Mon 10:30-12:20", I2: "Tue 10:30-12:20", I3: "Wed 10:30-12:20",
        I4: "Thu 10:30-12:20", I5: "Fri 10:30-12:20",
      }),
    ],
    collisions: ["M1 I1", "M1 I5", "M2 I5"], pairs: 10,
  },
  {
    term: "Fall 2025",
    items: [
      ...bundles("CIVENG 2A03", "Thu 12:30-14:20; Tue 08:30-10:20", {
        C1: "Wed 14:30-17:20", C2: "Thu 14:30-17:20", C3: "Mon 14:30-17:20",
      }),
      ...bundles("IBEHS 3A03", "Mon Wed 11:30-12:20; Fri 13:30-14:20", {
        I1: "Mon 10:30-11:20", I2: "Thu 11:30-12:20", I3: "Tue 10:30-11:20", I4: "Wed 09:30-10:20",
      }),
      ...bundles("IBEHS 4QZ3", "", { Q: "Tue Thu Fri 08:30-09:20; Tue 10:30-11:20" }),
      ...bundles("ENGPHYS 3BA3", "Mon Wed 08:30-09:20", {
        E1: "Tue 14:30-17:20", E2: "Thu 14:30-17:20", E3: "Fri 14:30-17:20",
      }),
    ],
    collisions: ["C1 Q", "C2 Q", "C3 Q", "C2 E2", "I3 Q"], pairs: 43,
  },
  {
    term: "Winter 2026",
    items: [
      ...bundles("ENGPHYS 3PN4", "", { E: "Mon Wed Thu 13:30-14:20; Mon 09:30-10:20; Tue 14:30-17:20" }),
      ...bundles("COMMERCE 2BC3", "", {
        B2: "Wed 16:30-18:20; Fri 16:30-17:20", B3: "Mon 12:30-14:20; Wed 12:30-13:20",
        B4: "Tue 14:30-16:20; Thu 14:30-15:20", B5: "Tue 10:30-12:20; Thu 10:30-11:20",
        B6: "Tue 08:30-10:20; Thu 08:30-09:20",
      }),
      ...bundles("COMMERCE 2KA3", "", {
        K1: "Mon 12:30-14:20; Wed 12:30-13:20", K2: "Tue 16:30-18:20; Thu 16:30-17:20",
        K3: "Mon 08:30-10:20; Wed 08:30-09:20", K4: "Wed 16:30-18:20; Fri 16:30-17:20",
        K5: "Mon 10:30-12:20; Wed 10:30-11:20",
      }),
    ],
    collisions: ["E B3", "E B4", "E K1", "E K2", "E K3", "B2 K4", "B3 K1"], pairs: 35,
  },
];

const snapshot = sample => ({ sections: sample.items.map(item => item.row).join("\n"), planned: {} });
const option = (ctx, course) => engine.assess(course.code, ctx).options.find(value => value.id === course.id);

for (const sample of history) {
  const { term, items, collisions, pairs } = sample;
  test(term + " public outlines: " + pairs + " distinct course-bundle pairs in both directions", () => {
    const saved = snapshot(sample);
    const profile = { current: term, terms: { [term]: saved } };
    const baseline = engine.termContext(profile);
    const found = [];
    let checked = 0;
    for (const [i, left] of items.entries()) {
      const section = option(baseline, left);
      assert.ok(section && !section.uncertain && !section.clashes.length, left.id);
      assert.equal(section.seat, "unknown");
      assert.equal(engine.assess(left.code, baseline).status, "unknown");
      for (const right of items.slice(i + 1)) {
        if (left.code === right.code) continue;
        const label = left.id + " " + right.id;
        const expected = collisions.includes(label);
        if (engine.overlaps(section, option(baseline, right))) found.push(label);
        for (const [a, b] of [[left, right], [right, left]]) {
          const view = engine.termContext(profile, {planned: new Map([[a.code, a.id]])});
          const result = option(view, b);
          assert.equal(result.clashes.length > 0, expected, label);
          assert.equal(result.selectable, !expected, label);
        }
        checked++;
      }
    }
    assert.equal(checked, pairs);
    assert.deepEqual(found.sort(), [...collisions].sort());
    assert.deepEqual(saved.planned, {});
  });
}

test("Fall 2024 changing a tutorial restores one option but not the Friday lecture conflict", () => {
  const sample = history.find(s => s.term === "Fall 2024");
  const t = snapshot(sample);
  const inspect = () => engine.assess("IBEHS 4P04", engine.termContext({
    current: sample.term, terms: { [sample.term]: t },
  })).options.filter(o => o.selectable).map(o => o.id);
  t.planned["MATH 2R03"] = "M1";
  assert.deepEqual(inspect(), ["I2", "I3", "I4"]);
  t.planned["MATH 2R03"] = "M2";
  assert.deepEqual(inspect(), ["I1", "I2", "I3", "I4"]);
  delete t.planned["MATH 2R03"];
  assert.deepEqual(inspect(), ["I1", "I2", "I3", "I4", "I5"]);
});

test("no future sections or future registrations affect a replay of an earlier teaching year", () => {
  for (const [i, sample] of history.entries()) {
    const profile = {current: sample.term, terms: {[sample.term]: snapshot(sample)}};
    const current = engine.termContext(profile);
    for (const future of history.slice(i + 1)) {
      const first = future.items[0];
      profile.terms[future.term] = {...snapshot(future), registered: first.code + " | " + first.id};
    }
    const after = engine.termContext(profile);
    assert.deepEqual(after.earlier, new Set());
    assert.deepEqual(after.schedule, current.schedule);
    for (const course of sample.items) assert.deepEqual(option(after, course), option(current, course));
  }
});
