"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const e = require("../extension/engine.js");
const timetableReader = fs.readFileSync(path.join(__dirname, "../extension/timetable.js"), "utf8");

const programSource = fs.readFileSync(path.join(__dirname, "../extension/program.js"), "utf8");
const catalogSource = fs.readFileSync(path.join(__dirname, "../extension/catalog.js"), "utf8");
const program = vm.runInNewContext(catalogSource + "\n" + programSource + "\nmathStatsProgram;");
const archiveCredits = program.archiveUnits(program.archive);

function context(settings = {}) {
  return {
    completed: new Set(), earlier: new Set(), registered: new Map(), planned: new Map(),
    schedule: new Map(), rules: new Map(), permissions: new Set(), ...settings,
  };
}

test("archive honours base program keeps its version and alternatives", () => {
  const { archive } = program;
  assert.equal(archive.id, "2024-25");
  assert.equal(archive.groups.find(group => group.id === "core").units, 9);
  assert.equal(archive.groups.some(group => group.id === "MATH 3X03"), true);
  const termA = e.schedule("MATH 3X03 | C01 | Mon 09:30-10:20 | open");
  const termB = e.schedule("MATH 3X03 | C01 | Fri 11:30-12:20 | full");
  assert.notEqual(termA.get("MATH 3X03")[0].meetings[0].weekday, termB.get("MATH 3X03")[0].meetings[0].weekday);
  assert.equal(archive.groups.find(group => group.id === "core").units, 9);
});

test("the published math and stats cohorts have independently versioned requirements", () => {
  const next = program.archives.get("2025-26");
  assert.equal(next.groups.find(group => group.id === "core").units, 12);
  assert.ok(next.groups.find(group => group.id === "core").codes.includes("MATH 2XB3"));
  assert.deepEqual(Array.from(next.groups.find(group => group.id === "complex").codes),
    ["MATH 3CF3", "MATH 3CV3", "MATH 3X03"]);
  assert.equal(program.archive.groups.some(group => group.id === "MATH 3X03"), true);
});

test("directory entries distinguish Nursing streams and Chemistry graduate degrees", () => {
  const routes = program.programs.filter(item => item.name.startsWith("Chemistry ("));
  assert.ok(routes.some(item => item.name === "Chemistry (PhD)"));
  assert.ok(routes.some(item => item.name === "Chemistry (MSc)"));
  const nursing = program.programs.filter(item => item.name.startsWith("Bachelor of Science in Nursing"));
  assert.equal(nursing.length, 3);
  assert.equal(new Set(nursing.map(item => item.id)).size, 3);
  assert.ok(nursing.every(item => item.source.startsWith("https://registrar.mcmaster.ca/")));
});

test("personal reports drive remaining units without reapplying completed courses", () => {
  const plan = e.reportGroups("Core List | Core | 6 | MATH 3MB3, MATH 3NA3, STATS 3A03");
  const completedInReport = new Set();
  const planned = new Set(["MATH 3MB3"]);
  assert.equal(e.allocate(plan, completedInReport, [], new Set(), archiveCredits).groups[0].remaining, 6);
  assert.equal(e.allocate(plan, completedInReport, planned, planned, archiveCredits).groups[0].remaining, 3);
});

test("official unit values handle 10-unit clinical practice, graduate codes, and zero-credit training", () => {
  const academicCredits = e.courseUnits("NURSING 4K10 | 10\nCHEM 701 | 3\nSGS 101 | 0");
  assert.equal(e.courseCode("chem701"), "CHEM 701");
  assert.equal(e.courseCode("SGS 101"), "SGS 101");
  assert.equal(academicCredits.get("NURSING 4K10"), 10);
  const completed = new Set(["NURSING 4K10", "SGS 101", "HS 1XX3"]);
  const planned = new Set(["CHEM 701"]);
  assert.deepEqual(e.summaryCredits(completed, planned, academicCredits, []), {
    confirmed: 10, projected: 13, unknown: ["HS 1XX3"], alerts: 0,
  });
  const g = e.reportGroups("Clinical Practice | Required | 10 | NURSING 4K10");
  assert.equal(e.allocate(g, completed, [], new Set(), academicCredits).groups[0].remaining, 0);
  assert.equal(e.allocate(g, completed, [], new Set(), new Map()).groups[0].remaining, 10);
});

test("the undergraduate code convention handles two-digit units without imputing graduate credits", () => {
  assert.equal(e.undergraduateUnits("NURSING 4K10"), 10);
  assert.equal(e.undergraduateUnits("ENGINEER 1P13"), 13);
  assert.equal(e.undergraduateUnits("STATS 2D03"), 3);
  assert.equal(e.undergraduateUnits("SCIENCE 3WT0"), 0);
  assert.equal(e.undergraduateUnits("CHEM 701"), null);
  assert.equal(e.courseCode("LINGUIST 4Y06 A/B"), "LINGUIST 4Y06");
  assert.throws(() => e.courseCode("LINGUIST 4Y06 A"), /课号/);
});

test("thesis, exam and co-op milestones use zero units unless a separate credit award is confirmed", () => {
  const activities = e.milestones([
    "Thesis defence | thesis | completed",
    "Comprehensive examination | exam | completed",
    "Co-op term | co-op | planned",
    "Official transfer award | transfer | approved | 3",
    "Research paper | thesis | completed | 0 | LINGUIST 4Y06",
  ].join("\n"));
  const credits = e.courseUnits("LINGUIST 4Y06 | 6");
  const completed = new Set(["LINGUIST 4Y06"]);
  assert.deepEqual(e.summaryCredits(completed, [], credits, activities), {
    confirmed: 9, projected: 9, unknown: [], alerts: 1,
  });
  assert.throws(() => e.milestones("Unofficial paper | thesis | completed | 9"), /学校已认定/);
  assert.throws(() => e.milestones("Thesis | thesis | approved | 6 | LINGUIST 4Y06"), /避免重复/);
});

test("total and level caps audit credits independently from course group allocation", () => {
  const groups = e.reportGroups([
    "Required elective | Elective | 3 | SUBJECTS:ENGLISH,HUMAN; LEVEL:2-5",
    "Level I cap | Elective | 3 | LEVEL:1 | cap",
    "Degree units | Required | 12 | ANY | audit",
  ].join("\n"));
  const credits = e.courseUnits("ENGLISH 1AA3 | 3\nHUMAN 1BB3 | 3\nENGLISH 3CC3 | 3");
  const completed = new Set(["ENGLISH 1AA3", "HUMAN 1BB3", "ENGLISH 3CC3"]);
  const allocation = e.allocate(groups, completed, [], new Set(), credits, completed, 3);
  assert.deepEqual(allocation.groups.map(group => group.remaining), [0, 3, 0]);
  assert.equal(allocation.assignments.size, 1);
});

test("faculty elective rules can exclude an otherwise eligible thesis", () => {
  const [group] = e.reportGroups("Level IV Linguistics | Elective | 3 | SUBJECTS:LINGUIST; LEVEL:4; EXCEPT: LINGUIST 4Y06");
  assert.equal(e.matches(group, "LINGUIST 4Y06"), false);
  assert.equal(e.matches(group, "LINGUIST 4F03"), true);
  assert.equal(e.matches(group, "LINGUIST 3D03"), false);
  assert.throws(() => e.reportGroups("Linguistics | Elective | 3 | ANY; EXCEPT:"), /要排除/);
});

test("report imports use the same group categories across all supported languages", () => {
  for (const label of ["必修", "Required", "Obligatoire"]) {
    assert.equal(e.reportGroups("Complex Analysis | " + label + " | 3 | MATH 3X03")[0].kind, "必修");
  }
  for (const label of ["限选", "Elective", "Option"]) {
    assert.equal(e.reportGroups("Upper-level | " + label + " | 3 | UPPER")[0].kind, "限选");
  }
});

function guestReader({ guest = true, host = "mytimetable.mcmaster.ca", parts = 1 } = {}) {
  const visible = { getClientRects: () => [{}] };
  const heading = {
    ...visible,
    innerText: "STATS 2B03",
    parentElement: {
      innerText: "STATS 2B03\n2027 Winter: Jan 4 - Apr 7\nRegular Academic\nTitle\nMon, Wed, Thu : 5:30 PM to 6:20 PM\nFri : 9:30 AM to 10:20 AM\n",
    },
    closest: () => ({
      querySelectorAll: () => Array.from({ length: parts }, () => ({
        ...visible, innerText: "LEC C02 - LAB L03\nLEC C02\nSeats: Available\nLAB L03\nSeats: Available\n",
      })),
    }),
  };
  const document = {
    querySelectorAll: selector => selector === "button"
      ? [{ ...visible, innerText: guest ? "SIGN IN" : "SIGN OUT" }] : [heading],
  };
  const location = { protocol: "https:", hostname: host, pathname: "/criteria.jsp" };
  return vm.runInNewContext(timetableReader + "\nreadDisplayedGuestSchedule();", { document, location });
}

test("guest timetable reader imports the visible bundled lecture and lab", () => {
  const snapshot = guestReader();
  assert.equal(snapshot.term, "Winter 2027");
  assert.equal(snapshot.rows[0], "STATS 2B03 | C02+L03 | Mon, Wed, Thu 17:30-18:20; Fri 09:30-10:20 | open | 2027-01-04..2027-04-07");
  assert.equal(e.schedule(snapshot.rows[0]).get("STATS 2B03")[0].meetings.length, 4);
});

test("guest timetable reader ignores signed-in pages, other hosts and ambiguous bundles", () => {
  assert.equal(guestReader({ guest: false }), null);
  assert.equal(guestReader({ host: "example.org" }), null);
  assert.equal(guestReader({ parts: 2 }).rows.length, 0);
});

test("fixed conditions, Core and upper-year courses avoid duplicate units", () => {
  const courses = new Set(["MATH 2R03", "MATH 3MB3", "STATS 3A03", "MATH 3NA3", "STATS 4A03"]);
  const result = e.allocate(program.archive.groups, courses, [], new Set(), archiveCredits);
  assert.equal(result.assignments.get("MATH 2R03"), "linear");
  assert.equal(result.groups.find(group => group.id === "core").remaining, 0);
  assert.equal(result.groups.find(group => group.id === "upper").remaining, 12);
  assert.equal(result.groups.find(group => group.id === "upper").communicationMet, true);
  assert.equal(result.assignments.size, 5);
});

test("a 6-unit upper-year project can satisfy the nested communication requirement", () => {
  const result = e.allocate(program.archive.groups, new Set(["MATH 4P06"]), [], new Set(), archiveCredits);
  const group = result.groups.find(item => item.id === "upper");
  assert.equal(group.remaining, 9);
  assert.equal(group.communicationMet, true);
});

test("clashes in one tutorial combo leave alternatives available", () => {
  const s = e.schedule([
    "STATS 3A03 | C01+T01 | Mon 09:30-10:20; Fri 11:30-12:20 | open",
    "MATH 3X03 | C01+T01 | Tue Thu 09:30-10:20; Fri 11:30-12:20 | open",
    "MATH 3X03 | C01+T02 | Tue Thu 09:30-10:20; Fri 12:20-13:10 | open",
  ].join("\n"));
  const result = e.assess("MATH 3X03", context({
    schedule: s, registered: e.registered("STATS 3A03 | C01+T01"),
  }));
  assert.deepEqual(result.options.map(option => option.clashes.length), [1, 0]);
  assert.ok(result.issues.some(issue => issue.tag === "部分班次冲突"));
});

test("non-overlapping sessions with the same weekly slot do not clash", () => {
  const s = e.schedule([
    "MATH 3X03 | C01 | Mon 09:30-10:20 | open | 2027-01-06..2027-02-28",
    "STATS 3D03 | C01 | Mon 09:30-10:20 | open | 2027-03-01..2027-04-09",
  ].join("\n"));
  assert.equal(e.overlaps(s.get("MATH 3X03")[0], s.get("STATS 3D03")[0]), false);
});

test("TBA, asynchronous, no listing and explicitly unavailable stay distinct", () => {
  const s = e.schedule("STATS 5GT3 | C01 | TBA\nMATH 3B03 | C01 | ASYNC\nMATH 3T03 | NOT-OFFERED");
  const cx = context({ schedule: s });
  assert.ok(e.assess("STATS 5GT3", cx).issues.some(item => item.tag === "时间待确认"));
  assert.deepEqual(s.get("MATH 3B03")[0].meetings, []);
  assert.ok(e.assess("MATH 3T03", cx).issues.some(item => item.tag === "本学期未开"));
  assert.ok(e.assess("MATH 3X03", cx).issues.some(item => item.tag === "未导入班次"));
});

test("prior, concurrent and corequisite use different conditions", () => {
  const rules = e.courseRules([
    "STATS 4A03 | STATS 3A03; STATS 3D03",
    "STATS 4P03 | | STATS 3A03 / STATS 3D03",
    "TEST 3AA3 | | | STATS 3D03",
  ].join("\n"));
  const candidate = context({
    rules, completed: new Set(["STATS 3A03"]),
    earlier: new Set(["STATS 3D03"]),
  });
  assert.equal(e.requisites("STATS 4A03", candidate)[0].tag, "待完成先修");
  candidate.earlier.clear();
  candidate.planned.set("STATS 3D03", "C01");
  assert.equal(e.requisites("STATS 4A03", candidate)[0].tag, "缺先修");
  assert.equal(e.requisites("STATS 4P03", candidate).length, 0);
  assert.equal(e.requisites("TEST 3AA3", candidate)[0].tag, "需同步注册");
  candidate.completed.clear();
  assert.equal(e.requisites("STATS 4P03", candidate)[0].tag, "条件性可排");
  candidate.registered.set("STATS 3D03", "C01");
  assert.equal(e.requisites("TEST 3AA3", candidate).length, 0);
  assert.equal(e.requisites("STATS 4P03", candidate).length, 0);
});

test("one imported antirequisite is detected in both directions", () => {
  const rules = e.courseRules("TEST 3AB3 | | | | TEST 3AC3");
  const result = e.requisites("TEST 3AC3", context({ rules, completed: new Set(["TEST 3AB3"]) }));
  assert.ok(result.some(issue => issue.tag === "学分冲突" && issue.severity === "hard"));
});

test("permission-required topics remain flagged with no imported rule", () => {
  const cx = context({ permissions: program.departmentPermissions });
  for (const code of ["MATH 5GT3", "STATS 5GT3"]) {
    assert.ok(e.requisites(code, cx).some(item => item.tag === "需系里批准"));
  }
});

test("malformed times, duplicate sections and impossible dates are rejected", () => {
  assert.throws(() => e.schedule("MATH 3X03 | C01 | Mon 24:30-25:20"), /第 1 行/);
  assert.throws(() => e.schedule("MATH 3X03 | C01 | Mon 11:30-10:20"), /结束时间/);
  assert.throws(() => e.schedule("MATH 3X03 | C01 | ASYNC\nMATH 3X03 | C01 | TBA"), /重复/);
  assert.throws(() => e.schedule("MATH 3X03 | C01 | ASYNC | open | 2027-02-31..2027-04-09"), /日期/);
});
