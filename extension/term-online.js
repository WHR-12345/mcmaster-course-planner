"use strict";

// Only fetch the same public, university-wide page for every visitor. Do not
// send the selected program, dates, courses, schedule, cookies or student ID.
const plannerTermOnline = (() => {
  const source = "https://registrar.mcmaster.ca/dates-and-deadlines/";
  const months = "January February March April May June July August September October November December".split(" ");
  const days = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
  const compact = raw => raw.replace(/<[^>]*>/g, " ")
    .replace(/&(?:#(?:160|8239|x(?:a0|202f))|nbsp|thinsp);/gi, " ")
    .replace(/&(?:#(?:8211|8212|x201[34])|ndash|mdash);/gi, "-")
    .replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();

  function date(value, year) {
    // Clinical-placement exceptions and similar notes follow the main date.
    // Never search later in a cell for a date if the main value is unavailable.
    const match = (value || "").match(/^(?:([A-Za-z]+),?\s+)?([A-Za-z]+)\s+(\d{1,2})\b(?:,?\s+(\d{4}))?/);
    if (!match || (match[4] && +match[4] !== year)) return "";
    const month = months.indexOf(match[2]);
    const d = new Date(Date.UTC(year, month, +match[3]));
    if (month < 0 || d.getUTCMonth() !== month || (match[1] && days[d.getUTCDay()] !== match[1])) return "";
    return d.toISOString().slice(0, 10);
  }

  function readTable(heading, table, periods, releases) {
    const fall = heading.match(/^Fall\s*\/\s*Winter(?: term)? (20\d{2})\s*-\s*((?:20)?\d{2})$/i);
    const spring = heading.match(/^Spring\s*\/\s*Summer(?: term)? (20\d{2})$/i);
    if (!fall && !spring) return;
    const year = +(fall || spring)[1];
    if (fall && !String(year + 1).endsWith(fall[2])) return;
    const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(row =>
      [...row[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].map(cell => compact(cell[2])));
    const labels = rows.shift();
    if (!labels) return;
    const key = (fall ? "FW" : "SS") + year;
    const eventYear = labels[0]?.match(/^Date\s*\((20\d{2})\)$/i);
    if (eventYear && +eventYear[1] === year) {
      const published = rows.find(r => /master course timetable available|class search on my\s*timetable/i.test(r[1]));
      if (published) releases.set(key, date(published[0], year));
      return;
    }
    const starts = rows.find(r => /^Classes begin$/i.test(r[0]));
    const ends = rows.find(r => /^Classes end$/i.test(r[0]));
    const changes = rows.find(r => /^Last day for enrolment and course changes/i.test(r[0]));
    if (!starts || !ends || starts.length !== labels.length || ends.length !== labels.length) return;
    // Identify columns by label, not position. Do not treat Intersession or a
    // multi-term Fall/Winter entry as an ordinary three-month session.
    const sessions = fall
      ? [[/^Fall Term\b/i, "Fall", year], [/^Winter Term\b/i, "Winter", year + 1]]
      : [[/^Spring Session\b/i, "Spring", year], [/^Summer Session\b/i, "Summer", year],
        [/^Full[- ]Term Courses\b/i, "Spring/Summer", year]];
    for (const [pattern, name, actualYear] of sessions) {
      const column = labels.findIndex(label => pattern.test(label));
      if (column < 1) continue;
      const start = date(starts[column], actualYear), end = date(ends[column], actualYear);
      if (!start || !end || start >= end) continue;
      const deadline = changes?.length === labels.length ? date(changes[column], actualYear) : "";
      const term = name + " " + actualYear;
      const entry = { term, start, end, deadline: deadline <= end ? deadline : "", key };
      const previous = periods.get(term);
      if (previous === null || (previous &&
          (previous.start !== start || previous.end !== end || previous.deadline !== entry.deadline))) {
        periods.set(term, null);
      } else periods.set(term, entry);
    }
  }

  function parse(html) {
    const periods = new Map(), releases = new Map();
    const text = html.replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
    let heading = "";
    for (const [, tag, content] of text.matchAll(/<(h[1-6]|table)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
      if (tag.toLowerCase() !== "table") {
        heading = compact(content);
      } else {
        readTable(heading, content, periods, releases);
        heading = "";
      }
    }
    return [...periods.values()].filter(Boolean).map(({ key, ...entry }) =>
      ({ ...entry, timetable: releases.get(key) || "" }))
      .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  }

  let pending, last;
  async function download(force) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      if (typeof publishedData !== "undefined" && publishedData.enabled) {
        last=await publishedData.dates(force,source);
        return last;
      }
      const response = await (typeof plannerPublicFetch === "function" ? plannerPublicFetch : fetch)(source, { credentials: "omit", referrerPolicy: "no-referrer",
        redirect: "error", cache: "no-store", signal: controller.signal });
      if (response.status !== 200 || (response.url && response.url !== source)) throw Error("Unavailable");
      const body = await response.text();
      if (body.length > 2_000_000) throw Error("Unexpected format");
      const terms = parse(body);
      if (!terms.length) throw Error("Unverified dates");
      last = { status: "ok", source, terms, checkedAt: new Date().toISOString() };
      return last;
    } catch {
      last = undefined;
      return { status: "unavailable", source, terms: [], checkedAt: new Date().toISOString() };
    } finally { clearTimeout(timer); }
  }

  async function refresh({ force = false } = {}) {
    if (pending) return pending;
    if (!force && last && Date.now() - Date.parse(last.checkedAt) < 10 * 60 * 1000) return last;
    pending = download(force).finally(() => { pending = undefined; });
    return pending;
  }
  return { source, parse, refresh };
})();

if (typeof module !== "undefined") module.exports = plannerTermOnline;
