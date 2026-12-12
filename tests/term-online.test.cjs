"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const online = require("../extension/term-online.js");

function table(heading, rows) {
  return "<h3><a><div>" + heading + "</div></a></h3><div><table>" +
    rows.map((r, i) => {
      const tag = i === 0 ? "th" : "td";
      return "<tr>" + r.map(value => "<" + tag + "><span>" + value + "</span></" + tag + ">").join("") + "</tr>";
    }).join("") + "</table></div>";
}
const main = table("Fall/winter term 2026&ndash;27", [
  ["Item","Winter Term (62 days)","Fall Term (62 days)","Multi-term Courses"],
  ["Classes begin","Monday, January&nbsp;4 *Note: December 30, 2026 for some placements","Tuesday, September 8","Tuesday, September 8"],
  ["Last day for enrolment and <br>course changes (drop/add)","Tuesday, January 12","Wednesday, September 16","Wednesday, September 16"],
  ["Classes end","Wednesday, April 7","Thursday, December 10","Wednesday, April 7"],
]);
const summer = table("Spring/summer term 2027", [
  ["Item","Spring Session","Summer Session","Full-Term Courses","Intersession"],
  ["Classes begin","Monday, May 3","Monday, June 28","Monday, May 3","Monday, May 3"],
  ["Last day for enrolment and course changes","May 10","July 5","May 10","May 10"],
  ["Classes end","June 18","August 13","August 13","May 28"],
]);
const publication = table("Fall/winter 2026-2027", [
  ["Date (2026)", "Item"],
  ["June 12","Fall/winter undergraduate master course timetable available in Student Center and MyTimetable"],
]);

test("matches Registrar headings by academic year and column label, not page order", () => {
  const stale = table("Spring/summer 2026", [
    ["Date (2026)","Item"], ["February 20","View only: Class search on MyTimetable"],
  ]);
  const terms = online.parse(summer + publication + main + stale);
  assert.deepEqual(terms.map(item => item.term), ["Fall 2026","Winter 2027","Spring 2027","Spring/Summer 2027","Summer 2027"]);
  assert.deepEqual(terms[1], { term: "Winter 2027", start: "2027-01-04", end: "2027-04-07", deadline: "2027-01-12", timetable: "2026-06-12" });
  assert.deepEqual(terms[4], { term: "Summer 2027", start: "2027-06-28", end: "2027-08-13", deadline: "2027-07-05", timetable: "" });
  assert.equal(terms[3].start, "2027-05-03");
});

test("unverifiable dates and conflicting updates do not become published sessions", () => {
  assert.deepEqual(online.parse(main.replace("2026&ndash;27","2026-28")), []);
  assert.deepEqual(online.parse("<script>" + main + "</script><template>" + summer + "</template>"), []);
  for (const bad of ["TBD","January 4, 2028","February 31","Friday, January 4","May 8"]) {
    const page = main.replace("Monday, January&nbsp;4", bad);
    assert.deepEqual(online.parse(page).map(d => d.term), ["Fall 2026"]);
  }
  assert.deepEqual(online.parse(main + main.replace("Wednesday, April 7", "April 8")).map(d => d.term), ["Fall 2026"]);
  assert.equal(online.parse(main.replace("Tuesday, January 12", "TBA"))[1].deadline, "");
});

test("one anonymous page, no student fields, explicit refresh bypasses in-memory cache", async t => {
  let count = 0;
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url, "https://registrar.mcmaster.ca/dates-and-deadlines/");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.equal(options.body, undefined);
    return { status: 200, url, text: async () => ++count === 1 ? main : summer };
  });
  const [a, b] = await Promise.all([online.refresh(), online.refresh()]);
  assert.equal(a.status, "ok");
  assert.equal(a, b);
  assert.equal(await online.refresh(), a);
  assert.equal(count, 1);
  assert.equal((await online.refresh({force:true})).terms.length, 3);
  assert.equal(count, 2);
});

test("do not label cached data as fresh when the new page is unavailable or unrelated", async t => {
  for (const response of [
    {status: 503, text: async () => main},
    {status: 200, text: async () => "<h3>Sign in</h3>"},
    {status: 200, url: "https://example.invalid/", text: async () => main},
    {status: 200, text: async () => { throw Error("offline"); }},
  ]) {
    const request = t.mock.method(global, "fetch", async () => response);
    const result = await online.refresh({force:true});
    assert.equal(result.status, "unavailable");
    assert.deepEqual(result.terms, []);
    request.mock.restore();
  }
});
