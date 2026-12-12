"use strict";

const plannerState = (() => {
  const strings = (source, fields) => Object.fromEntries(fields.map(key =>
    [key, typeof source?.[key] === "string" ? source[key] : ""]));
  const object = value => value && typeof value === "object" && !Array.isArray(value);
  const termFields = ["registered", "earlier", "sections", "rules", "captured", "source"];

  function normalizeTerm(value) {
    const match = String(value).trim().match(/^(?:(fall|winter|spring(?:\s*\/\s*summer)?|summer)\s+(\d{4})|(\d{4})\s+(fall|winter|spring(?:\s*\/\s*summer)?|summer))$/i);
    if (!match) return "";
    const season = (match[1] || match[4]).toLowerCase().replace(/\s/g, "");
    return `${{ fall: "Fall", winter: "Winter", spring: "Spring", summer: "Summer", "spring/summer": "Spring/Summer" }[season]} ${match[2] || match[3]}`;
  }

  function academicYear(term) {
    const name = normalizeTerm(term);
    if (!name) return "";
    const first = Number(name.slice(-4)) - (name.startsWith("Fall") ? 0 : 1);
    return `${first}-${first + 1}`;
  }

  function datedSectionsOutsideAcademicYear(term, schedule) {
    const year = academicYear(term);
    if (!year) return [];
    const [first, last] = year.split("-");
    return [...schedule].filter(([, sections]) => sections.some(({ dates }) =>
      dates && (dates[1] < `${first}-09-01` || dates[0] > `${last}-08-31`))).map(([code]) => code);
  }

  function datedSectionsOutsideTerm(term, schedule) {
    const canonical = normalizeTerm(term);
    if (!canonical) return [];
    const year = canonical.slice(-4);
    const ranges = { Winter:["01","04"], Spring:["05","06"], Summer:["07","08"],
      "Spring/Summer":["05","08"], Fall:["09","12"] };
    const [start,end] = ranges[canonical.slice(0,-5)];
    // Warn about unusual dates instead of rejecting special sessions.
    return [...schedule].filter(([,rows])=>rows.some(({dates})=>dates &&
      (dates[1].slice(0,7) < year+"-"+start || dates[0].slice(0,7) > year+"-"+end))).map(([code])=>code);
  }

  function cohortYear(value) {
    const year = String(value).trim().match(/^(\d{4})\s*[-–—/]\s*(\d{2}|\d{4})$/);
    if (!year) return "";
    const next = Number(year[1]) + 1;
    return year[2] === String(next).slice(-year[2].length) ? `${year[1]}-${next}` : "";
  }

  function standardTerm(today = new Date()) {
    const month = today.getMonth();
    return `${month >= 8 ? "Fall" : month >= 4 ? "Spring/Summer" : "Winter"} ${today.getFullYear()}`;
  }

  function emptyTerm(record) {
    const degreeOptions = Array.isArray(record?.degreeOptions) ? [...new Set(record.degreeOptions)].filter(code =>
      typeof code === "string" && /^[A-Z]{2,12} (?:[1-9][A-Z0-9]{2}\d|[1-9]\d{2})$/.test(code)) : [];
    return { ...strings(record, termFields), degreeOptions, planned: Object.fromEntries(
      Object.entries(object(record?.planned) ? record.planned : {}).filter(([, value]) => typeof value === "string")) };
  }

  function restorePersonal(record, defaultTerm, archiveModes) {
    const terms = Object.create(null);
    for (const [key, term] of Object.entries(object(record?.terms) ? record.terms : {})) {
      if (!key.trim() || ["__proto__", "constructor", "prototype"].includes(key) || !object(term)) continue;
      const canonical = normalizeTerm(key);
      const name = canonical && canonical !== key && Object.hasOwn(record.terms, canonical) ? key : canonical || key;
      terms[name] = emptyTerm(term);
    }
    const keys = Object.keys(terms);
    const requested = Object.hasOwn(terms, record?.current) ? record.current : normalizeTerm(record?.current);
    const current = Object.hasOwn(terms, requested) ? requested : keys[0] || defaultTerm;
    if (!keys.length) terms[current] = emptyTerm();
    const text = strings(record, ["version", "cohort", "groups", "completed", "credits", "milestones"]);
    const legacyYear = text.version.match(/\b\d{4}\s*[-–—/]\s*(?:\d{4}|\d{2})\b/);
    return { ...text, cohort: cohortYear(text.cohort) || cohortYear(legacyYear?.[0] || ""),
      mode: archiveModes.has(record?.mode) ? record.mode : "report", current, terms };
  }

  return { normalizeTerm, academicYear, cohortYear, standardTerm, emptyTerm, restorePersonal, datedSectionsOutsideAcademicYear, datedSectionsOutsideTerm };
})();

if (typeof module !== "undefined") module.exports = plannerState;
