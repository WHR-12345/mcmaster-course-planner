"use strict";

const plannerEngine = (() => {
  const say = (key, ...values) => typeof t === "function" ? t(key, ...values)
    : key.replace(/\{(\d+)\}/g, (placeholder, index) => values[index] ?? placeholder);
  const codePattern = /^[A-Z]{2,12}\s*(?:[1-9][A-Z0-9]{2}[0-9]|[1-9][0-9]{2})$/;
  const days = new Map([
    ["M", 1], ["MO", 1], ["MON", 1], ["T", 2], ["TU", 2], ["TUE", 2],
    ["W", 3], ["WE", 3], ["WED", 3], ["R", 4], ["TH", 4], ["THU", 4],
    ["F", 5], ["FR", 5], ["FRI", 5], ["SA", 6], ["SAT", 6], ["SU", 7], ["SUN", 7],
  ]);

  function stripFullYearSuffix(value) {
    return value.replace(/(\d)\s*A\s*\/\s*B(?:\s+S)?(?=\s*(?:[,，;/]|$))/gi, "$1");
  }

  function courseCode(value) {
    const cleaned = stripFullYearSuffix(value.trim().toUpperCase());
    if (!codePattern.test(cleaned)) throw new Error(say("课号格式不正确：{0}", cleaned));
    return cleaned.replace(/^([A-Z]+)\s*/, "$1 ");
  }

  function courseCodes(text) {
    return [...new Set(text.split(/[\n,，;]/).map(item => item.trim()).filter(Boolean).map(courseCode))];
  }

  function undergraduateUnits(code) {
    const match = code.match(/^[A-Z]{2,12} [1-9][A-Z][A-Z0-9](\d)$/);
    if (!match) return null;
    return Number(code.match(/\d{1,2}$/)[0]);
  }

  function parseRows(text, parseLine) {
    return text.split(/\r?\n/).flatMap((line, index) => {
      if (!line.trim()) return [];
      try {
        return [parseLine(line.split("|").map(value => value.trim()))];
      } catch (error) {
        throw new Error(say("第 {0} 行 · {1}", index + 1, error.message));
      }
    });
  }

  function minutes(hours, minute) {
    if (hours > 23 || minute > 59) throw new Error(say("时间超出 24 小时格式"));
    return hours * 60 + minute;
  }

  function meetings(text, components) {
    if (!text || /^TBA$/i.test(text)) return { meetings: null, knownMeetings: [] };
    if (/^ASYNC$/i.test(text)) return { meetings: [], knownMeetings: [] };
    const slots = text.split(";").map(value => value.trim());
    let partial = slots.length < components;
    const knownMeetings = slots.flatMap(slot => {
      if (/^TBA$/i.test(slot)) {
        partial = true;
        return [];
      }
      if (/^ASYNC$/i.test(slot)) return [];
      const m = slot.trim().match(/^([A-Za-z ,]+)\s+(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$/);
      if (!m) throw new Error(say("时间示例为 Mon Wed 09:30-10:20"));
      const start = minutes(+m[2], +m[3]);
      const end = minutes(+m[4], +m[5]);
      if (end <= start) throw new Error(say("结束时间应晚于开始时间"));
      // Repeated weekday names inside one slot refer to a single meeting.
      // Keep independent slots separate, even when their times match exactly.
      const weekdays = m[1].trim().split(/[ ,]+/).map(day => {
        const weekday = days.get(day.toUpperCase());
        if (!weekday) throw new Error(say("无法识别星期：{0}", day));
        return weekday;
      });
      return [...new Set(weekdays)].map(weekday => ({ weekday, start, end }));
    });
    // Even if one component is TBA, a known lecture or lab can still disqualify the bundle.
    return { meetings: partial ? null : knownMeetings, knownMeetings };
  }

  function dates(text) {
    if (!text) return null;
    const range = text.split("..");
    const valid = date => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
    if (range.length !== 2 || !range.every(valid) || range[0] > range[1]) {
      throw new Error(say("日期示例为 2027-01-06..2027-04-09"));
    }
    return range;
  }

  function schedule(text) {
    const output = new Map();
    for (const row of parseRows(text, ([course, section, hours, status, date, half, ...extra]) => {
      if (!section || extra.length) throw new Error(say("格式为 课号 | 班次 | 时间 | 状态 | 日期"));
      const id = section.toUpperCase().replace(/\s+/g, "");
      const seat = (status || "unknown").toLowerCase();
      if (!["open", "full", "reserved", "unknown"].includes(seat)) {
        throw new Error(say("座位状态填写 open、full、reserved 或 unknown"));
      }
      const part = half?.toUpperCase() || "";
      if (part && part !== "A" && part !== "B") throw new Error(say("跨学期课程部分请填写 A 或 B。"));
      return {
        code: courseCode(course),
        id,
        hours: hours || "TBA",
        ...meetings(id === "NOT-OFFERED" ? "" : hours, id.split("+").length),
        seat,
        dates: dates(date),
        part,
      };
    })) {
      const options = output.get(row.code) ?? [];
      if (options.some(option => option.id === row.id || option.id === "NOT-OFFERED" || row.id === "NOT-OFFERED")) {
        throw new Error(say("{0} 的班次重复，或「未开课」和已列班次同时存在", row.code));
      }
      options.push(row);
      output.set(row.code, options);
    }
    return output;
  }

  function registered(text) {
    const output = new Map();
    for (const [code, section] of parseRows(text, ([course, section, ...extra]) => {
      if (extra.length) throw new Error(say("已注册课程填写 课号 | 班次，班次可留空"));
      return [courseCode(course), section?.toUpperCase().replace(/\s+/g, "") || ""];
    })) {
      if (output.has(code)) throw new Error(say("{0} 已重复填写", code));
      output.set(code, section);
    }
    return output;
  }

  function alternatives(text) {
    if (!text) return [];
    return text.split(";").map(part => {
      const group = courseCodes(stripFullYearSuffix(part).replaceAll("/", ","));
      if (!group.length) throw new Error(say("每个条件组至少填写一个课号"));
      return group;
    });
  }

  function courseRules(text) {
    const output = new Map();
    for (const [code, rule] of parseRows(text, ([course, prior, concurrent, corequisite, anti, approval, ...extra]) => {
      if (prior === undefined || extra.length || (approval && !/^yes$/i.test(approval))) {
        throw new Error(say("格式为 课号 | 先修 | 可同修 | 必须同修 | 冲突课程 | yes（需批准）"));
      }
      const key = courseCode(course);
      return [key, {
        prior: alternatives(prior),
        concurrent: alternatives(concurrent),
        corequisite: alternatives(corequisite),
        anti: courseCodes(anti || ""),
        approval: Boolean(approval),
      }];
    })) {
      if (output.has(code)) throw new Error(say("{0} 的课程条件重复", code));
      if ([...rule.prior, ...rule.concurrent, ...rule.corequisite, rule.anti].flat().includes(code)) {
        throw new Error(say("{0} 的条件中包含了自己", code));
      }
      output.set(code, rule);
    }
    return output;
  }

  function reportGroups(text) {
    const types = new Map([
      ["必修", "必修"], ["required", "必修"], ["obligatoire", "必修"],
      ["core", "Core"], ["tronc commun", "Core"],
      ["限选", "限选"], ["elective", "限选"], ["restricted elective", "限选"],
      ["option", "限选"], ["option restreinte", "限选"],
    ]);
    return parseRows(text, ([title, type, target, eligible, scope, ...extra]) => {
      const kind = types.get(type?.toLowerCase());
      const mode = (scope || "allocate").toLowerCase();
      if (!title || !kind || !target || extra.length ||
          !["allocate", "audit", "cap"].includes(mode)) {
        throw new Error(say("格式为 要求名称 | 必修/Core/限选 | 剩余 units | 候选课号"));
      }
      const units = numericUnits(target);
      const [selection, ...exclusions] = (eligible || "").split(/;\s*EXCEPT\s*:/i);
      if (exclusions.length > 1 || (exclusions.length && !exclusions[0].trim())) {
        throw new Error(say("EXCEPT 后请填写要排除的课号。"));
      }
      const excluded = courseCodes(exclusions[0] || "");
      const filter = selection.trim().toUpperCase();
      const upper = filter === "UPPER";
      const any = filter === "ANY";
      const selector = filter?.match(/^(?:SUBJECTS:\s*([A-Z, ]+))?(?:\s*;?\s*LEVEL:\s*([1-9])(?:-([1-9]))?)?$/);
      const subjects = selector?.[1]?.split(",").map(value => value.trim()).filter(Boolean) || [];
      const levels = selector?.[2] ? [Number(selector[2]), Number(selector[3] || selector[2])] : null;
      if (levels && levels[0] > levels[1]) throw new Error(say("等级范围的起点应不大于终点。"));
      const codes = upper || any || subjects.length || levels ? [] : courseCodes(selection);
      if (!upper && !any && !subjects.length && !levels && !codes.length) {
        throw new Error(say("填写候选课号，或用 UPPER 表示 MATH/STATS 3–5 级课程"));
      }
      return { title, kind, units, codes, upper, any, subjects, levels, excluded, mode };
    }).map((group, index) => ({ ...group, id: "report-" + (index + 1) }));
  }

  function matches(group, code) {
    if (group.excluded?.includes(code)) return false;
    if (group.codes.includes(code) || group.any || (group.upper && /^(MATH|STATS) [345][A-Z0-9]{3}$/.test(code))) return true;
    const [subject, number] = code.split(" ");
    const subjects = group.subjects || [];
    if (!subjects.length && !group.levels) return false;
    if (subjects.length && !subjects.includes(subject)) return false;
    return !group.levels || (number.length === 4 && Number(number[0]) >= group.levels[0] && Number(number[0]) <= group.levels[1]);
  }

  function numericUnits(value) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(value || "") || !Number.isFinite(Number(value))) {
      throw new Error(say("学分必须填 0 或官方公布的正数。"));
    }
    return Number(value);
  }

  function courseUnits(text) {
    const output = new Map();
    for (const row of parseRows(text, ([code, units, ...extra]) => {
      if (extra.length) throw new Error(say("格式为 课号 | 官方 units"));
      return [courseCode(code), numericUnits(units)];
    })) {
      if (output.has(row[0])) throw new Error(say("{0} 已重复填写", row[0]));
      output.set(...row);
    }
    return output;
  }

  function milestones(text) {
    const seen = new Set();
    return parseRows(text, ([title, rawType, rawStatus, rawUnits, rawCourse, ...extra]) => {
      if (!title || extra.length) throw new Error(say("格式为 事项 | 类型 | 状态 | 已认定 units | 对应课号"));
      const type = (rawType || "other").toLowerCase();
      const status = (rawStatus || "pending").toLowerCase();
      if (!["thesis", "exam", "capstone", "placement", "co-op", "certificate", "transfer", "waiver", "gpa", "residency", "other"].includes(type) ||
          !["pending", "planned", "completed", "approved"].includes(status)) {
        throw new Error(say("填写支持的事项类型和状态。"));
      }
      const key = title.toLowerCase();
      if (seen.has(key)) throw new Error(say("{0} 已重复填写", title));
      seen.add(key);
      const units = rawUnits ? numericUnits(rawUnits) : 0;
      const linkedCourse = rawCourse ? courseCode(rawCourse) : "";
      if (units && status !== "approved") {
        throw new Error(say("只有学校已认定的事项才能在这里填正数学分。"));
      }
      if (units && linkedCourse) {
        throw new Error(say("已有课号的学分请填在课程学分栏，避免重复计算。"));
      }
      return { title, type, status, units, linkedCourse };
    });
  }

  function summaryCredits(completed, planned, creditMap, activities) {
    const credited = [...completed].filter(code => creditMap.has(code)).reduce((sum, code) => sum + creditMap.get(code), 0);
    const plannedCredit = [...planned].filter(code => !completed.has(code) && creditMap.has(code))
      .reduce((sum, code) => sum + creditMap.get(code), 0);
    const standalone = activities.filter(item => item.status === "approved" && !item.linkedCourse)
      .reduce((sum, item) => sum + item.units, 0);
    return {
      confirmed: Math.round((credited + standalone) * 100) / 100,
      projected: Math.round((credited + standalone + plannedCredit) * 100) / 100,
      unknown: [...new Set([...completed, ...planned])].filter(code => !creditMap.has(code)),
      alerts: activities.filter(item => item.status !== "completed" && item.status !== "approved").length,
    };
  }

  function allocate(allGroups, completed, planned, canPlan, creditMap = new Map(), auditCompleted = completed, standalone = 0) {
    const groups = allGroups.filter(group => !group.mode || group.mode === "allocate");
    const codes = [...new Set([...completed, ...planned])].filter(code => creditMap.get(code) > 0 &&
      groups.some(group => matches(group, code)));
    const initial = { counts: groups.map(() => 0), communication: false, assignments: new Map() };
    const shared = [];
    const weight = { "必修": 10000, "Core": 100, "限选": 1 };
    for (const code of codes) {
      const eligible = groups.filter(group => matches(group, code) && group.units > 0 &&
        (completed.has(code) || canPlan.has(code)));
      if (!eligible.length) continue;
      const fixed = eligible.find(group => group.codes.length === 1 && group.codes[0] === code &&
        !group.any && !group.levels && !group.subjects?.length && !group.upper &&
        creditMap.get(code) >= group.units && eligible.every(peer => peer === group || weight[peer.kind] < weight[group.kind]));
      if (fixed) {
        initial.counts[groups.indexOf(fixed)] = fixed.units;
        initial.assignments.set(code, fixed.id);
        if (fixed.communication?.includes(code)) initial.communication = true;
      } else {
        shared.push([code, eligible.map(group => groups.indexOf(group))]);
      }
    }
    const roundUnits = value => Math.round(value * 100) / 100;
    const score = candidate => candidate.counts.reduce((total, units, index) => {
      const group = groups[index];
      return total + weight[group.kind] * units;
    }, Number(candidate.communication));

    // A complete assignment is often easy to find even when many broad elective
    // groups overlap. Skip the exact search only when it reaches a proven upper bound.
    const availableByGroup = [...initial.counts];
    let availableTotal = initial.counts.reduce((sum, units) => sum + units, 0);
    let communicationAvailable = initial.communication;
    for (const [code, eligible] of shared) {
      const credit = creditMap.get(code);
      availableTotal += credit;
      for (const index of eligible) {
        availableByGroup[index] += credit;
        if (groups[index].communication?.includes(code)) communicationAvailable = true;
      }
    }
    let upperBound = Number(communicationAvailable);
    const byWeight = groups.map((_, index) => index).sort((a, b) => weight[groups[b].kind] - weight[groups[a].kind]);
    for (const index of byWeight) {
      const group = groups[index];
      const possible = Math.min(group.units, roundUnits(availableByGroup[index]), roundUnits(availableTotal));
      upperBound += possible * weight[group.kind];
      availableTotal = Math.max(0, roundUnits(availableTotal - possible));
    }

    let best = initial;
    let searchLimited = false;
    const greedy = { counts: [...initial.counts], communication: initial.communication, assignments: new Map(initial.assignments) };
    for (const [code, eligible] of [...shared].sort((a, b) => a[1].length - b[1].length)) {
      const credit = creditMap.get(code);
      let destination;
      let gain = 0;
      for (const index of eligible) {
        const group = groups[index];
        const addsCommunication = !greedy.communication && group.communication?.includes(code);
        const value = Math.min(credit, roundUnits(group.units - greedy.counts[index])) * weight[group.kind] + Number(Boolean(addsCommunication));
        if (value > gain) {
          destination = index;
          gain = value;
        }
      }
      if (destination === undefined) continue;
      const group = groups[destination];
      greedy.counts[destination] = Math.min(group.units, roundUnits(greedy.counts[destination] + credit));
      greedy.communication ||= Boolean(group.communication?.includes(code));
      greedy.assignments.set(code, group.id);
    }
    if (roundUnits(score(greedy)) >= roundUnits(upperBound)) {
      best = greedy;
    } else {
      // Repeated elective pools are interchangeable when every course in this
      // student's record contributes to them in the same way. Keep one actual
      // assignment per distinct distribution instead of all its permutations.
      const equivalent = new Map();
      groups.forEach((group, index) => {
        const membership = shared.map(([code, eligible]) => !eligible.includes(index) ? 0 :
          group.communication?.includes(code) ? 2 : 1).join("");
        const key = [group.kind, group.units, membership].join("/");
        if (!equivalent.has(key)) equivalent.set(key, []);
        equivalent.get(key).push(index);
      });
      const repeated = [...equivalent.values()].filter(indices => indices.length > 1);
      const stateKey = candidate => {
        const counts = [...candidate.counts];
        for (const pool of repeated) {
          const sorted = pool.map(index => counts[index]).sort((a, b) => a - b);
          pool.forEach((index, i) => { counts[index] = sorted[i]; });
        }
        return counts.join(",") + "|" + Number(candidate.communication);
      };
      // Unrelated, overlapping groups can still generate exponentially many
      // states. Keep a valid single-use allocation if the exact search is too
      // large for a side panel, and tell the UI to flag the result for review.
      const maxStates = 3000, maxBranches = 40000;
      let branches = 0;
      let active = new Map([["", initial]]);
      search: for (const [code, eligible] of shared) {
        const states = new Map();
        const credit = creditMap.get(code);
        const insert = candidate => {
          const key = stateKey(candidate);
          const previous = states.get(key);
          if (!previous || candidate.assignments.size < previous.assignments.size) states.set(key, candidate);
        };
        for (const candidate of active.values()) {
          let added = false;
          for (const index of eligible) {
            const group = groups[index];
            const addsCommunication = group.communication?.includes(code) && !candidate.communication;
            if (candidate.counts[index] >= group.units && !addsCommunication) continue;
            if (++branches > maxBranches || states.size >= maxStates) {
              searchLimited = true;
              break search;
            }
            const counts = [...candidate.counts];
            counts[index] = Math.min(group.units, roundUnits(counts[index] + credit));
            const assignments = new Map(candidate.assignments);
            assignments.set(code, group.id);
            insert({ counts, communication: candidate.communication || Boolean(addsCommunication), assignments });
            added = true;
          }
          if (!added || eligible.length > 1) insert(candidate);
        }
        active = states;
      }
      if (searchLimited) best = greedy;
      for (const candidate of active.values()) {
        if (score(candidate) > score(best)) best = candidate;
      }
    }
    const exclusive = new Map(groups.map((group, index) => [group.id, {
      ...group,
      remaining: Math.round((group.units - best.counts[index]) * 100) / 100,
      communicationMet: group.communication ? best.communication : null,
    }]));
    const auditCourses = new Set([...auditCompleted, ...[...planned].filter(code => canPlan.has(code))]);
    return {
      searchLimited,
      assignments: best.assignments,
      groups: allGroups.map(group => {
        if (exclusive.has(group.id)) return exclusive.get(group.id);
        const total = [...auditCourses].filter(code => matches(group, code))
          .reduce((sum, code) => sum + (creditMap.get(code) || 0), group.any && !group.excluded?.length ? standalone : 0);
        const earned = Math.round(total * 100) / 100;
        const gap = group.mode === "cap" ? earned - group.units : group.units - earned;
        return { ...group, earned, remaining: Math.max(0, Math.round(gap * 100) / 100), communicationMet: null };
      }),
    };
  }

  function commonDates(left, right) {
    if (!left.dates || !right.dates) return left.dates || right.dates;
    return [
      left.dates[0] > right.dates[0] ? left.dates[0] : right.dates[0],
      left.dates[1] < right.dates[1] ? left.dates[1] : right.dates[1],
    ];
  }

  function firstHalf(code, section, schedule) {
    const available = schedule.get(code) || [];
    const selected = section ? available.find(option => option.id === section) : null;
    return selected ? selected.part === "A" : available.length > 0 && available.every(option => option.part === "A");
  }

  function occursDuring(weekday, common) {
    if (!common) return true;
    const first = new Date(common[0]);
    const duration = (Date.parse(common[1]) - first.getTime()) / 86_400_000;
    return (weekday - (first.getUTCDay() || 7) + 7) % 7 <= duration;
  }

  function overlaps(left, right) {
    const common = commonDates(left, right);
    return (left.knownMeetings ?? left.meetings)?.some(a =>
      occursDuring(a.weekday, common) &&
      (right.knownMeetings ?? right.meetings)?.some(b => a.weekday === b.weekday && a.start < b.end && b.start < a.end),
    ) ?? false;
  }

  function requisites(code, { completed, earlier, registered, planned, rules, permissions, creditConflicts,
      earlierExclusions, concurrentSections, supported = planned }) {
    const rule = rules.get(code);
    const sameTerm = new Set([...registered.keys(), ...planned.keys()]);
    const completedOrEarlier = new Set([...completed, ...earlier, ...(concurrentSections?.keys() || [])]);
    const issues = [];
    const add = (tag, detail, severity) => issues.push({ tag, detail, severity });
    if (completed.has(code)) add("已完成", "重复修读及重修计分请以学校规定为准。", "pick");
    else if (earlier.has(code)) add("早期学期已安排", "重复修读及重修计分请以学校规定为准。", "hard");
    else if (concurrentSections?.has(code)) add("学分冲突", "重复修读及重修计分请以学校规定为准。", "hard");

    const anti = new Set([...(rule?.anti || []), ...(creditConflicts?.(code) || []), ...(earlierExclusions?.get(code) || [])]);
    for (const [peer, detail] of rules) {
      if (detail.anti.includes(code)) anti.add(peer);
    }
    for (const peer of anti) {
      if (completedOrEarlier.has(peer) || sameTerm.has(peer)) {
        add("学分冲突", say("与 {0} 存在已录入的 antirequisite。", peer), "hard");
      }
    }
    if (rule ? rule.approval : permissions?.has(code)) {
      add("需系里批准", "审批及本科 units 用途由系里和 Mosaic 确认。", "hard");
    }
    if (!rule) {
      add("条件待核验", "尚未录入该学期的课程条件。", "unknown");
      return issues;
    }
    for (const group of rule.prior) {
      if (group.some(peer => completed.has(peer))) continue;
      const pending = group.find(peer => earlier.has(peer));
      if (pending) {
        add("待完成先修", say("通过 {0} 后预计满足。", pending), "unknown");
      } else {
        add("缺先修", say("须先完成 {0}。", group.join(say("或"))), "hard");
      }
    }
    for (const group of rule.concurrent) {
      if (group.some(peer => completed.has(peer) || registered.has(peer))) continue;
      const pending = group.find(peer => earlier.has(peer) || supported.has(peer));
      if (pending) {
        add("条件性可排", say("取决于 {0} 完成或正式注册。", pending), "unknown");
      } else {
        add("缺先修或同修", say("需先完成或同学期注册 {0}。", group.join(say("或"))), "hard");
      }
    }
    for (const group of rule.corequisite) {
      if (group.some(peer => registered.has(peer))) continue;
      const pending = group.find(peer => supported.has(peer));
      if (pending) {
        add("需同步注册", say("计划中已有 {0}，须按学校要求一并注册。", pending), "unknown");
      } else {
        add("缺同修", say("本学期需同时注册 {0}。", group.join(say("或"))), "hard");
      }
    }
    return issues;
  }

  function activeSelections(context) {
    const selected = new Map(context.registered);
    for (const [code, section] of context.planned) {
      if (!selected.has(code) && !context.completed.has(code) && !context.earlier.has(code)) {
        selected.set(code, section);
      }
    }
    return selected;
  }

  function evaluate(code, context) {
    const issues = requisites(code, context);
    const alternatives = context.schedule.get(code) || [];
    if (alternatives.some(option => option.id === "NOT-OFFERED")) {
      issues.push({ tag: "本学期未开", severity: "hard", detail: "导入记录标明本学期未开课。" });
      return { options: [], issues };
    }
    const occupied = [...activeSelections(context)].filter(([peer]) => code !== peer)
      .map(([peer, section]) => [peer + " " + section, context.schedule.get(peer)?.find(item => item.id === section)]);
    for (const [peer, alternate] of context.concurrentMeetings ?? context.concurrentSections ?? []) {
      occupied.push([peer + " " + alternate.id, alternate]);
    }
    const options = alternatives.map(option => {
      const clashes = [];
      let uncertain = option.meetings === null;
      const slots = option.knownMeetings ?? option.meetings ?? [];
      if (slots.some((slot, i) => overlaps({ dates: option.dates, meetings: [slot] },
        { dates: option.dates, meetings: slots.slice(i + 1) }))) {
        clashes.push(say("同一班次内的教学活动重叠。"));
      }
      for (const [label, other] of occupied) {
        const common = other && commonDates(option, other);
        if (common && common[0] > common[1]) continue;
        if (other && overlaps(option, other)) {
          clashes.push(label);
        } else if ((!other || other.meetings === null) && slots.some(slot => occursDuring(slot.weekday, common))) {
          uncertain = true;
        }
      }
      const missingFirst = option.part === "B" && !context.earlierParts?.has(code);
      const available = !missingFirst && !clashes.length && !["full", "reserved"].includes(option.seat);
      // Corequisite pairs must be stageable in either order. No credit is awarded
      // until both courses have valid sections and the dependency chain is intact.
      const selectable = available && !context.completed.has(code) && !context.registered.has(code) &&
        !issues.some(issue => issue.severity === "hard" && !["缺同修", "缺先修或同修"].includes(issue.tag));
      return { ...option, clashes, uncertain, missingFirst, available, selectable };
    });
    if (!options.length) {
      issues.push({ tag: "未导入班次", severity: "unknown", detail: "课程是否开设及开课时间尚待核对。" });
    } else if (options.every(option => option.clashes.length)) {
      const peers = [...new Set(options.flatMap(option => option.clashes))].join("、");
      issues.push({ tag: "时间冲突", severity: "hard", detail: say("已导入的班次与 {0} 冲突。", peers) });
    } else if (options.some(option => option.clashes.length)) {
      issues.push({ tag: "部分班次冲突", severity: "unknown", detail: "可在班次列表中选择其他组合。" });
    }
    const isRegistered = context.registered.has(code);
    const selected = isRegistered ? context.registered.get(code) : context.planned.get(code);
    const chosen = options.find(option => option.id === selected);
    const nonclashing = options.filter(option => !option.clashes.length);
    if (chosen?.missingFirst || (nonclashing.length && nonclashing.every(option => option.missingFirst))) {
      issues.push({ tag: "跨学期课程缺少 A 部分", severity: "hard", detail: "跨学期课程缺少 A 部分" });
    }
    if (selected && !chosen && options.length) {
      issues.push({ tag: "未导入班次", severity: "hard", detail: say("当前班次 {0}。", selected) });
    } else if (chosen?.clashes.length && !issues.some(issue => issue.tag === "时间冲突")) {
      issues.push({ tag: "时间冲突", severity: "hard", detail: say("已导入的班次与 {0} 冲突。", chosen.clashes.join("、")) });
    }
    const clear = (chosen ? [chosen] : nonclashing).filter(option => !option.clashes.length && !option.missingFirst);
    const usable = clear.filter(option => isRegistered || option.available);
    if ((isRegistered && !selected && options.length) || (usable.length && usable.every(option => option.uncertain))) {
      issues.push({ tag: "时间待确认", severity: "unknown", detail: "班次时间未定，或已选课程的班次资料不完整。" });
    }
    if (isRegistered) return { options, issues };
    if (clear.length && clear.every(option => ["full", "reserved"].includes(option.seat))) {
      issues.push({ tag: "无普通开放座位", severity: "hard", detail: "匹配班次在导入时已满或有保留名额。" });
    } else if (usable.length && !usable.some(option => option.seat === "open" && !option.uncertain) &&
      usable.some(option => option.seat === "unknown")) {
      issues.push({ tag: "座位待确认", severity: "unknown", detail: "以 MyTimetable 最新状态为准。" });
    }
    return { options, issues };
  }

  function assess(code, context) {
    const supported = context.viablePlans ?? viablePlan(context);
    const result = evaluate(code, { ...context, supported });
    const { issues, options } = result;
    const pending = new Set(["待完成先修", "条件性可排", "需同步注册"]);
    let status = "eligible";
    if (context.completed.has(code)) status = "completed";
    else if (context.registered.has(code)) status = "registered";
    else if (issues.some(issue => issue.severity === "hard") ||
      (context.planned.has(code) && !supported.has(code))) status = "blocked";
    else if (!options.length || issues.some(issue => issue.severity === "unknown" &&
      !pending.has(issue.tag) && issue.tag !== "部分班次冲突")) status = "unknown";
    else if (issues.some(issue => pending.has(issue.tag))) status = "conditional";
    return { ...result, status };
  }

  function viablePlan(context) {
    const viable = new Map(context.planned);
    for (const [code, section] of context.planned) {
      if (!section || context.completed.has(code) || context.registered.has(code) || context.earlier.has(code)) viable.delete(code);
    }
    // Evaluate each pass against the same plan so results do not depend on entry order.
    for (;;) {
      const proposed = { ...context, planned: viable, supported: viable };
      const blocked = [...viable].filter(([code, section]) => {
        const item = evaluate(code, proposed);
        const chosen = item.options.find(option => option.id === section);
        return !chosen?.available ||
          item.issues.some(issue => issue.severity === "hard");
      });
      if (!blocked.length) return viable;
      for (const [code] of blocked) viable.delete(code);
    }
  }

  // The combined Spring/Summer window overlaps both individual sessions. It
  // cannot supply a prerequisite for either merely because it sorts first.
  function termWindow(name) {
    const match = name.trim().match(/^(?:(fall|winter|spring(?:\s*\/\s*summer)?|summer)\s+(\d{4})|(\d{4})\s+(fall|winter|spring(?:\s*\/\s*summer)?|summer))$/i);
    if (!match) return null;
    const season = (match[1] || match[4]).toLowerCase().replace(/\s/g, "");
    const year = Number(match[2] || match[3]);
    const [start, end] = { winter: [0, 0], spring: [1, 1], summer: [2, 2], "spring/summer": [1, 2], fall: [3, 3] }[season];
    return { start: year * 4 + start, end: year * 4 + end };
  }

  function termContext(profile, { planned, permissions = new Set(), creditConflicts } = {}) {
    const completed = new Set(courseCodes(profile.completed || ""));
    const invalidByTerm = new Map();
    const snapshots = [];
    // Rebuild from the saved plans on every change. Never write inferred courses
    // back into the student's manual "earlier" field or completed transcript.
    for (const [name, term] of Object.entries(profile.terms)) {
      const current = name === profile.current;
      const period = termWindow(name);
      if (!current && !period) continue;
      try {
        const enrolled = registered(term.registered || "");
        const tentative = new Map(current && planned ? planned : Object.entries(term.planned || {}));
        for (const code of enrolled.keys()) tentative.delete(code);
        snapshots.push({
          name, period, completed, permissions, creditConflicts,
          registered: enrolled, planned: tentative,
          earlier: new Set(courseCodes(term.earlier || "")),
          inherited: new Set(), earlierExclusions: new Map(), earlierParts: new Set(),
          concurrentSections: new Map(), concurrentMeetings: [], rules: courseRules(term.rules || ""),
          schedule: schedule(term.sections || ""),
        });
      } catch (error) {
        if (current) throw error;
        // An invalid legacy term must not prevent correcting the open one.
        const pending = Object.keys(term.planned || {});
        if (pending.length) invalidByTerm.set(name, pending);
      }
    }
    snapshots.sort((a, b) => (a.period?.start || 0) - (b.period?.start || 0));
    for (const term of snapshots) {
      for (const other of snapshots) {
        if (term === other || !term.period || !other.period || other.period.start > term.period.end) continue;
        const prior = other.period.end < term.period.start;
        const selected = prior ? new Map([...other.viablePlans, ...other.registered]) : activeSelections(other);
        for (const [code, section] of selected) {
          if (prior && completed.has(code)) continue;
          if (!prior) {
            const detail = other.schedule.get(code)?.find(item => item.id === section) || { id: section, meetings: null };
            term.concurrentSections.set(code, detail);
            // The combined term can see both Spring and Summer versions of the same course.
            term.concurrentMeetings.push([code, detail]);
          } else if (firstHalf(code, section, other.schedule)) {
            if (other.period.end + 1 === term.period.start) term.earlierParts.add(code);
            continue;
          } else if (!term.earlier.has(code)) {
            term.inherited.add(code);
            term.earlier.add(code);
          }
          for (const peer of other.rules.get(code)?.anti || []) {
            if (!term.earlierExclusions.has(peer)) term.earlierExclusions.set(peer, new Set());
            term.earlierExclusions.get(peer).add(code);
          }
        }
      }
      term.viablePlans = viablePlan(term);
      const invalid = [...term.planned.keys()].filter(code =>
        !term.viablePlans.has(code) && !completed.has(code) && !term.registered.has(code));
      if (invalid.length) invalidByTerm.set(term.name, invalid);
    }
    const active = snapshots.find(item => item.name === profile.current);
    return { ...active, invalidByTerm };
  }

  const api = {
    courseCode, courseCodes, undergraduateUnits, schedule, registered, courseRules, reportGroups, courseUnits,
    milestones, summaryCredits, matches, allocate, assess, overlaps, requisites, viablePlan, firstHalf, termContext,
  };
  return api;
})();

if (typeof module !== "undefined") module.exports = plannerEngine;
