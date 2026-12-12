"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const facts = require("../extension/calendar-index.js");
const digests = require("../extension/calendar-digests.js");
const engine = require("../extension/engine.js");
const find = (year, title) => facts[year].find(([name]) => name === title);

test("minor notes, upper-level minima and current CS rules never become whole-degree totals", () => {
  for (const [year, rows] of Object.entries(facts)) {
    for (const [name, , rules, review] of rows) {
      if (review.minorUnits) {
        assert.ok([24, 30].includes(review.minorUnits), name);
        assert.ok(!rules.some(([kind]) => kind === "D" || kind === "L"), name);
        assert.ok(rules.reduce((sum, [, units]) => sum + units, 0) <= review.minorUnits, name);
      }
    }
    const [, , cs, review] = find(year, "Minor in Computer Science");
    if (Number(year) < 2024) {
      assert.equal(review.minorUnits, 24);
      assert.deepEqual(cs, [["S", 18, "COMPSCI", 2, 5]]);
    } else {
      assert.equal(review.minorUnits, 30);
      assert.equal(cs.filter(([kind]) => kind === "R").length, 6);
      assert.ok(cs.some(row => row.includes("COMPSCI 2C03")));
      assert.equal(cs.some(row => row.includes("MATH 1MP3")), year !== "2026");
    }
    assert.deepEqual(find(year, "Minor in Greek")[2], [["S", 18, "GREEK", 2, 5]]);
    assert.deepEqual(find(year, year === "2022" ? "Minor in Classics" : "Minor in Greek and Roman Studies")[2], []);
    assert.deepEqual(find(year, "Minor in English and Cultural Studies")[2],
      [["S", 6, "ENGLISH", 1, 1], ["S", 18, "ENGLISH", 2, 3]]);
    assert.deepEqual(find(year, "Minor in Public Leadership")[2].map(row => row[1]), [3, 3, 6, 12]);
    assert.deepEqual(find(year, "Physician Assistant (B.H.Sc.)")[2], []);
  }
  assert.deepEqual(find(2026, "Minor in Communication and Media Studies")[2].map(row => row[1]), [3, 3, 9, 9]);
});

test("editions carry a PDF digest and structurally consistent, reviewable facts", () => {
  assert.deepEqual(Object.keys(facts), ["2022", "2023", "2024", "2025", "2026"]);
  assert.deepEqual(Object.keys(digests), Object.keys(facts));
  assert.equal(new Set(Object.values(digests)).size, Object.keys(facts).length);
  for (const [year, entries] of Object.entries(facts)) {
    assert.match(digests[year], /^[0-9a-f]{64}$/);
    assert.ok(entries.length >= (Number(year) < 2024 ? 300 : 310));
    assert.ok(entries.filter(([, , rules]) => rules.some(([kind]) => "ROC".includes(kind))).length >= 230);
    for (const [name, page, rules, meta] of entries) {
      assert.ok(Number.isInteger(page) && page > 0, name);
      assert.ok(Number.isInteger(meta.omitted) && meta.omitted >= 0, name);
      assert.ok(Array.isArray(meta.topics) && Array.isArray(meta.zero), name);
      if (!rules.length) assert.ok(meta.topics.includes("manual"), name);
      for (const code of meta.zero) assert.equal(engine.undergraduateUnits(code), 0);
      const total = rules.find(([kind]) => kind === "D")?.[1];
      let requested = 0;
      for (const [kind, units, ...choices] of rules) {
        assert.ok(["D", "L", "R", "O", "U", "S", "C"].includes(kind));
        if (kind !== "D" && kind !== "L") requested += units;
        if (kind === "S") {
          assert.ok(choices[1] >= 1 && choices[2] <= 5 && choices[1] <= choices[2]);
        }
        if (!["R", "O", "C"].includes(kind)) continue;
        assert.equal(new Set(choices).size, choices.length, name);
        const amounts = choices.map(code => engine.undergraduateUnits(code));
        assert.ok(amounts.every(amount => amount > 0), name);
        if (kind === "R") assert.deepEqual(amounts, [units], name);
        if (kind === "O") {
          assert.equal(new Set(amounts).size, 1);
          assert.equal(units % amounts[0], 0);
          assert.ok(choices.length > units / amounts[0]);
        }
        if (kind === "C") assert.ok(new Set(amounts).size > 1);
      }
      if (total) assert.ok(requested <= total, name);
    }
  }
});

test("chemistry keeps 18 units with one substitution rather than requiring both organic chemistry courses", () => {
  for (const year of Object.keys(facts)) {
    const [, , rules] = find(year, "Honours Chemistry (B.Sc.)");
    const fixed = ["2II3", "2LB3", "2OD3", "2P03", "2Q03"].map(number => "CHEM " + number);
    const required = rules.filter(([kind, , code]) => kind === "R" && fixed.includes(code));
    assert.equal(required.length, 5);
    const choice = rules.find(row => row.includes("CHEM 2OG3"));
    assert.deepEqual(choice, ["O", 3, "CHEM 2OG3", "CHEM 2OC3"]);
    assert.equal(required.reduce((total, row) => total + row[1], choice[1]), 18);
    assert.ok(!rules.some(([kind, , code]) => kind === "R" && choice.includes(code)));
  }
});

test("stream alternatives, non-credit work and older cohorts are not merged with current coursework", () => {
  for (const year of Object.keys(facts)) {
    const [, , automation, review] = find(year, year === "2022"
      ? "Automation Engineering Technology Co-op (B.Tech.)"
      : "Automation Systems Engineering Technology Co-op (B.TECH.)");
    assert.ok(review.topics.includes("pathway"));
    assert.ok(review.zero.includes("ENGINEER 1EE0"));
    assert.ok(automation.some(rule => rule.includes("PROCTECH 2CA3")));
    if (year === "2022") {
      assert.ok(automation.some(rule => rule.includes("SMRTTECH 3CC3")));
      assert.ok(!automation.some(rule => rule.includes("SMRTTECH 4AI3")));
    } else {
      assert.ok(!automation.some(rule => rule.some(value => /^(SMRTTECH|SFWRTECH) /.test(value))));
    }
    const [, , gateway, info] = find(year, "Mathematics and Statistics Gateway");
    assert.equal(gateway.length, 0);
    assert.ok(info.topics.includes("manual"));
    const [, , life] = find(year, "Honours Life Sciences (B.Sc.)");
    assert.ok(life.some(([kind, units, ...codes]) => kind === "O" && units === 6 && codes.includes("LIFESCI 3AA3")));
  }
  assert.ok(find(2026, "Honours Integrated Science (Level I)")[2].some(row => row.includes("ISCI 1A24")));
  assert.ok(find(2026, "Honours Life Sciences (B.Sc.)")[2].some(([kind]) => kind === "C"));
  assert.ok(find(2024, "Bachelor of Science in Nursing — Basic (A) Stream (B.Sc.N.)")[2].some(row => row.includes("HTHSCI 1H06")));
});

test("2022 and 2023 keep the correct program names, pages and distinct core lists", () => {
  const degree = "Honours Mathematics and Statistics (B.Sc.)";
  for (const [year, page] of [[2022, 297], [2023, 301]]) {
    const [, actualPage, rules] = find(year, degree);
    assert.equal(actualPage, page);
    const core = rules.find(([kind, units]) => kind === "O" && units === 9);
    assert.equal(core.includes("STATS 2DA3"), year === 2023);
    assert.ok(core.includes("STATS 3U03"));
    assert.ok(rules.some(row => row.includes("MATH 2XX3")));
    assert.ok(!rules.some(row => row.includes("MATH 2MC3")));
    assert.ok(rules.some(row => row.includes("MATH 1C03")));
    assert.ok(rules.some(([kind, units]) => kind === "U" && units === 15));
    assert.ok(find(year, "Honours History (B.A.)")[2].some(([kind, units]) => kind === "D" && units === 120));
    assert.equal(find(year, "Honours Arts & Science (B.ARTS Sc.)")[1], year === 2022 ? 46 : 44);
    assert.ok(!find(year, "Minor in Commerce (B.A.)"));
  }
  assert.equal(find(2023, "Honours English and Cultural Studies (B.A.)")[1], 191);
  assert.equal(find(2023, "Honours Physics (B.Sc.)")[1], 318);
  assert.equal(find(2023, "Honours Mathematics and Statistics - Statistics Specialization (B.Sc.)")[1], 306);
  assert.ok(!find(2022, "Honours Mathematics and Statistics - Statistics Specialization (B.Sc.)"));
});

test("non-credit PNB tutorial stays separate from the six graded courses in every edition", () => {
  for (const year of Object.keys(facts)) {
    const [, , rules, review] = find(year, "Honours Psychology, Neuroscience & Behaviour (B.A.)");
    assert.ok(review.zero.includes("PNB 2XT0"));
    assert.ok(!rules.some(rule => rule.includes("PNB 2XT0")));
    const fixed = rules.filter(([kind, , code]) => kind === "R" && /^PNB 2X[A-F]3$/.test(code));
    assert.equal(fixed.length, 6);
    assert.equal(fixed.reduce((n, row) => n + row[1], 0), 18);
  }
});
