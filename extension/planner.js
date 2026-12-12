"use strict";

const $ = id => document.getElementById(id);
const dbKey = "mcmaster-course-planner-v2";
const e = plannerEngine;
const program = mathStatsProgram;
const state = plannerState;
const pathways = graduationPathways;
const winter = "Winter 2027";
const startTerm = state.standardTerm();

function emptyPersonal() {
  return restorePersonal();
}

function restorePersonal(record) {
  const restored = state.restorePersonal(record, startTerm, program.archives);
  restored.fullRules = record?.fullRules === true;
  restored.origin = plannerWorkflow.officialLink(record?.origin);
  restored.notes = Array.isArray(record?.notes) ? record.notes.filter(n => typeof n === "string") : [];
  return restored;
}

const demo = {
  mode: "demo",
  version: "",
  groups: "",
  completed: "MATH 1C03, MATH 2C03, MATH 2X03, MATH 2XX3, MATH 2R03, MATH 3IA3, STATS 2D03, COMPSCI 1MD3, STATS 2DA3",
  credits: "ECON 2P03 | 3",
  milestones: "Senior research project | thesis | planned | 0 | STATS 4T06",
  current: winter,
  terms: {
    [winter]: {
      registered: "STATS 3A03 | C01+T01",
      earlier: "",
      captured: "演示数据",
      sections: [
        "STATS 3A03 | C01+T01 | Mon Wed 09:30-10:20; Fri 11:30-12:20 | open",
        "MATH 3X03 | C01 | Mon Wed 09:30-10:20 | open",
        "MATH 3X03 | C02 | Tue Thu 10:30-11:20 | open",
        "STATS 3D03 | C01 | Mon Wed 13:30-14:20 | open",
        "MATH 3MB3 | C01 | Tue Thu 14:30-15:20 | open",
        "MATH 3NA3 | C01 | Mon Wed 09:30-10:20 | open",
        "STATS 4A03 | C01 | Tue Fri 15:30-16:20 | open",
        "STATS 4P03 | C01 | Fri 13:30-14:20 | open",
        "STATS 5GT3 | C01 | TBA | unknown",
        "MATH 3T03 | NOT-OFFERED",
        "ECON 2P03 | C01 | ASYNC | open",
      ].join("\n"),
      rules: [
        "MATH 3X03 | MATH 2XX3",
        "STATS 3D03 | STATS 2D03",
        "MATH 3MB3 |",
        "MATH 3NA3 | MATH 2R03 / MATH 2LA3",
        "STATS 4A03 | STATS 3A03; STATS 3D03",
        "STATS 4P03 | | STATS 3A03 / STATS 3D03",
        "ECON 2P03 |",
      ].join("\n"),
      planned: {},
    },
  },
};

let personal = emptyPersonal();
const wf = plannerWorkflow;
const blank = { id: "", name: "", type: "" };
let activeProgram = blank;
let directory = [], lookupToken = 0, directoryToken = 0, fileToken = 0;
let directoryYear = "", profileDirty = false;
const syncInfo={dates:null,request:0};
const defaultLanguage="en";
const guideKey = "mcmaster-planner-guide-v1";
const profiles = new Map();
let customPrograms = [];
let mode = "report";
let language = defaultLanguage;
let savedLookupYear = "";
let page = "program";
let storageAvailable = true;
const termDrafts = new Map();
const termFormFields = { name: "edit-term", registered: "registered", earlier: "earlier",
  sections: "section-data", rules: "requisite-data" };
let termFormKey = "";
let termFormRevision = 0;
let importRevision = 0;
let guestSections = null;
let guestPreviewToken = 0, courseLinkToken = 0;
try {
  let saved;
  for (const key of [dbKey, "mcmaster-math-planner-v1"]) {
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { continue; }
    if (saved && typeof saved === "object" && !Array.isArray(saved)) break;
    saved = null;
  }
  customPrograms = Array.isArray(saved?.customPrograms) ? saved.customPrograms.filter(item =>
    typeof item?.id === "string" && item.id.startsWith("custom:") && typeof item.name === "string")
    .map(({ id, name }) => ({ id, name, type: "custom" })) : [];
  if (/^20\d\d$/.test(saved?.lookupYear)) savedLookupYear = String(saved.lookupYear);
  const savedSelection = saved?.selection;
  if (savedSelection && typeof savedSelection.id === "string" && typeof savedSelection.name === "string" &&
      ["undergraduate","graduate"].includes(savedSelection.type)) {
    directory.push({id:savedSelection.id,name:savedSelection.name,type:savedSelection.type,
      source:wf.officialLink(savedSelection.source)});
  }
  if (saved?.mode !== "demo") {
    activeProgram = [...program.programs, ...customPrograms, ...directory].find(item => item.id === saved?.activeProgram) || blank;
  }
  for (const [id, record] of Object.entries(saved?.profiles || {})) {
    if (record?.terms) {
      profiles.set(id, restorePersonal(record));
    }
  }
  if (saved?.personal?.terms && !profiles.has(program.baseProgram.id)) {
    profiles.set(program.baseProgram.id, restorePersonal(saved.personal));
  }
  personal = profiles.get(activeProgram.id) || emptyPersonal();
  mode = personal.mode;
  // Language applies only to this open planner, even when loading a legacy profile.
} catch {
  storageAvailable = false;
}

function profile() {
  return mode === "demo" ? demo : personal;
}

function save() {
  try {
    if (activeProgram.id) profiles.set(activeProgram.id, personal);
    localStorage.setItem(dbKey, JSON.stringify({
      mode, lookupYear: $("entry-year").value, activeProgram: activeProgram.id, selection: activeProgram, customPrograms, profiles: Object.fromEntries(profiles),
    }));
    storageAvailable = true;
    return true;
  } catch {
    storageAvailable = false;
    return false;
  }
}

function html(tag, className, label) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (label !== undefined) element.textContent = label;
  return element;
}

function academicState({ planned, degreeOptions } = {}) {
  const p = profile();
  const term = p.terms[p.current];
  const fromReport = p.mode === "report" && !p.fullRules;
  const archive = p.mode === "demo" ? program.archive : program.archives.get(p.mode);
  const groups = p.mode === "report" ? e.reportGroups(p.groups) : archive.groups;
  const credits = archive ? program.archiveUnits(archive) : new Map();
  for (const [code, units] of e.courseUnits(p.credits)) credits.set(code, units);
  const activities = e.milestones(p.milestones);
  const options = new Set(degreeOptions || term.degreeOptions || []);
  const context = e.termContext(p, {
    planned, permissions: program.departmentPermissions, creditConflicts: pathways.conflictsFor,
  });
  const candidateCodes = new Set([...context.completed, ...context.earlier, ...context.registered.keys(),
    ...context.planned.keys(), ...context.schedule.keys(), ...options, ...pathways.entries.keys(),
    ...(archive?.notes || []).map(note => note.course).filter(Boolean),
    ...activities.map(item => item.linkedCourse), ...groups.flatMap(group => [...group.codes, ...(group.communication || [])])]);
  for (const code of candidateCodes) {
    const inferred = e.undergraduateUnits(code);
    if (inferred !== null && !credits.has(code)) credits.set(code, inferred);
  }
  const baseline = fromReport ? new Set() : context.completed;
  const alreadyInProgress = [...context.registered].filter(([code, section]) =>
    !e.firstHalf(code, section, context.schedule)).map(([code]) => code).concat([...context.earlier]);
  const viablePlans = context.viablePlans;
  const plannedForCredit = [...viablePlans].filter(([code, section]) =>
    !e.firstHalf(code, section, context.schedule)).map(([code]) => code);
  const prospective = new Set([...alreadyInProgress, ...plannedForCredit]);
  const standalone = activities.reduce((sum, item) => sum + (item.status === "approved" ? item.units : 0), 0);
  const confirmed = e.allocate(groups, baseline, [], new Set(), credits, context.completed, standalone);
  const reportBaseline = new Set([...context.completed, ...alreadyInProgress.filter(code => !context.inherited.has(code))]);
  function projection(courses) {
    // The entered remaining requirements already reflect the courses on the report.
    const groupAdditions = fromReport ? new Set([...courses].filter(code => !reportBaseline.has(code))) : courses;
    return {
      projectedCodes: courses,
      projected: e.allocate(groups, baseline, groupAdditions, groupAdditions, credits,
        fromReport ? reportBaseline : context.completed, standalone),
      creditProgress: e.summaryCredits(context.completed, courses, credits, activities),
    };
  }
  const occupied = new Set([...context.completed, ...context.earlier, ...context.registered.keys(), ...viablePlans.keys()]);
  const explored = pathways.eligibleScenario(options, occupied, context.rules);
  const scenarioCourses = new Set([...prospective, ...explored]);
  return { archive, context, confirmed, term, credits, activities, viablePlans, options, occupied,
    ...projection(prospective), scenario: options.size ? { ...projection(scenarioCourses), explored } : null };
}

function renderProgress(view) {
  const {confirmed, projected} = view;
  const root = $("progress");
  root.replaceChildren();
  if (!projected.groups.length) {
    root.append(html("p", "empty", t("导入你的毕业要求后，这里会显示各组还差多少 units。")));
    return;
  }
  if (projected.searchLimited || confirmed.searchLimited) root.append(html("p","plan-alert",t("要求组有大量重叠，分配结果需人工复核。")));
  const details = degreeProgress.rows(confirmed, projected, view.credits, {
    completed:view.context.completed, projectedCodes:view.projectedCodes, fromReport:profile().mode==="report" && !profile().fullRules,
  });
  for (const [i, group] of projected.groups.entries()) {
    const before = confirmed.groups[i];
    const row = details[i];
    const card = html("article", "progress-card" + (row.done ? " done" : ""));
    card.append(html("h3", "", (row.done ? "✓ " : "") + calendarText(group.title)));
    if (group.mode === "cap") {
      card.append(html("p", "progress-value", t("已录入 {0} · 计划 {1} · 上限 {2}", before.earned, group.earned, group.units)));
      if (group.remaining) card.append(html("p", "progress-note cap", t("预计超出 {0} units", group.remaining)));
      root.append(card);
      continue;
    }
    const bar = html("progress");
    bar.max = group.units || 1;
    bar.value = group.units ? row.earned : Number(row.done);
    bar.setAttribute("aria-label", calendarText(group.title));
    card.append(bar, html("p", "progress-value", t("已修 {0} / {1} 学分 · 预计 {2}",row.earned,group.units,row.projected)));
    card.append(html("p", "progress-note", row.done ? t("已满足") : row.projectedDone ? t("预计满足") :
      row.remaining ? t("预计还差 {0} units",row.remaining) : t("需核实")));
    if (group.codes.length) {
      const options = html("details");
      const title = row.choiceCount === null ? t("候选课程") :
        t("{0} 门中选 {1} 门",group.codes.length,row.choiceCount);
      options.open = group.codes.length <= 6;
      options.append(html("summary","progress-note",title),html("p","course-detail",group.codes.map(c =>
        (row.earnedCourses.includes(c) ? "✓ " : row.projectedCourses.includes(c) ? "◷ " : "") + c).join(" · ")));
      card.append(options);
    }
    if (row.unknown.length) card.append(html("p","progress-note", t("待核对学分：{0}",row.unknown.join(", "))));
    if (group.communicationMet !== null) {
      const message = before.communicationMet ? "科学沟通要求已满足"
        : group.communicationMet ? "预计也满足科学沟通要求" : "其中还须有一门科学沟通课程";
      card.append(html("p", "progress-note", t(message)));
    }
    root.append(card);
  }
}

function renderMilestones(view) {
  const root = $("milestone-list");
  const { activities, creditProgress } = view;
  root.replaceChildren();
  $("credit-summary").textContent = t("已录入确认学分 {0} · 计入计划后 {1} · 待完成事项 {2}",
    creditProgress.confirmed, creditProgress.projected, creditProgress.alerts);
  if (creditProgress.unknown.length) {
    root.append(html("p", "course-detail", t("待核对学分：{0}", creditProgress.unknown.join(t("，")))));
  }
  if (!activities.length) {
    root.append(html("p", "empty", t("可在资料里添加论文答辩、实习、考试等事项。")));
    return;
  }
  for (const activity of activities) {
    const card = html("article", "course");
    const head = html("div", "course-head");
    head.append(html("h3", "course-code", activity.title), badge(activity.type, ""));
    const state = activity.status === "approved" || activity.status === "completed" ? "good" : "unknown";
    head.append(badge(activity.status, state));
    card.append(head);
    const description = activity.linkedCourse
      ? t("关联课程 {0}，学分按该课程记录计算。", activity.linkedCourse)
      : activity.units ? t("单独认定 {0} units，计入总量。", activity.units) : t("毕业条件 · 0 units");
    card.append(html("p", "course-detail", description));
    root.append(card);
  }
}

function renderScenario(view) {
  const root = $("degree-scenario-content");
  root.replaceChildren();
  $("degree-scenario").hidden = !view.scenario;
  if (!view.scenario) return;
  const scenario = view.scenario;
  root.append(html("p", "course-detail", t("若完成下列课程并获学校认可，预计已录入学分总量为 {0} units。", scenario.creditProgress.projected)));
  for (const code of view.options) {
    const row = html("div", "scenario-row");
    const group = scenario.projected.groups.find(item => item.id === scenario.projected.assignments.get(code));
    row.append(html("span", "", scenario.explored.has(code) ?
      (group ? t("{0} · 归入 {1}", code, calendarText(group.title)) : code) : t("{0} · 有已知的学分冲突", code)));
    const remove = html("button", "secondary", t("移除"));
    remove.type = "button";
    remove.setAttribute("aria-label", t("从毕业方案移除 {0}", code));
    remove.addEventListener("click", () => {
      view.term.degreeOptions = view.term.degreeOptions.filter(item => item !== code);
      if (mode !== "demo") save();
      render();
      $("settings-button").focus();
    });
    row.append(remove);
    root.append(row);
  }
  const baseline = new Map(view.projected.groups.map(group => [group.id, group]));
  const changed = scenario.projected.groups.filter(group => group.mode !== "audit" &&
    (baseline.get(group.id).remaining !== group.remaining || baseline.get(group.id).communicationMet !== group.communicationMet));
  for (const group of changed) {
    if (group.mode === "cap") {
      root.append(html("p", "course-detail", t("{0} · 计入 {1} → {2} units，上限 {3}",
        calendarText(group.title), baseline.get(group.id).earned, group.earned, group.units)));
      continue;
    }
    root.append(html("p", "course-detail", t("{0} · 剩余 {1} → {2} units", calendarText(group.title), baseline.get(group.id).remaining, group.remaining)));
    if (group.communicationMet && !baseline.get(group.id).communicationMet) {
      root.append(html("p", "course-detail", t("预计也满足科学沟通要求")));
    }
  }
}

function ranking(code, view) {
  const { context, projected } = view;
  const assessment = e.assess(code, context);
  const countToward = projected.assignments.get(code);
  const relevant = projected.groups.filter(group => e.matches(group, code) &&
    (!group.mode || group.mode === "allocate") &&
    (group.id === countToward || group.remaining > 0 || (!group.communicationMet && group.communication?.includes(code))));
  relevant.sort(wf.byRequirement);
  const group = relevant[0];
  const kind = { "必修": "required", "Core": "core", "限选": "elective" }[group?.kind] || "";
  const alreadySelected = context.registered.has(code) || context.planned.has(code);
  const selectedOrCandidate = alreadySelected || ["eligible","conditional"].includes(assessment.status);
  const rank = { required: 0, core: 1, elective: 2, "": 3 }[kind];
  const countOpen = assessment.options.filter(option => !option.clashes.length && !option.uncertain && option.seat === "open").length;
  return { code, assessment, kind, relevant, alreadySelected, selectedOrCandidate, rank, countOpen, countToward };
}

function badge(text, variant) {
  return html("span", "badge " + variant, t(text));
}

function impactSummary(root, impact) {
  if (impact.assignedGroup) root.append(html("p", "", t("计入 {0}。", t(impact.assignedGroup.title))));
  if (impact.communication.some(item => item.assigned && item.isMet)) {
    root.append(html("p", "", t("同一门课也满足该组的科学沟通要求。学分只计算一次。")));
  } else if (impact.communication.length) {
    root.append(html("p", "", t("此课程符合科学沟通清单，分配到对应高年级组时才满足该项。")));
  }
  const changes = impact.groupChanges.filter(item => item.group.mode !== "audit" && item.remainingBefore !== item.remainingAfter);
  if (changes.length) {
    const list = html("ul", "impact-changes");
    for (const { group, remainingBefore, remainingAfter, earnedBefore, earnedAfter } of changes) {
      list.append(html("li", "", group.mode === "cap" ?
        t("{0} · 计入 {1} → {2} units，上限 {3}", calendarText(group.title), earnedBefore, earnedAfter, group.units) :
        t("{0} · 剩余 {1} → {2} units", calendarText(group.title), remainingBefore, remainingAfter)));
    }
    root.append(list);
  }
  if (impact.displacedCourses.length) {
    root.append(html("p", "impact-warning", t("加入后，以下课程会从预计学分中移出：{0}。", impact.displacedCourses.join(", "))));
  }
}

function sourceLink(label, url) {
  const link = html("a", "", t(label));
  link.href = url;
  link.target = "_blank";
  link.rel = "noreferrer";
  return link;
}

function showCreditDialog(code, section, proposal = null) {
  const before = academicState();
  const { term, context } = before;
  const dialog = $("credit-dialog");
  const root = $("credit-dialog-content");
  const actions = $("credit-dialog-actions");
  const path = pathways.entries.get(code);
  const plan = proposal?.planned || (section ? new Map(context.planned).set(code, section) : context.planned);
  const scheduled = section ? academicState({ planned: plan }) : before;
  const impact = courseImpact.compare(code, before, scheduled);
  const disrupted = proposal && [...scheduled.context.invalidByTerm].some(([name,codes]) =>
    codes.some(peer=>!(before.context.invalidByTerm.get(name)||[]).includes(peer)));
  const safe = !proposal || (!disrupted && [...plan.keys()].every(peer=>scheduled.viablePlans.has(peer)));
  const occupied = new Set([...before.occupied, ...before.options]);
  const incompatible = pathways.incompatibleWith(code, occupied, context.rules);
  const canExplore = !context.completed.has(code) && !scheduled.projectedCodes.has(code) &&
    impact.units > 0 && !incompatible.length;

  $("credit-dialog-title").textContent = t("{0} 的计分方式", code);
  root.replaceChildren();
  actions.replaceChildren();
  root.append(html("p", "impact-units", impact.units === null ? t("学分待核对") : t("课程学分：{0} units", impact.units)));
  if (proposal) {
    $("credit-dialog-title").textContent=t("核对换班建议");
    if (!safe) root.append(html("p","impact-warning",t("找不到不影响其他课程的换班方案。")));
    for (const move of proposal.moves) {
      const options = context.schedule.get(move.code) || [];
      const next = options.find(item=>item.id===move.to);
      root.append(html("p","replan-change",move.code+" · "+move.from+" → "+move.to+" · "+(next?.hours||"")));
    }
    const chosen=context.schedule.get(code)?.find(item=>item.id===section);
    root.append(html("p","replan-change",code+" · "+section+" · "+(chosen?.hours||"")),
      html("p","course-detail",t("只调整本地计划，已注册的班次保持不变。")));
  } else if (section) root.append(html("p", "course-detail", t("当前班次 {0}。", section)));
  if (impact.eligibleGroups.length) {
    root.append(html("p", "", t("按所选专业与校历，可以用于：{0}。",
      impact.eligibleGroups.map(group => calendarText(group.title)).join(t("，")))));
  }
  if (section || impact.countStatus !== "unplanned") {
    root.append(html("p", "impact-units", t("本学期计划预计总学分：{0} → {1} units。", before.creditProgress.projected, impact.projectedTotal)));
    impactSummary(root, impact);
  }
  if (impact.countStatus === "already-completed") root.append(html("p", "", t("已完成的课程保留原有学分。")));
  if (impact.countStatus === "part-a") root.append(html("p", "impact-warning", t("A 部分 · 整门课的学分在 B 部分后计算")));
  if (section && impact.countStatus === "blocked") {
    const assessment = e.assess(code, scheduled.context);
    const reasons = assessment.issues.filter(issue => issue.severity === "hard").map(issue => issue.detail);
    root.append(html("p", "impact-warning", reasons.join(" ") || t("此班次暂未计入预计进度。")));
  }
  if (path) {
    root.append(html("h3", "", t(path.title)), html("p", "", t(path.eligibility)));
    if (path.kind === "research") {
      root.append(html("p", "", t("这是可选的研究路径。校历规定若已有以下课程的学分或注册，不能再选：{0}。",
        path.conflicts.join(", "))));
    } else {
      root.append(html("p", "", t("同课号不同主题的重复学分请以学校记录核对。")));
      if (code === "MATH 4WW3" && before.archive) root.append(html("p", "", t("本专业校历把 MATH 4WW3 计作高年级数学课，科学沟通清单另列 MATH 4W03。")));
    }
    const sources = html("div", "impact-links");
    sources.append(sourceLink("系里的研究与阅读课程 ↗", pathways.department),
      sourceLink("系里批核流程 ↗", pathways.approval));
    if (path.courseSource) sources.append(sourceLink("校历课程说明 ↗", path.courseSource));
    if (before.archive) sources.append(sourceLink("适用的毕业校历 ↗", before.archive.source));
    root.append(sources);
  }
  for (const note of before.archive?.notes || []) {
    if (note.course === code) root.append(sourceLink(note.text, note.source));
  }
  if (incompatible.length) root.append(html("p", "impact-warning", t("你的记录或方案已有冲突课程：{0}。", incompatible.join(", "))));
  for (const item of impact.linkedActivities) {
    root.append(html("p", "", t("关联毕业事项：{0}（{1}）。学分按课程记录计算。", item.title, t(item.status))));
  }

  const options = new Set([...before.options, code]);
  const addAction = (label, className, commit) => {
    const button = html("button", className, t(label));
    button.type = "button";
    button.addEventListener("click", () => {
      if (commit() === false) return;
      if (mode !== "demo") save();
      dialog.close();
      render("credit", code);
    });
    actions.append(button);
  };
  if (section && proposal && safe) {
    addAction("应用换班并保存计划","primary",()=>{
      const current = academicState();
      const check = plannerReplan.suggest(e,current.context,code);
      if (current.term !== term || !check || JSON.stringify([...check.planned]) !== JSON.stringify([...plan])) {
        root.prepend(html("p","impact-warning",t("排课信息已改变，请重新查找换班方案。")));
        return false;
      }
      term.planned=Object.fromEntries(check.planned);
    });
  } else if (section && !proposal && e.assess(code,context).options.some(row=>row.id===section && row.selectable)) {
    addAction("确认保存班次计划", "primary", () => { term.planned[code] = section; });
  }
  if (canExplore && !proposal) {
    const hypothetical = academicState({ planned: plan, degreeOptions: options });
    const baseline = before.scenario ? { ...before, ...before.scenario } : before;
    const possible = courseImpact.compare(code, baseline, { ...hypothetical, ...hypothetical.scenario });
    const scenario = html("div", "impact-scenario");
    scenario.append(html("h3", "", t("若满足条件并完成整门课")),
      html("p", "impact-units", t("此毕业方案的预计总学分：{0} units。", possible.projectedTotal)));
    impactSummary(scenario, possible);
    root.append(scenario);
    if (!before.options.has(code)) {
      addAction("加入待核对的毕业方案", section ? "secondary" : "primary", () => { term.degreeOptions = [...options]; });
    }
  }

  const alternatives = new Set(impact.eligibleGroups.flatMap(group => group.codes.length <= 6 ? group.codes : []));
  if (impact.eligibleGroups.some(group => group.communication?.includes(code))) {
    for (const candidate of pathways.entries.keys()) {
      if (impact.eligibleGroups.some(group => group.communication?.includes(candidate))) alternatives.add(candidate);
    }
  }
  alternatives.delete(code);
  if (alternatives.size) {
    const choices = html("div", "impact-links");
    root.append(html("h3", "", t("比较可计入同一要求的其他课程")), choices);
    for (const alternate of alternatives) {
      const button = html("button", "secondary", alternate);
      button.type = "button";
      button.addEventListener("click", () => showCreditDialog(alternate));
      choices.append(button);
    }
  }
  showCourseSource(root,code,profile().current);
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector(".credit-close button").focus();
}

function paintCourse(item, view) {
  const { code, assessment, kind, relevant } = item;
  const { registered, planned } = view.context;
  const course = html("article", "course " + kind);
  const head = html("div", "course-head");
  head.append(html("h3", "course-code", code));
  const title = pathways.entries.get(code)?.title;
  if (title || program.knownTitles[code]) head.append(html("span", "course-title", title ? t(title) : program.knownTitles[code]));
  const badges = html("div", "badges");
  course.dataset.code = code;
  course.dataset.status = assessment.status;
  const tag = { eligible:["可选","good"], conditional:["有条件可选","unknown"], blocked:["不可选","hard"],
    unknown:["需核实","unknown"], completed:["已修完","good"] }[assessment.status];
  if (tag) badges.append(badge(...tag));
  if (relevant.length) badges.append(badge(relevant[0].kind, kind));
  if (registered.has(code)) badges.append(badge("Mosaic 已注册", "good"));
  if (planned.has(code)) badges.append(view.viablePlans.has(code) ? badge("计划中", "good") : badge("未计入预计进度", "unknown"));
  if (view.options.has(code)) badges.append(badge("毕业方案候选", "unknown"));
  if ((registered.has(code) || planned.has(code)) && e.firstHalf(code, registered.get(code) || planned.get(code), view.context.schedule)) {
    badges.append(badge("A 部分 · 整门课的学分在 B 部分后计算", "unknown"));
  }
  if (!item.alreadySelected && item.selectedOrCandidate && item.countOpen &&
      !assessment.issues.some(issue => issue.tag === "条件待核验" || issue.tag === "条件性可排" || issue.tag === "需同步注册")) {
    badges.append(badge("有不冲突班次", "good"));
  }
  for (const issue of assessment.issues) badges.append(badge(issue.tag, issue.severity));
  const detail = html("p", "course-detail");
  const reasons = assessment.issues.map(issue => t(issue.detail));
  if (!view.credits.has(code)) {
    badges.append(badge("学分待核对", "unknown"));
    reasons.push(t("填入校方认定的学分后才能用于预计学分。"));
  }
  if (relevant.length) reasons.unshift(t("对应 {0}。", relevant.map(group => calendarText(group.title)).join(t("，"))));
  if (!relevant.length) reasons.unshift(t("其他课程，学分用途按学校记录核对。"));
  if (registered.has(code) || planned.has(code)) {
    const selection = registered.get(code) || planned.get(code);
    if (selection) reasons.unshift(t("当前班次 {0}。", selection));
  }
  detail.textContent = reasons.join(" ");
  course.append(head, badges, detail);
  const clashes = assessment.options.filter(row=>row.clashes.length);
  if (clashes.length) {
    const disclosure = html("details","schedule-clashes");
    disclosure.append(html("summary","",t("查看冲突班次（{0}）",clashes.length)));
    for (const row of clashes) {
      const info=html("p");
      info.append(html("strong","",row.id+" · "+row.hours),html("span","",row.clashes.join(", ")));
      disclosure.append(info);
    }
    course.append(disclosure);
  }
  const control = html("div", "course-control");
  const creditButton = html("button", "secondary", t("计分方式"));
  creditButton.type = "button";
  creditButton.dataset.focus = "credit-" + code;
  creditButton.setAttribute("aria-label", t("查看 {0} 的计分方式", code));
  creditButton.addEventListener("click", () => showCreditDialog(code));
  control.append(creditButton);
  if (registered.has(code)) {
    course.append(control);
    return course;
  }
  const viable = assessment.options.filter(option => option.selectable).sort((a, b) => Number(a.uncertain) - Number(b.uncertain) ||
    Number(b.seat === "open") - Number(a.seat === "open"));
  if (clashes.length && !viable.some(row=>row.seat==="open" && !row.uncertain) && planned.size && !view.context.completed.has(code)) {
    const resolve = html("button","secondary",t("查找换班方案"));
    resolve.type="button";
    resolve.dataset.replan=code;
    resolve.addEventListener("click",()=>{
      const proposal=plannerReplan.suggest(e,academicState().context,code);
      if (proposal) showCreditDialog(code,proposal.section,proposal);
      else {
        resolve.disabled=true;
        const note=html("p","course-detail",t("未找到已知可行的替代班次。请导入其他组合或调整计划。"));
        note.setAttribute("role","status");
        course.append(note);
      }
    });
    control.append(resolve);
  }
  if (viable.length && !view.context.completed.has(code)) {
    const sections = html("select", "");
    sections.setAttribute("aria-label", code + " " + t("班次"));
    for (const option of viable) {
      const time = option.hours.toUpperCase() === "ASYNC" ? t("异步") :
        option.hours.toUpperCase() === "TBA" ? t("时间待定") : option.hours;
      const row = html("option", "", option.id + " · " + time);
      row.value = option.id;
      sections.append(row);
    }
    if (viable.some(option => option.id === planned.get(code))) sections.value = planned.get(code);
    const pick = html("button", "primary", t(planned.has(code) ? "换班" : "试加"));
    pick.type = "button";
    pick.setAttribute("aria-label", pick.textContent + " " + code);
    pick.addEventListener("click", () => showCreditDialog(code, sections.value));
    control.append(sections, pick);
  }
  if (planned.has(code)) {
    const remove = html("button", "secondary", t("移除"));
    remove.type = "button";
    remove.dataset.focus = "remove-" + code;
    remove.setAttribute("aria-label", t("移除") + " " + code);
    remove.addEventListener("click", () => {
      const p = profile();
      delete p.terms[p.current].planned[code];
      if (p.mode !== "demo") save();
      render(null, code);
      $("search").focus();
    });
    control.append(remove);
  }
  if (control.children.length) course.append(control);
  return course;
}

function render(focusAction, focusCourse) {
  const p = profile();
  const view = academicState();
  const { context, confirmed, projected, term } = view;
  const archiveYear = mode === "demo" ? "" : state.cohortYear(p.mode);
  const year = (archiveYear || p.cohort || "").replace("-", "–");
  $("degree-panel").hidden = !activeProgram.id;
  const applied = state.cohortYear(p.mode) || p.cohort || "";
  if (applied.slice(0,4) === $("entry-year").value) $("year-warning").hidden = true;
  $("context").hidden = !activeProgram.id && storageAvailable;
  document.querySelector('[data-page="courses"]').disabled = !activeProgram.id;
  $("context").className = "context" + (mode === "demo" ? " demo" : "");
  $("context").textContent = (mode === "demo" ? t("体验模式 · 班次与个人进度为模拟数据") : activeProgram.name) +
    (storageAvailable ? "" : "  |  " + t("当前浏览器无法保存，下次打开需重新导入"));
  const degreeScope = $("degree-scope");
  degreeScope.textContent = t("适用毕业规则：{0} · {1}", activeProgram.name,
    mode === "demo" ? t("演示校历") : year || t("校历年份待确认"));
  if (view.archive && p.mode !== "demo") {
    const source = html("a", "", " " + t("校历 ↗"));
    source.href = view.archive.source;
    source.target = "_blank";
    source.rel = "noreferrer";
    degreeScope.append(source);
  } else if (p.mode === "report" && p.version) {
    degreeScope.append(document.createTextNode(" · " + p.version));
  }
  if (p.mode === "report" && p.origin) degreeScope.append(sourceLink(t("校历 ↗"), p.origin));
  const notes = $("archive-notes");
  notes.replaceChildren();
  if (p.mode === "report") for(const text of p.notes) notes.append(html("li","",calendarText(text)));
  for (const note of p.mode === "demo" ? [] : view.archive?.notes || []) {
    const item = html("li", "");
    const link = html("a", "", calendarText(note.text));
    link.href = note.source;
    link.target = "_blank";
    link.rel = "noreferrer";
    item.append(link);
    notes.append(item);
  }
  notes.hidden = !notes.children.length;
  const termYear = state.academicYear(p.current);
  const captured = term.sections ? (/^\d{4}-\d\d-\d\dT/.test(term.captured)
    ? new Date(term.captured).toLocaleString(language) : t(term.captured)) : "";
  $("term-scope").textContent = t("学期数据：{0} · {1} · {2}", p.current,
    termYear ? t("{0} 课程校历", termYear.replace("-", "–")) : t("课程校历年份待核对"),
    mode === "demo" ? t("演示数据") : captured ? t("班次快照录入于 {0}", captured) : t("班次快照尚未导入"));
  renderProgress(view);
  renderMilestones(view);
  renderScenario(view);

  const invalid = [...context.invalidByTerm].map(([name,codes]) => name + " · " + codes.join(", "));
  $("blocked-plans").hidden = !invalid.length;
  $("blocked-plans").textContent = invalid.length ? t("下列计划已失效，未计预计学分。请补足条件或移除：{0}", invalid.join(" / ")) : "";
  updateTerms();

  const filter = $("search").value.trim().toUpperCase();
  const localGroups = projected.groups.filter(group => (!group.mode || group.mode === "allocate") &&
    (filter || group.remaining > 0 || group.communicationMet === false));
  const knownCourses = activeProgram.id === program.baseProgram.id ? [...pathways.entries.keys()] : [];
  const codes = new Set([...context.schedule.keys(), ...context.registered.keys(), ...context.planned.keys(), ...view.options,
    ...knownCourses, ...view.activities.map(item => item.linkedCourse).filter(Boolean),
    ...localGroups.flatMap(group => filter ? [...group.codes, ...(group.communication || [])] : group.codes)]);
  if (filter) {
    for (const note of view.archive?.notes || []) if (note.course) codes.add(note.course);
  }
  if ($("eligibility").value === "completed" || filter) for (const code of context.completed) codes.add(code);
  const subjects = $("subject");
  const subject = subjects.value;
  const subjectOf = code => code.split(" ")[0];
  const offeredSubjects = [...new Set([...codes].map(subjectOf))].sort();
  subjects.replaceChildren(new Option(t("所有学科"), ""), ...offeredSubjects.map(code => new Option(code, code)));
  subjects.value = offeredSubjects.includes(subject) ? subject : "";
  const items = [...codes].filter(code => !context.completed.has(code) || Boolean(filter) || $("eligibility").value === "completed" || context.planned.has(code))
    .filter(code => !subjects.value || subjectOf(code) === subjects.value)
    .map(code => ranking(code, view))
    .filter(item => wf.matches(item,$("eligibility").value,$("requirement").value,$("only-plan").checked,view.options.has(item.code)))
    .filter(item => (item.code + " " + (program.knownTitles[item.code] || "") + " " +
      (pathways.entries.get(item.code)?.aliases || "") + " " +
      item.relevant.map(group => calendarText(group.title)).join(" ")).toUpperCase().includes(filter) ||
      /^\s*[A-Z]{2,12}\s*\d/.test(filter) &&
      item.code.replace(/\s/g, "").includes(filter.replace(/\s+/g, "").replace(/A\/B(?:S)?$/, "")))
    .sort((a, b) => wf.order(a) - wf.order(b) || b.countOpen - a.countOpen || a.code.localeCompare(b.code));

  const root = $("course-list");
  const afterOpen = root.querySelector(".after")?.open;
  root.replaceChildren();
  if (!items.length) {
    root.append(html("p", "empty", t("没有符合当前条件的课程。")));
    return;
  }
  const active = items.filter(item => item.selectedOrCandidate);
  const later = items.filter(item => !item.selectedOrCandidate);
  if (active.length) {
    root.append(html("h3", "listing-heading", t("本学期")));
    root.append(...active.map(item => paintCourse(item, view)));
  }
  if (later.length) {
    const section = html("details", "after");
    section.open = Boolean(afterOpen || filter || !active.length ||
      (focusCourse && later.some(item => item.code === focusCourse)));
    section.append(html("summary", "", t("待核对、暂排不开与以后修读 · {0} 门", later.length)));
    section.append(...later.map(item => paintCourse(item, view)));
    root.append(section);
  }
  if (focusAction) {
    [...root.querySelectorAll("[data-focus]")].find(button => button.dataset.focus === focusAction + "-" + focusCourse)?.focus();
  }
}

function termFormValues() {
  return Object.fromEntries(Object.entries(termFormFields).map(([key, id]) => [key, $(id).value]));
}

function programDrafts() {
  if (!termDrafts.has(activeProgram.id)) termDrafts.set(activeProgram.id, new Map());
  return termDrafts.get(activeProgram.id);
}

function stashTermForm() {
  if (mode === "demo") return;
  programDrafts().set(termFormKey, { ...termFormValues(), guestSections });
}

function updateCourseCalendar(refresh = false) {
  const request = ++courseLinkToken;
  const name = $("edit-term").value;
  const year = state.academicYear(name);
  const calendars = {
    "2022-2023": "https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf",
    "2023-2024": "https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf",
    "2024-2025": "https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf",
    "2025-2026": "https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf",
    "2026-2027": "https://academiccalendars.romcmaster.ca/content.php?catoid=65&navoid=14802",
  };
  const calendar = $("course-calendar");
  const source = activeProgram.type === "graduate" ? (year === "2026-2027"
    ? "https://academiccalendars.romcmaster.ca/index.php?catoid=64" : "https://gs.mcmaster.ca/programs/") : calendars[year];
  calendar.href = source || "https://registrar.mcmaster.ca/undergraduate-calendar-overview/";
  if (year && page === "courses" && !source && mode !== "demo" && activeProgram.type !== "graduate") {
    plannerCalendar.directory(year,"undergraduate",{refresh}).then(result => {
      const target = wf.officialLink(result.pdfSource || result.source);
      if (request === courseLinkToken && result.status === "ok" && target) calendar.href = target;
    }).catch(()=>{});
  }
  calendar.textContent = year ? t("查阅 {0} 学年的课程条件 ↗", year.replace("-", "–")) : t("查阅学校的课程校历 ↗");
}

function loadTermForm(name = profile().current) {
  termFormKey = name;
  termFormRevision++;
  const term = name && profile().terms[name] || state.emptyTerm();
  const saved = mode === "demo" ? null : programDrafts().get(name);
  const draft = saved || { ...term, name, guestSections: term.source === "guest" ? term.sections : null };
  for (const [key, id] of Object.entries(termFormFields)) $(id).value = draft[key];
  guestSections = draft.guestSections;
  $("edit-term").readOnly = Boolean(name);
  $("cancel-term").hidden = Boolean(name);
  $("new-term").hidden = !name;
  updateCourseCalendar();
}

function loadForms() {
  const p = profile();
  for (const option of $("profile").options) {
    option.disabled = !activeProgram.available && option.value !== "report";
    option.hidden = option.disabled;
  }
  $("profile").value = p.mode;
  $("completed").value = p.completed;
  $("credits").value = p.credits;
  $("milestones").value = p.milestones;
  $("report-cohort").value = personal.cohort;
  $("report-version").value = personal.version;
  $("report-groups").value = personal.groups;
  $("full-rules").checked = personal.fullRules;
  $("course-file").value = "";
  $("file-feedback").textContent = "";
  fileToken++;
  $("report-fields").hidden = p.mode !== "report";
  loadTermForm();
}

function feedback(id, text, error = false) {
  const target = $(id);
  target.textContent = t(text);
  target.classList.toggle("error", error);
}

$("settings-button").addEventListener("click", () => {
  $("settings").open = true;
  $("profile").focus();
});
$("profile").addEventListener("change", () => {
  const next = $("profile").value;
  $("report-fields").hidden = next !== "report";
  if (mode === "demo" && next !== "demo") {
    $("completed").value = personal.completed;
    $("credits").value = personal.credits;
    $("milestones").value = personal.milestones;
  }
});
$("profile-form").addEventListener("submit", event => {
  event.preventDefault();
  try {
    const next = $("profile").value;
    if (!activeProgram.available && next !== "report") {
      throw new Error(t("请载入此专业的毕业规则"));
    }
    if (next !== "demo") {
      const completed = $("completed").value.trim();
      const version = $("report-version").value.trim();
      const rawCohort = $("report-cohort").value.trim();
      const cohort = state.cohortYear(rawCohort);
      const groups = $("report-groups").value.trim();
      const credits = $("credits").value.trim();
      const milestones = $("milestones").value.trim();
      e.courseCodes(completed);
      e.courseUnits(credits);
      e.milestones(milestones);
      if (next === "report") {
        const rules = e.reportGroups(groups);
        if (!cohort && (rawCohort || rules.length)) throw new Error(t("请填写适用于此专业的连续校历年份，例如 2024–2025。"));
        if (personal.cohort !== cohort || !($("full-rules").checked && personal.fullRules)) {
          personal.origin = ""; personal.notes = [];
        }
        Object.assign(personal, { version, cohort, groups, fullRules: $("full-rules").checked });
      }
      Object.assign(personal, { mode: next, completed, credits, milestones });
    }
    profileDirty = false;
    fileToken++;
    lookupToken++;
    $("calendar-feedback").textContent = "";
    $("rule-preview").hidden = true;
    $("entry-year").value = (state.cohortYear(next) || personal.cohort || $("entry-year").value).slice(0,4);
    showLookupSource(null);
    refreshDirectory();
    const profileChanged = next !== mode;
    if (profileChanged) stashTermForm();
    mode = next;
    feedback("profile-feedback", save() ? "毕业规则与进度已保存。" : "毕业规则已应用于当前窗口。");
    if (profileChanged) loadForms();
    render();
    if (mode !== "demo") lookupRules(false);
  } catch (error) {
    feedback("profile-feedback", error.message, true);
  }
});
$("new-term").addEventListener("click", () => {
  if (mode === "demo") {
    feedback("term-feedback", "先在上方保存自己的毕业规则，再导入真实学期资料。", true);
    return;
  }
  stashTermForm();
  loadTermForm("");
  feedback("term-feedback", "");
  $("edit-term").focus();
});
$("cancel-term").addEventListener("click", () => {
  programDrafts().delete("");
  loadTermForm();
  feedback("term-feedback", "");
  $("new-term").focus();
});
$("edit-term").addEventListener("input", () => updateCourseCalendar());
$("term-form").addEventListener("submit", event => {
  event.preventDefault();
  try {
    if (mode === "demo") throw new Error("先在上方保存自己的毕业规则，再导入真实学期资料。");
    const name = termFormKey || state.normalizeTerm($("edit-term").value);
    if (!name) throw new Error(t("请输入学期名称，例如 Fall 2026、Winter 2027 或 Spring/Summer 2027。"));
    if (!termFormKey && Object.hasOwn(personal.terms, name)) {
      throw new Error(t("这个学期已存在。请在学期列表选择它来更新。"));
    }
    const registered = $("registered").value.trim();
    const earlier = $("earlier").value.trim();
    const sections = $("section-data").value.trim();
    const rules = $("requisite-data").value.trim();
    const enrolled = e.registered(registered);
    e.courseCodes(earlier);
    const importedSections = e.schedule(sections);
    const oldRows = state.datedSectionsOutsideAcademicYear(name, importedSections);
    if (oldRows.length) throw new Error(t("这些班次的日期完全落在该学年之外，请核对学期：{0}。", oldRows.join(", ")));
    const official = syncInfo.dates?.terms.find(row=>row.term===name);
    const unusual = official ? [...importedSections].filter(([,rows]) => rows.some(({dates})=>
      dates && (dates[1]<official.start || dates[0]>official.end))).map(([code])=>code)
      : state.datedSectionsOutsideTerm(name, importedSections);
    if (unusual.length && !confirm(t("这些班次日期与所选学期不符：{0}。确认是特殊学期并继续吗？",unusual.join(", ")))) return;
    e.courseRules(rules);
    const prior = Object.hasOwn(personal.terms, name) ? personal.terms[name] : state.emptyTerm();
    personal.terms[name] = {
      registered, earlier, sections, rules, planned: Object.fromEntries(Object.entries(prior.planned).filter(([code])=>!enrolled.has(code))), degreeOptions: prior.degreeOptions || [], captured: new Date().toISOString(),
      source: sections && sections === guestSections ? "guest" : "manual",
    };
    personal.current = name;
    programDrafts().delete(termFormKey);
    programDrafts().delete(name);
    loadTermForm(name);
    feedback("term-feedback", save() ? "班次快照已更新，仍使用原毕业规则。" : "班次已更新于当前窗口。");
    render();
  } catch (error) {
    feedback("term-feedback", error.message, true);
  }
});
$("term").addEventListener("change", () => {
  stashTermForm();
  const name = $("term").value;
  if (!Object.hasOwn(profile().terms, name)) profile().terms[name] = state.emptyTerm();
  profile().current = name;
  if (mode !== "demo") save();
  loadTermForm();
  previewGuest();
  feedback("term-feedback", "");
  render();
});
for(const id of ["eligibility","requirement"]) $(id).addEventListener("change",() => render());
$("search").addEventListener("input", () => render());
$("subject").addEventListener("change", () => render());
$("only-plan").addEventListener("change", () => render());

function showPage(next) {
  page = next;
  for (const button of document.querySelectorAll("[data-page]")) {
    button.setAttribute("aria-pressed", String(button.dataset.page === page));
  }
  $("program-page").hidden = page !== "program";
  $("courses-page").hidden = page !== "courses";
  if (page === "courses") { updateCourseCalendar(); previewGuest(); }
}

for (const button of document.querySelectorAll("[data-page]")) {
  button.addEventListener("click", () => showPage(button.dataset.page));
}

function selectedProgram() {
  $("header-program").textContent = activeProgram.id ? "McMaster · " + activeProgram.name : "McMaster";
  $("apply-calendar").disabled = !activeProgram.id || !$("entry-year").value || !!$("program-search").value.trim();
  $("program-selected").replaceChildren(document.createTextNode(activeProgram.name));
  if (activeProgram.source && activeProgram.type === "graduate") {
    const source = html("a", "source", t("专业来源 ↗"));
    source.href = activeProgram.source;
    source.target = "_blank";
    source.rel = "noreferrer";
    $("program-selected").append(source);
  }
}

function selectProgram(item) {
  if (item.id !== activeProgram.id) {
    if (profileDirty && !confirm(t("切换专业会放弃尚未保存的资料，继续吗？"))) return;
    profileDirty = false;
    stashTermForm();
    if (activeProgram.id) profiles.set(activeProgram.id, personal);
    activeProgram = item;
    personal = profiles.get(item.id) || emptyPersonal();
    mode = personal.mode;
    $("search").value = "";
    $("subject").value = "";
    $("only-plan").checked = false;
    $("eligibility").value = "";
    $("requirement").value = "";
    feedback("profile-feedback", "");
    feedback("term-feedback", "");
    loadForms();
    save();
    render();
  }
  selectedProgram();
  $("program-search").value = "";
  $("program-results").hidden = true;
  $("settings").open = false;
  if (!$("entry-year").value) {
    $("entry-year").value = (state.cohortYear(personal.mode) || personal.cohort || "").slice(0,4);
    refreshDirectory();
    if (!$("entry-year").value) $("entry-year").focus();
  }
  lookupRules(true);
}

function suggestPrograms() {
  const results = $("program-results");
  const input = $("program-search").value.trim();
  const query = program.normalizeProgram(input);
  $("apply-calendar").disabled = !!query || !activeProgram.id || !$("entry-year").value;
  if (query) {
    lookupToken++;
    $("rule-preview").hidden = true;
    showLookupSource(null);
    $("calendar-feedback").textContent = "";
  }
  results.replaceChildren();
  results.hidden = !query;
  if (!query) return;
  const combined = new Map([...program.programs, ...customPrograms].map(x => [x.id,x]));
  for (const item of directory) combined.set(item.id, {...combined.get(item.id), ...item});
  const matches = program.searchPrograms(input, [...combined.values()]);
  const exact = new Set(directory.filter(x=>!x.referenceOnly).map(x => x.id));
  if (directory.length) matches.sort((a,b) => Number(exact.has(b.id) || b.type === "graduate") - Number(exact.has(a.id) || a.type === "graduate"));
  if (!matches.length) {
    results.append(html("p", "empty", t("未找到匹配专业。")));
  }
  for (const item of matches.slice(0, 16)) {
    const option = html("button", "program-option");
    option.type = "button";
    option.append(html("strong", "", item.name), html("small", "", exact.has(item.id)
      ? t("来自 {0} 学年目录", directoryYear) : t("参考目录 · 需核实适用年份")));
    option.addEventListener("click", () => selectProgram(item));
    results.append(option);
  }
  if (!matches.some(item => program.normalizeProgram(item.name) === query) &&
      !customPrograms.some(item => item.id === "custom:" + query)) {
    const add = html("button", "program-option", t("新建专业档案：{0}", input));
    add.type = "button";
    add.addEventListener("click", () => {
      const item = { id: "custom:" + query, name: input, type: "custom" };
      customPrograms.push(item);
      selectProgram(item);
    });
    results.append(add);
  }
}

$("program-search").addEventListener("input", suggestPrograms);
$("program-search").addEventListener("keydown", event => {
  if (event.key === "Enter" && !$("program-results").hidden) {
    $("program-results").querySelector("button:not(:disabled)")?.click();
  }
  if (event.key === "Escape") $("program-results").hidden = true;
});

// activeTab is granted by the student's toolbar click. Only inspect a public
// guest legend and keep the preview separate from all saved or draft sections.
async function guestLegend() {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!active?.id || !active.url) return null;
  const address = new URL(active.url);
  if (address.origin !== "https://mytimetable.mcmaster.ca" || address.pathname !== "/criteria.jsp") return null;
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: active.id }, func: readDisplayedGuestSchedule
  });
  return result;
}
async function previewGuest() {
  const token = ++guestPreviewToken;
  const box = $("guest-preview");
  box.hidden = true;
  box.replaceChildren();
  if (page !== "courses" || !activeProgram.id || mode === "demo" || $("read-guest").hidden) return;
  try {
    const result = await guestLegend();
    const term = state.normalizeTerm(result?.term);
    if (token !== guestPreviewToken || !term || !result?.rows?.length || page !== "courses") return;
    const codes = result.rows.map(line => line.split("|")[0].trim());
    const review = html("button","secondary",t("核对访客课表"));
    review.type = "button";
    review.addEventListener("click",()=>{
      $("term-settings").open = true;
      $("read-guest").click();
      $("section-data").focus();
    });
    box.append(html("strong","",t("访客课表 · {0} · {1} 组班次",term,codes.length)),
      html("p","",codes.join(", ")),html("p","",t("核对后保存，才会更新计划。")),review);
    box.hidden = false;
  } catch { /* No guest access on this tab. Manual import is still available. */ }
}

if (globalThis.chrome?.scripting && globalThis.chrome?.tabs) {
  const reader = $("read-guest");
  reader.hidden = false;
  $("reader-hint").textContent = t("先在访客 MyTimetable 生成课表，再点浏览器工具栏的扩展图标。从侧栏读取当前显示的组合。");
  reader.addEventListener("click", async () => {
    if (mode === "demo") {
      feedback("term-feedback", "先在上方保存自己的毕业规则，再导入真实学期资料。", true);
      return;
    }
    const request = ++importRevision;
    const revision = termFormRevision;
    const before = JSON.stringify(termFormValues());
    const sameEditor = () => request === importRevision && revision === termFormRevision &&
      before === JSON.stringify(termFormValues());
    reader.disabled = true;
    try {
      const result = await guestLegend();
      if (!sameEditor()) return;
      const name = state.normalizeTerm(result?.term);
      const skipped = result?.skipped ? " " + t("跳过了 {0} 门缺少可核对班次的课程。", result.skipped) : "";
      if (!name || !result?.rows.length) {
        feedback("term-feedback", t("没有读到可识别的访客课表。请开启 Course Legend 并生成课表，再从工具栏打开扩展。") + skipped, true);
        return;
      }
      const otherTerm = state.normalizeTerm($("edit-term").value) !== name;
      const existing = Object.hasOwn(profile().terms, name);
      const newDraft = termFormKey ? programDrafts().get("") : termFormValues();
      if (otherTerm && !existing && newDraft?.name && state.normalizeTerm(newDraft.name) !== name &&
          (newDraft.sections || newDraft.rules || newDraft.registered || newDraft.earlier)) {
        feedback("term-feedback", "请先保存正在编辑的新学期，再导入另一学期。", true);
        return;
      }
      const previous = otherTerm ? (programDrafts().get(name) || profile().terms[name])?.sections || "" : $("section-data").value;
      const key = row => row.split("|").slice(0, 2).map(part => part.trim().toUpperCase()).join("|");
      const rows = new Map(previous.split(/\r?\n/).filter(row => row.trim()).map(row => [key(row), row]));
      for (const row of result.rows) {
        rows.delete(row.split("|")[0].trim().toUpperCase() + "|NOT-OFFERED");
        rows.set(key(row), row);
      }
      const merged = [...rows.values()].join("\n");
      if (merged) e.schedule(merged);
      if (otherTerm) {
        stashTermForm();
        loadTermForm(existing ? name : "");
        $("edit-term").value = name;
        updateCourseCalendar();
      }
      $("section-data").value = merged;
      guestSections = merged;
      feedback("term-feedback", t("读到 {0} 组班次。请核对后保存；这是当前显示的课表组合。", result.rows.length) + skipped);
    } catch {
      if (sameEditor()) feedback("term-feedback", "读取失败。请在公开的 MyTimetable 访客标签页点工具栏的扩展图标重试。", true);
    } finally {
      if (request === importRevision) reader.disabled = false;
    }
  });
}

$("locale").value = language;
$("guide-language").value = language;
$("locale").addEventListener("change", () => {
  language = $("locale").value;
  $("guide-language").value = language;
  setInterfaceLanguage(language);
  if (!$("read-guest").hidden) {
    $("reader-hint").textContent = t("先在访客 MyTimetable 生成课表，再点浏览器工具栏的扩展图标。从侧栏读取当前显示的组合。");
  }
  feedback("profile-feedback", "");
  feedback("term-feedback", "");
  save();
  if (!$("program-results").hidden) suggestPrograms();
  selectedProgram();
  if (!$("rule-preview").hidden || $("calendar-feedback").textContent || !$("rule-source").hidden) lookupRules(false);
  updateCourseCalendar();
  previewGuest();
  render();
});

setInterfaceLanguage(language);
selectedProgram();
if (!$("read-guest").hidden) {
  $("reader-hint").textContent = t("先在访客 MyTimetable 生成课表，再点浏览器工具栏的扩展图标。从侧栏读取当前显示的组合。");
}
showPage(page);
loadForms();
initSetup();
render();

function refreshDirectory(force = false) {
  const year = $("entry-year").value;
  const token = ++directoryToken;
  directoryYear = year ? year + "–" + (Number(year)+1) : "";
  directory = year ? plannerCalendar.local(year,"undergraduate").programs : [];
  selectedProgram();
  if (!$("program-results").hidden) suggestPrograms();
  if (!year) return;
  for (const type of ["undergraduate","graduate"]) {
    plannerCalendar.directory(year,type,{refresh:force}).then(async result => {
      if (token!==directoryToken || result.status!=="ok") return;
      let entries=result.programs || [];
      if (!entries.length && result.pdfSource && type==="undergraduate") {
        entries=await onlineCalendarPDF.namesFromPDF(result.year,type,result.pdfSource);
      }
      if(token!==directoryToken || !entries.length)return;
      directory=directory.filter(p=>p.type!==type).concat(entries);
      if(!$("program-results").hidden)suggestPrograms();
    }).catch(()=>{}); // Keep usable local hints when the official directory is unavailable.
  }
}

function renderDates() {
  const dates = syncInfo.dates;
  const localFile = location.protocol === "file:";
  if(localFile || publishedData.enabled) {
    $("sync-mode").textContent=t(localFile ? "本地文件模式" : "已开启自动更新");
    $("sync-explainer").textContent=t(localFile ? "联网版提供学期日期和校历更新，已保存的本地计划不会自动转移。" : "网站每天尝试核对校历和学期日期。立即同步可读取最新发布的数据。请核对显示的日期。");
  }
  const state = location.protocol === "file:" ? t("本地文件 · 可离线规划") : !dates ? t("正在同步公开学期日期…") : dates.status==="ok"
    ? dates.published ? t("已发布 {0} 个学期 · 核对于 {1}",dates.terms.length,new Date(dates.checkedAt).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"})) : t("已同步 {0} 个学期 · {1}",dates.terms.length,
      new Date(dates.checkedAt).toLocaleTimeString(language,{hour:"2-digit",minute:"2-digit"}))
    : t("学期日期暂不可用，使用本机规划");
  for (const id of ["sync-summary","guide-sync"]) $(id).textContent=state;
  $("guide-refresh").disabled = !dates || location.protocol === "file:";
  $("guide-web").hidden = location.protocol !== "file:";
  $("guide-refresh").hidden = location.protocol === "file:";
  $("sync-now").hidden = location.protocol === "file:";
  const panel=$("official-dates");
  const info=dates?.terms.find(r=>r.term===profile().current);
  panel.replaceChildren();
  panel.classList.toggle("fallback",!info);
  if(info){
    panel.append(html("strong","",t("学校授课日期 {0} 至 {1}",info.start,info.end)));
    if(info.deadline)panel.append(html("p","",t("一般加退课截止日 {0}",info.deadline)));
    if(info.timetable)panel.append(html("p","",t("课表公布日 {0}",info.timetable)));
    panel.append(html("p","",t("个别课程和学院可能例外，请核对班次。")));
  }else{
    panel.append(html("p","",t("该学期暂无已核实的上课日期。菜单列出的是规划学期。")));
  }
  panel.append(sourceLink("学校日期与截止日 ↗",plannerTermOnline.source));
}

async function syncDates(force = false) {
  const n=++syncInfo.request;
  if(force) {syncInfo.dates=null;renderDates();}
  const dates=await plannerTermOnline.refresh({force});
  if(n!==syncInfo.request)return;
  syncInfo.dates=dates;
  updateTerms();
}

function updateTerms() {
  const p=profile(), terms=$("term");
  const official=new Map((syncInfo.dates?.terms || []).map(item=>[item.term,item]));
  const names=mode==="demo" ? Object.keys(p.terms) :
    wf.terms({...p.terms,...Object.fromEntries(official)});
  terms.replaceChildren();
  for (const termName of names) {
    const info=official.get(termName);
    let label=termName;
    if(info) label+=" · "+info.start.slice(5)+" – "+info.end.slice(5);
    terms.append(new Option(label,termName));
  }
  terms.value=p.current;
  renderDates();
}

function showLookupSource(result) {
  const panel=$("rule-source");
  panel.replaceChildren();
  panel.hidden=!result;
  if(!result)return;
  const text=result.changed ? "校历内容发生变化，请核对新版本" : result.method==="html" && result.verified ?
    "已在线读取该学年的专业网页" : result.method==="pdf" && result.verified ?
      "已在线核对该学年官方 PDF" : result.method==="snapshot" ? (location.protocol === "file:" ? "离线文件 · 已读取同学年索引" : "网络查询未完成，使用同年本地索引") :
      result.referenceOnly ? "仅有当前研究生专业目录，不能确认入系要求" : "未核实相应年份";
  panel.classList.toggle("fallback",!result.verified || result.changed);
  panel.append(html("strong","",result.checkedAt && !result.changed ? t("校历最近核对时间 {0}",new Date(result.checkedAt).toLocaleString(language,{dateStyle:"medium",timeStyle:"short"})) : t(text)));
  const source=wf.officialLink(result.source);
  if(source)panel.append(sourceLink("校历 ↗",source));
  const more=wf.officialLink(result.programSource);
  if(more && more!==source)panel.append(sourceLink("专业来源 ↗",more));
  if(result.pending?.length) {
    const check=html("details"), list=html("ul","pending-items");
    check.append(html("summary","",t("需核对的提示（{0}）",result.pending.length)),list);
    for(const issue of result.pending)list.append(html("li","",calendarText(issue)));
    panel.append(check);
  }
  if(result.clauses?.length){
    const details=html("details");
    details.append(html("summary","",t("查阅在线提取的专业条文")),html("div","clause-list",result.clauses.join("\n")));
    panel.append(details);
  }
  if(result.changed)panel.append(html("p","sync-note",t("未自动替换原有计划。应用前请对照校历。")));
}

async function showCourseSource(root,code,term) {
  if(mode==="demo" || activeProgram.type!=="undergraduate")return;
  const year=state.academicYear(term);
  if (!year || typeof plannerCourseOnline==="undefined")return;
  const panel=html("div","calendar-course");
  panel.append(html("p","",t("正在查找授课学年的选课条件…")));
  root.append(panel);
  try {
    const directory=await plannerCalendar.directory(year);
    if(!panel.isConnected || !directory.pdfSource)throw Error("No public PDF");
    if (publishedData.enabled || location.protocol === "file:") {
      panel.replaceChildren(sourceLink("查看当期官方课程条件",directory.pdfSource));
      return;
    }
    const result=await plannerCourseOnline.lookup({year,type:"undergraduate",source:directory.pdfSource},code);
    if(!panel.isConnected)return;
    if(result.status!=="review")throw Error("No verified extract");
    panel.replaceChildren(html("strong","",t("当期校历条文 · 请核对",year)));
    for (const [key,title] of [["prerequisites","先修"],["corequisites","同修"],["antirequisites","学分冲突"],["notes","备注"]]) {
      for(const row of result[key]||[])panel.append(html("p","",t(title)+" · "+row));
    }
    const url=wf.officialLink(result.source);
    if (url)panel.append(sourceLink("校历 ↗",url));
    panel.append(html("p","",t("这些条文不会自动改写已录入的选课条件。")));
  }catch{
    panel.replaceChildren(html("p","",t("未取得该课的正式条文，请在当期校历核对。")));
  }
}

function acceptRules(year, archive, result) {
  if (!activeProgram.id || year !== $("entry-year").value) return;
  if (profileDirty && !confirm(t("应用前请确认，未保存的资料会被放弃。"))) return;
  const next = archive?.id || "report";
  const cohort = year + "-" + (Number(year)+1);
  if (!archive) {
    try { e.reportGroups(result.groups); }
    catch (error) { feedback("calendar-feedback",error.message,true); return; }
  }
  if ((personal.groups || personal.mode !== "report") &&
      !(next !== "report" && next === personal.mode) && !confirm(t("替换当前毕业规则？已修课和学期计划会保留。"))) return;
  stashTermForm();
  if (!archive) {
    Object.assign(personal,{cohort,groups:result.groups,fullRules:true,origin:wf.officialLink(result.source),
      version:"McMaster · " + cohort,notes:result.notes || []});
  }
  personal.mode = mode = next;
  profileDirty = false;
  lookupToken++;
  $("rule-preview").hidden = true;
  $("settings").open = false;
  loadForms();
  save();
  render();
  feedback("calendar-feedback",archive ? "已应用该学年校历。":"已应用可解析的部分。请继续核对校历原文和备注。");
}

async function lookupRules(auto = false, refresh = false) {
  const request = ++lookupToken;
  const item = activeProgram;
  const year = $("entry-year").value;
  const root = $("rule-preview");
  root.replaceChildren();
  root.hidden = true;
  showLookupSource(null);
  feedback("calendar-feedback","");
  $("apply-calendar").disabled = !item.id || !year;
  $("year-warning").hidden = true;
  if (!year || !item.id || $("program-search").value.trim()) { $("apply-calendar").disabled = true; return; }
  const applied = (state.cohortYear(profile().mode) || profile().cohort || "");
  const changed = applied && year !== applied.slice(0,4);
  $("year-warning").hidden = !changed;
  $("year-warning").textContent = changed ? t("已应用 {0}，与正在查询的年份不同。",applied) : "";
  const checked = program.archives.get(wf.cohort(item,year));
  const button = (title,action) => {
    const option = html("button","secondary",t(title));
    option.type = "button";
    option.addEventListener("click",() => { if (request === lookupToken) action(); });
    root.append(option);
  };
  feedback("calendar-feedback","正在查询所选学年的校历…");
  let result;
  try { result = await plannerCalendar.lookup(year,item,{readPdf:onlineCalendarPDF.readPdf,refresh}); }
  catch { result = {status:"unavailable"}; }
  if (request !== lookupToken || item !== activeProgram || year !== $("entry-year").value) return;
  const valid = result.year === year + "-" + (Number(year)+1);
  showLookupSource(result);
  if (checked && valid && !result.changed && ["snapshot","pdf"].includes(result.method)) {
    if (mode===checked.id && !profileDirty) {
      feedback("calendar-feedback","已应用该学年校历。"); return;
    }
    if (auto && !profileDirty && !personal.groups && personal.mode === "report") {
      acceptRules(year,checked); return;
    }
    feedback("calendar-feedback","已找到所选年份的校历。");
    root.hidden = false;
    root.append(sourceLink("校历 ↗",checked.source));
    button("确认使用该版本",() => acceptRules(year,checked));
    return;
  }
  const error = {changed:"校历内容发生变化，请核对新版本",unpublished:"未找到该学年已发布的校历。未套用其他年份。",unavailable:"暂时无法读取正式校历。请打开原文或手动录入。",
    "not-found":"该学年目录没有找到这个专业。请核对名称和学位。",ambiguous:"有多个匹配项，请核对专业方向和学位。"};
  root.hidden = false;
  const address = wf.officialLink(result.source) || (item.type === "graduate" ?
    "https://gs.mcmaster.ca/programs/" : "https://registrar.mcmaster.ca/undergraduate-calendar-overview/");
  root.append(sourceLink("校历 ↗",address));
  let ready = valid && ["ok","review"].includes(result.status) && !!result.groups?.trim();
  if (ready) {
    try { e.reportGroups(result.groups); } catch { ready=false; }
  }
  if (ready && result.verified && !result.changed && !profileDirty && mode==="report" && personal.fullRules &&
      personal.cohort===result.year && personal.groups===result.groups) {
    root.hidden=true;
    feedback("calendar-feedback","现有规则与本次提取结果一致，仍须核对例外。");
    return;
  }
  if (publishedData.enabled && item.type === "graduate") error.unavailable="网页版提供本科校历索引，研究生请查阅研究生院相应学年原文。";
  const review = result.offline ? "依据该学年校历的本地索引。仅列可识别部分，须对照原文。" : "仅列可识别部分，须对照原文。";
  feedback("calendar-feedback",ready ? review : error[result.status] || "未取得可自动计算的规则。请核对校历。",!ready);
  if (ready) {
    const list = html("ul");
    for (const row of result.groups.split("\n")) {
      const [, , units, codes, scope] = row.split("|").map(x=>x.trim());
      const line = html("li");
      if (scope === "audit") line.textContent = t("共需 {0} 学分",units);
      else if (scope === "cap") line.textContent = t("一年级最多 {0} 学分",units);
      else if (/^SUBJECTS:/.test(codes)) line.textContent = t("从 {0} 中修满 {1} 学分",calendarText(row.split("|")[0].trim()),units);
      else if (codes === "UPPER") line.textContent = t("高年级数统课程 · {0} 学分",units);
      else {
        line.append(html("strong","",t(codes.includes(",") ? "从下列课程中修满 {0} 学分" : "必修 · {0} 学分",units)),
          html("p","",codes));
      }
      list.append(line);
    }
    root.append(list);
  }
  for (const note of result.notes || []) {
    if (!result.pending?.includes(note)) root.append(html("p","",calendarText(note)));
  }
  if (ready) button("已核对，使用这些要求",() => acceptRules(year,null,result));
  button("手动录入或修改要求",() => {
    if (!profileDirty && mode !== "demo") {
      $("profile").value = "report";
      $("report-fields").hidden = false;
      const cohort = year + "-" + (Number(year)+1);
      if (personal.cohort !== cohort) {
        $("report-cohort").value = cohort;
        $("report-groups").value = "";
        $("report-version").value = "";
        $("full-rules").checked = false;
      }
    }
    $("settings").open = true;
    $("report-cohort").focus();
  });
}

function initSetup() {
  const first = new Date().getFullYear();
  const current = savedLookupYear || (state.cohortYear(mode) || personal.cohort || "").slice(0,4);
  const years = new Set(Array.from({length:15},(_,i)=>String(first+2-i)));
  if (current) years.add(current);
  for (const y of [...years].sort().reverse()) $("entry-year").add(new Option(y+"–"+(Number(y)+1),y));
  $("entry-year").value = current;
  $("entry-year").addEventListener("change",() => { save(); refreshDirectory(); lookupRules(true); });
  $("apply-calendar").addEventListener("click",() => lookupRules(true,true));
  $("plan-courses").addEventListener("click",()=>{showPage("courses");$("term").focus();});
  $("profile-form").addEventListener("input",() => { profileDirty = true; });
  $("show-guide").addEventListener("click",() => $("guide").showModal());
  $("guide-language").addEventListener("change",()=>{
    $("locale").value = $("guide-language").value;
    $("locale").dispatchEvent(new Event("change"));
  });
  $("guide").addEventListener("close",() => {
    try { localStorage.setItem(guideKey,$("dismiss-guide").checked?"hide":"show"); }
    catch { storageAvailable = false; }
  });
  let hide = false;
  try { hide = localStorage.getItem(guideKey) === "hide"; } catch { storageAvailable = false; }
  $("dismiss-guide").checked = hide;
  $("file-access").hidden = location.protocol !== "file:";
  $("web-version").hidden = !/^https?:$/.test(location.protocol);
  $("planner-shell").hidden=false;
  if (!hide) $("guide").showModal();
  $("course-file").addEventListener("change",async () => {
    const token=++fileToken;
    const file=$("course-file").files[0];
    if (!file || !activeProgram.id) return;
    if (mode==="demo" || file.size>1048576 || !/\.(txt|csv)$/i.test(file.name)) {
      feedback("file-feedback","请选择不超过 1 MB 的 TXT 或 CSV，并退出体验模式。",true); return;
    }
    try {
      const text=await file.text();
      if (token!==fileToken) return;
      const result=degreeProgress.preview(text,$("completed").value,$("credits").value);
      $("completed").value=result.completed;
      $("credits").value=result.credits;
      profileDirty = true;
      feedback("file-feedback",t("预览新增 {0} 门 · 重复 {1} · 跳过行 {2} · 冲突 {3}。尚未保存。",
        result.added.length,result.duplicates.length,result.skipped.join(", ")||"–",result.conflicts.join(", ")||"–"));
    } catch (error) { if (token===fileToken) feedback("file-feedback",error.message,true); }
  });
  $("guide-refresh").addEventListener("click", () => $("sync-now").click());
  $("sync-now").addEventListener("click", () => {
    syncDates(true);
    if (page === "courses") { previewGuest(); updateCourseCalendar(true); }
    refreshDirectory(true);
    lookupRules(false,true);
  });
  syncDates();
  if (current) {
    refreshDirectory();
    if (mode!=="demo") lookupRules(false);
  }
}
