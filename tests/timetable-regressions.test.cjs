const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { readDisplayedGuestSchedule } = require("../extension/timetable.js");
const engine = require("../extension/engine.js");

function element(innerText, { laidOut = true, visible = true } = {}) {
  return { innerText, getClientRects: () => laidOut ? [{}] : [], checkVisibility: () => visible };
}

const lecture = "LEC C01\nLEC C01\nSeats: Available";
const lectureAndLab = "LEC C01 - LAB L02\nLEC C01\nSeats: Available\nLAB L02\nSeats: Available";

function course({ code = "STATS 2B03", term = "2027 Winter: Jan 4 - Apr 7",
  times = "Mon : 5:30 PM to 6:20 PM", parts = [element(lecture)], visibility } = {}) {
  return {
    ...element(code, visibility),
    parentElement: element([code, term, times].join("\n")),
    closest: () => ({ querySelectorAll: () => parts }),
  };
}

function read(headings, options = {}) {
  const { location = {}, buttons = [element("Sign In")] } = options;
  const document = { querySelectorAll: selector => selector === "button" ? buttons : headings };
  const guestPage = { protocol: "https:", hostname: "mytimetable.mcmaster.ca", pathname: "/criteria.jsp" };
  // Chrome serializes the function before injection. Running only its source checks for accidental outer dependencies.
  const result = vm.runInNewContext(`(${readDisplayedGuestSchedule.toString()})()`, {
    document, location: { ...guestPage, ...location },
  });
  return result && JSON.parse(JSON.stringify(result));
}

test("guest reader accepts the term-specific suffix shown for year-long courses", () => {
  const first = read([course({ code: "KINESIOL 4RR6A", term: "2026 Fall: Sep 8 - Dec 8" })]);
  const second = read([course({ code: "KINESIOL 4RR6B" })]);
  assert.equal(first.term, "Fall 2026");
  assert.equal(second.term, "Winter 2027");
  assert.equal(engine.firstHalf("KINESIOL 4RR6", "C01+L01", engine.schedule(first.rows.join("\n"))), true);
  assert.equal(engine.firstHalf("KINESIOL 4RR6", "C01+L01", engine.schedule(second.rows.join("\n"))), false);
});

test("guest reader ignores hidden alternate sections and hidden course cards", () => {
  const snapshot = read([
    course({ parts: [element(lecture), element(lectureAndLab, { visible: false })] }),
    course({ code: "MATH 3MB3", visibility: { laidOut: false } }),
  ]);
  assert.deepEqual(snapshot.rows, ["STATS 2B03 | C01 | Mon 17:30-18:20 | open | 2027-01-04..2027-04-07"]);
  assert.equal(snapshot.skipped, 0);
});

test("guest reader reports ambiguous listings without blocking other courses", () => {
  const snapshot = read([
    course({ parts: [element(lecture), element(lectureAndLab)] }),
    course({ code: "MATH 3MB3" }),
    course({ code: "MATH 3CV3", parts: [element("LEC C01 - invalid component")] }),
  ]);
  assert.equal(snapshot.rows.length, 1);
  assert.match(snapshot.rows[0], /^MATH 3MB3 /);
  assert.equal(snapshot.skipped, 2);
});

test("guest reader keeps unknown time distinct from explicitly asynchronous delivery", () => {
  const snapshot = read([
    course({ times: "Wednesday : 5:30 PM to 6:20 PM\nThursday : 5:30 PM to 6:20 PM\nTime to be announced",
      parts: [element(lectureAndLab)] }),
    course({ code: "MATH 3MB3", times: "Online" }),
    course({ code: "MATH 3NA3", times: "Online – Asynchronous" }),
    course({ code: "MATH 3CV3", times: "Thu : 18:30 PM to 6:20 PM" }),
  ]);
  const schedule = engine.schedule(snapshot.rows.join("\n"));
  for (const code of ["STATS 2B03", "MATH 3MB3", "MATH 3CV3"]) {
    assert.equal(schedule.get(code)[0].meetings, null);
  }
  assert.deepEqual(schedule.get("MATH 3NA3")[0].meetings, []);
});

test("guest reader validates calendar dates and preserves midnight and noon", () => {
  const snapshot = read([
    course({ code: "MATH 3CV3", term: "2027 Fall: Feb 31 - Apr 7" }),
    course({ term: "2027 Winter: Jan 4 – Apr 7", times: "Monday, Friday: 12:00 PM – 1:05 PM\nSaturday: 12:00 AM to 1:05 AM" }),
  ]);
  assert.equal(snapshot.term, "Winter 2027");
  assert.equal(snapshot.skipped, 1);
  assert.deepEqual(snapshot.rows, ["STATS 2B03 | C01 | Mon, Fri 12:00-13:05; Sat 00:00-01:05 | open | 2027-01-04..2027-04-07"]);
});

test("guest reader uses only matching seat records and accepts structured clinical bundles", () => {
  const snapshot = read([
    course({ parts: [element("LEC C01 - LAB L02\nSeats: Available\nSeats: Available\nSeats: Available")] }),
    course({ code: "NURSING 4K10", times: "Tue : 7:30 AM to 8:20 AM", parts: [element("CLN P01\nSeats: Reserved")] }),
    course({ code: "MATH 3MB3", parts: [element("LEC C01\nSeats: Closed")] }),
  ]);
  const schedule = engine.schedule(snapshot.rows.join("\n"));
  assert.equal(schedule.get("STATS 2B03")[0].seat, "unknown");
  assert.equal(schedule.get("NURSING 4K10")[0].seat, "reserved");
  assert.equal(schedule.get("NURSING 4K10")[0].id, "P01");
  assert.equal(schedule.get("MATH 3MB3")[0].seat, "full");
});

test("guest reader deduplicates identical rows and omits conflicting rows for the same bundle", () => {
  const duplicate = read([course(), course()]);
  assert.equal(duplicate.rows.length, 1);
  const differentTimes = course({ times: "Tue : 7:30 AM to 8:20 AM" });
  const conflicting = read([course(), differentTimes, course()]);
  assert.deepEqual(conflicting.rows, []);
  assert.equal(conflicting.skipped, 1);
});

test("guest reader rejects the wrong endpoint, signed-in pages, and mixed semesters", () => {
  assert.equal(read([course()], { location: { port: "8443" } }), null);
  assert.equal(read([course()], { location: { pathname: "/shoppingcart.jsp" } }), null);
  assert.equal(read([course()], { buttons: [element("Sign In", { visible: false })] }), null);
  assert.equal(read([course()], { buttons: [element("Sign In"), element("Sign Out")] }), null);
  assert.equal(read([course(), course({ code: "MATH 3MB3", term: "2026 Fall: Sep 8 - Dec 8" })]), null);
});
