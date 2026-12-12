"use strict";

// Pure helpers. No access to browser storage, personal files, or the network.
const degreeProgress = (() => {
  const engine = typeof plannerEngine !== "undefined" ? plannerEngine : require("./engine.js");
  const round = n => Math.round(n * 100) / 100;

  function choices(group, credits) {
    if (Number.isInteger(group.choiceCount) && group.choiceCount > 0) return group.choiceCount;
    if (group.mode === "audit" || group.mode === "cap" || group.any || group.upper ||
        group.levels || group.subjects?.length || group.unverified) return null;
    const codes = [...new Set(group.codes)].filter(code => !group.excluded?.includes(code));
    if (!codes.length) return null;
    const value = credits.get(codes[0]);
    if (!(value > 0) || !codes.every(code => credits.get(code) === value)) return null;
    const count = Math.round(group.units * 100) / Math.round(value * 100);
    return Number.isInteger(count) && count > 0 && count <= codes.length ? count : null;
  }

  function rows(confirmed, projected, credits = new Map(), options = {}) {
    const completed = new Set(options.completed || confirmed.assignments.keys());
    const prospective = new Set([...completed, ...(options.projectedCodes || projected.assignments.keys())]);
    const before = new Map(confirmed.groups.map(group => [group.id, group]));
    return projected.groups.map(group => {
      const initial = before.get(group.id);
      const audit = group.mode === "audit" || group.mode === "cap";
      const zeroCourse = !audit && group.units === 0 && group.codes.length === 1 &&
        (credits.get(group.codes[0]) === 0 || !options.fromReport);
      const assigned = (allocation, pool) => audit || zeroCourse
        ? [...pool].filter(code => engine.matches(group, code) && credits.has(code))
        : [...allocation.assignments].filter(([, id]) => id === group.id).map(([code]) => code);
      // Each allocation is a separate snapshot. Combining their assignments would
      // double-count a course if a later plan moves it between requirement groups.
      const earnedCourses = assigned(confirmed, completed);
      const projectedCourses = assigned(projected, prospective);
      const choiceCount = zeroCourse ? 1 : choices(group, credits);
      const unknown = [...prospective].filter(code => !credits.has(code) && engine.matches(group, code));
      const progress = result => result ? result.earned ?? round(result.units - result.remaining) : 0;
      const satisfied = (result, codes, pool) => Boolean(result && !result.unverified &&
        result.remaining === 0 && result.communicationMet !== false &&
        (choiceCount === null || codes.length >= choiceCount) &&
        (group.mode !== "cap" || !unknown.some(code => pool.has(code))));
      return {
        group, choiceCount, unknown, earnedCourses, projectedCourses,
        earned: progress(initial), projected: progress(group), remaining: group.remaining,
        done: satisfied(initial, earnedCourses, completed),
        projectedDone: satisfied(group, projectedCourses, prospective),
      };
    });
  }

  // Only accept single-line records. Reject broken quoting, mixed delimiters
  // and unsupported fields rather than scanning arbitrary text for course codes.
  function fields(line, separator) {
    const cells = [];
    let value = "", quoted = false, closed = false;
    for (let i = 0; i < line.length; ++i) {
      const char = line[i];
      if (quoted) {
        if (char !== '"') value += char;
        else if (line[i + 1] === '"') { value += '"'; ++i; }
        else { quoted = false; closed = true; }
      } else if (char === separator) {
        cells.push(value.trim());
        value = "";
        closed = false;
      } else if (char === '"' && !closed && !value.trim()) quoted = true;
      else if (char === '"' || (closed && char.trim())) return null;
      else value += char;
    }
    return quoted ? null : cells.concat(value.trim());
  }

  function headerFor(cells) {
    const keys = cells.map(name => name.toLowerCase().replace(/[\s_.-]/g, ""));
    const find = (...labels) => keys.findIndex(key => labels.includes(key));
    const course = find("course", "coursecode", "code", "课号", "课程代码", "cours");
    const subject = find("subject", "department", "dept", "学科");
    const number = find("number", "coursenumber", "catalog", "catalognumber", "catalognbr", "课程编号");
    const status = find("status", "completionstatus", "result", "状态", "statut");
    const grade = find("grade", "finalgrade", "成绩", "note");
    const units = find("units", "credits", "unitsearned", "earnedunits", "学分", "crédits");
    if (course < 0 && (subject < 0 || number < 0)) return null;
    return { course, subject, number, status, grade, units, size: cells.length };
  }

  const pass = /^(?:completed|passed|pass|earned|credit|cr|p|已完成|通过|réussi|terminé)$/i;
  function entry(cells, columns) {
    const { course, subject, number, status, grade, units, size } = columns;
    if (cells.length !== size || (status < 0 && grade < 0)) return null;
    if (status >= 0 && !pass.test(cells[status])) return null;
    if (grade >= 0 && !pass.test(cells[grade]) && !/^[A-D][+-]?$/i.test(cells[grade])) return null;
    const code = engine.courseCode(course >= 0 ? cells[course] : cells[subject] + " " + cells[number]);
    if (units < 0 || !cells[units]) return [code, null];
    if (!/^\d+(?:\.\d{1,2}0*)?$/.test(cells[units])) return null;
    const amount = Number(cells[units]);
    if (!Number.isFinite(amount) || (amount === 0 && engine.undergraduateUnits(code) > 0)) return null;
    return [code, amount];
  }

  // Pass an explicitly completed list of codes or a table with status/grade.
  // Only canonical codes and unit counts leave this helper, never grades or names.
  function preview(text, existingCompleted = "", existingCredits = "") {
    const completed = new Set(engine.courseCodes(existingCompleted));
    const credits = engine.courseUnits(existingCredits);
    const pending = new Map(), duplicates = new Set(), conflicts = new Set();
    const skipped = [], added = [];
    const lines = String(text).replace(/^\uFEFF/, "").split(/\r\n?|\n/);
    const first = lines.findIndex(line => line.trim());
    const separator = ["\t", "|", ";", ","].find(value => lines[first]?.includes(value)) || ",";
    const columns = headerFor(fields(lines[first] || "", separator) || []);

    function accept([code, units]) {
      if (completed.has(code) || pending.has(code)) duplicates.add(code);
      const prior = credits.get(code) ?? pending.get(code);
      if (units !== null && prior != null && units !== prior) conflicts.add(code);
      else pending.set(code, units ?? prior ?? null);
    }

    let insideQuotedField = false;
    for (const [index, line] of lines.entries()) {
      if (!line.trim() || (index === first && columns)) continue;
      try {
        if (columns) {
          // A newline inside a quoted title is not a new transcript row.
          // Reject that full record rather than risk importing an inner line.
          const continuation = insideQuotedField;
          for (const char of line) if (char === '"') insideQuotedField = !insideQuotedField;
          if (continuation || insideQuotedField) {
            skipped.push(index + 1);
            continue;
          }
          const cells = fields(line, separator);
          const record = cells && entry(cells, columns);
          if (record) accept(record);
          else skipped.push(index + 1);
        } else {
          const codes = engine.courseCodes(line);
          if (!codes.length) skipped.push(index + 1);
          for (const code of codes) accept([code, null]);
        }
      } catch {
        skipped.push(index + 1);
      }
    }
    for (const [code, units] of pending) {
      if (conflicts.has(code)) continue;
      if (!completed.has(code)) added.push(code);
      completed.add(code);
      if (units !== null) credits.set(code, units);
    }
    return {
      completed: [...completed].join(", "),
      credits: [...credits].map(([code, units]) => code + " | " + units).join("\n"),
      added, skipped, duplicates: [...duplicates], conflicts: [...conflicts],
    };
  }
  return { rows, preview };
})();

if (typeof module !== "undefined") module.exports = degreeProgress;
