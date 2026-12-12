"use strict";

// Review excerpts only. Conditions can include GPA, Level, exclusions,
// exceptions and future editions. Never feed raw prose into the rule engine.
const plannerCourseOnline = (() => {
  const indexes = new WeakMap();
  const heading = /^([A-Z]{2,12} [1-9][A-Z0-9]{2}\d)\*?(?:\s*A\s*\/\s*B(?:\s*S)?\*?)?\s*[-–—]\s*\S/;
  const empty = source => ({status: "unavailable", source, prerequisites: [], corequisites: [],
    antirequisites: [], notes: []});
  const compact = text => text.replace(/\s+/g, " ").trim();

  async function index(scope) {
    // Derive the section from the current document's own table of contents.
    // Printed numbers may be offset by the cover or an inserted title page.
    let first, last;
    for (let n = 1; n <= Math.min(scope.numPages, 10); n++) {
      const rows = await scope.page(n);
      const pageNumber = pattern => rows.map(row => compact(row.text).match(pattern)).find(Boolean)?.[1];
      first = Number(pageNumber(/^Course Listings[ .…]+(\d+)$/i));
      last = Number(pageNumber(/^Aid & Awards[ .…]+(\d+)$/i));
      if (first && last > first && last <= scope.numPages) break;
    }
    if (!first || !(last > first && last <= scope.numPages) || last - first > 600) return new Map();
    const found = new Map();
    for (let n = Math.max(1, first - 2); n <= Math.min(scope.numPages, last + 3); n++) {
      const rows = await scope.page(n);
      rows.forEach((row, i) => {
        if (!row.heading) return;
        const code = compact(row.text).match(heading)?.[1];
        if (code) found.set(code, found.has(code) ? null : {n, i});
      });
      if (n % 20 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    return found;
  }

  function excerpts(lines, source, code) {
    const result = {...empty(source), status: "review"};
    let key;
    for (const row of lines) {
      const text = compact(row.text);
      if (!text) continue;
      if (row.heading || heading.test(text)) break;
      const label = text.match(/^(pre|co|anti)[ -]?requisites?(?:\(s\))?\s*([^:]*):\s*(.*)$/i);
      let value = text;
      if (label) {
        // Keep alternate effective dates in context, separate from current rules.
        if (label[2].trim()) key = "notes";
        else {
          key = label[1].toLowerCase() + "requisites";
          value = label[3];
        }
      } else if (/^Not open to students with credit\b/i.test(text)) key = "antirequisites";
      else if (text.startsWith(code + " ") ||
        /^(?:Not open to|Notes?\b|Cross[- ]list|Also offered|Restrictions?\b|Not offered|Effective\b|Students\b|It is\b|This course\b|Registration priority\b|Recommended\b|During\b)/i.test(text) ||
        (key === "antirequisites" && result.antirequisites.at(-1).endsWith("."))) key = "notes";
      else {
        if (key) {
          const list = result[key];
          list[list.length - 1] = compact(list.at(-1) + " " + text);
        }
        continue;
      }
      result[key].push(value);
    }
    for (const group of ["prerequisites", "corequisites", "antirequisites", "notes"]) {
      result[group] = result[group].filter(Boolean);
    }
    return result;
  }

  async function lookup(config, rawCode) {
    const source = config?.source?.split("#")[0] || "";
    const code = compact(String(rawCode)).toUpperCase().replace(/^([A-Z]+)(\d)/, "$1 $2");
    if (!/^[A-Z]{2,12} [1-9][A-Z0-9]{2}\d$/.test(code) ||
        config?.type !== "undergraduate" || !/^20\d\d-20\d\d$/.test(config.year) ||
        Number(config.year.slice(5)) !== Number(config.year.slice(0, 4)) + 1) return empty("");
    try {
      const url = onlineCalendarPDF.official(source);
      const scope = await onlineCalendarPDF.pages({...config, source: url});
      if (!scope) return empty(url);
      if (!indexes.has(scope.page)) indexes.set(scope.page, index(scope));
      const match = (await indexes.get(scope.page)).get(code);
      if (!match) return empty(url);
      const {n, i} = match;
      const rows = (await scope.page(n)).slice(i + 1);
      // A wrapped course title stays in heading style. Skip only its continuation.
      while (rows[0]?.heading && !heading.test(compact(rows[0].text))) rows.shift();
      if (!rows.some(row => row.heading) && n < scope.numPages) rows.push(...await scope.page(n + 1));
      return excerpts(rows, url + "#page=" + n, code);
    } catch {
      return empty("");
    }
  }

  return { lookup };
})();
if (typeof module !== "undefined") module.exports = plannerCourseOnline;
