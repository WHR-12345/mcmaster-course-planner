"use strict";

// Read only (no sign-in, student data, form submission, or remote script execution).
// HTML is tokenized as plain text; never attach a fetched document to the panel.
const plannerCalendar = (() => {
  const origin = "https://academiccalendars.romcmaster.ca";
  const snapshots = typeof plannerCalendarIndex !== "undefined" ? plannerCalendarIndex :
    (typeof require === "function" ? require("./calendar-index.js") : {});
  const pdf = {
    2024: "https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf",
    2025: "https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf",
    2026: origin + "/mime/media/view/65/14891/ug-book-2026+pdf.pdf",
  };
  // Older editions are available through the Registrar's archive, not necessarily
  // in the live calendar selector. Link them without substituting newer rules.
  const archives = "https://registrar.mcmaster.ca/undergraduate-calendar-overview/";
  const pages = new Map();
  const localEditions = new Map();
  const normalize = name => String(name).normalize("NFKD").toLowerCase()
    .replace(/&/g, "and").replace(/\bhonou?rs?\b/g, "honours").replace(/[^a-z0-9]/g, "");
  function cohort(value) {
    const m = String(value).trim().match(/^(\d{4})(?:\s*[-–—/]\s*(\d{2}|\d{4}))?$/);
    if (!m) return "";
    const next = String(+m[1] + 1);
    return m[2] && next.slice(-m[2].length) !== m[2] ? "" : m[1] + "-" + next;
  }
  function answer(year, status, extra = {}) {
    return { year, status, source: origin + "/", programs: [], groups: "", notes: [], offline: false, ...extra };
  }
  function program(name, type, source, rawId) {
    const known = typeof mathStatsProgram !== "undefined" &&
      mathStatsProgram.programs.find(p => p.type === type && p.name.toLowerCase() === name.toLowerCase());
    const id = known?.id || (type === "graduate" ? "sgs:" : "ug:") + name;
    return { id, name, type, source, ...(rawId ? { calendarId: rawId } : {}) };
  }
  function local(value, type = "undergraduate") {
    const year = cohort(value), start = year.slice(0, 4);
    if (type !== "undergraduate" || !snapshots[start]?.length || !pdf[start]) return answer(year, "unavailable");
    if (!localEditions.has(year)) localEditions.set(year, answer(year, "ok", {
      source: pdf[start], offline: true,
      programs: snapshots[start].map(([name, page]) => program(name, type, pdf[start] + "#page=" + page))
    }));
    return localEditions.get(year);
  }
  const decode = value => value.replace(/&(#x[\da-f]+|#\d+|amp|nbsp|quot|apos|ndash|mdash|rsquo|lt|gt);/gi,
    (all, key) => {
      const entities = { amp: "&", nbsp: " ", quot: '"', apos: "'", ndash: "–", mdash: "—", rsquo: "’", lt: "<", gt: ">" };
      if (key[0] !== "#") return entities[key.toLowerCase()];
      const n = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : " ";
    });
  const clean = html => html.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const plain = html => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  function links(html, path, id, field) {
    const items = new Map();
    for (const [, href, body] of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)) {
      let url;
      try { url = new URL(decode(href), origin); } catch { continue; }
      const raw = url.searchParams.get(field);
      if (url.origin !== origin || url.pathname !== "/" + path || url.searchParams.get("catoid") !== id || !/^\d+$/.test(raw)) continue;
      const name = plain(body);
      // Rebuild safe URLs from identifiers rather than following document-controlled links.
      if (name && name.length <= 260 && !items.has(raw))
        items.set(raw, { name, source: origin + "/" + path + "?catoid=" + id + "&" + field + "=" + raw, raw });
    }
    return [...items.values()];
  }
  function editions(html) {
    const values = [];
    for (const [, id, body] of html.matchAll(/<option\b[^>]*?\svalue\s*=\s*["']?(\d+)\b[^>]*>([\s\S]*?)<\/option\s*>/gi)) {
      const m = plain(body).match(/^(Undergraduate|School of Graduate Studies|Graduate(?: Studies)?) Calendar,?\s+(\d{4}\s*[-–—/]\s*\d{4})\b/i);
      if (m && cohort(m[2])) values.push({ id, year: cohort(m[2]), type: /^undergraduate/i.test(m[1]) ? "undergraduate" : "graduate" });
    }
    return values;
  }
  function sameEdition(html, year, type) {
    const title = html.match(/<span\b[^>]*\bid=["']acalog-catalog-name["'][^>]*>([\s\S]*?)<\/span\s*>/i)?.[1];
    return !!title && editions('<option value="1">' + title + "</option>").some(p => p.year === year && p.type === type);
  }
  async function read(url) {
    const cached = pages.get(url);
    if (cached && cached.expires > Date.now()) return cached.result;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const result = (async () => {
      const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: controller.signal });
      if (response.status !== 200 || (response.url && new URL(response.url).origin !== origin)) throw Error("Unavailable calendar response");
      const raw = await response.text();
      if (!raw.trim() || raw.length > 5000000) throw Error("Unexpected calendar document");
      return clean(raw);
    })();
    pages.set(url, { result, expires: Date.now() + 5 * 60 * 1000 });
    try { return await result; }
    catch (err) { pages.delete(url); throw err; }
    finally { clearTimeout(timer); }
  }
  function listFrom(html, id, type) {
    return links(html, "preview_program.php", id, "poid")
      .filter(item => !/^(?:new courses approved|back to top|add to|print|return to)/i.test(item.name))
      .map(item => program(item.name, type, item.source, item.raw));
  }
  async function directory(value, type = "undergraduate") {
    const year = cohort(value);
    if (!year || !["undergraduate", "graduate"].includes(type)) return answer(year, "unavailable");
    const fallback = local(year, type);
    const historical = type === "undergraduate" && Number(year.slice(0,4)) < 2024;
    let source = origin + "/";
    try {
      const all = editions(await read(source)).filter(p => p.type === type);
      if (!all.length) throw Error("No calendar selector");
      const found = all.find(p => p.year === year);
      if (!found) {
        if (fallback.offline) return fallback;
        if (historical) return answer(year, "unavailable", { source: archives });
        return answer(year, all.every(p => p.year < year) ? "unpublished" : "not-found");
      }
      const { id } = found;
      source = origin + "/index.php?catoid=" + id;
      const home = await read(source);
      if (!sameEdition(home, year, type)) throw Error("Wrong edition");
      const nav = links(home, "content.php", id, "navoid");
      const entry = type === "graduate" ? nav.find(l => /Areas of Study|Programs \(by Degree\)/i.test(l.name)) :
        nav.find(l => /Programs \(by Degree\)/i.test(l.name)) || nav.find(l => /Programs \(by Faculty\)/i.test(l.name));
      if (!entry) throw Error("No directory");
      source = entry.source;
      const index = await read(source);
      if (!sameEdition(index, year, type)) throw Error("Wrong directory");
      const programs = listFrom(index, id, type);
      if (!programs.length) throw Error("Missing direct program links");
      return answer(year, "ok", { source, programs });
    } catch {
      return fallback.offline ? fallback : answer(year, "unavailable", { source: historical ? archives : source });
    }
  }
  function describe(blocks) {
    const lines = [];
    for (const [kind, units, ...codes] of blocks) {
      if (!Number.isInteger(units) || units <= 0 || units > 300) continue;
      if (kind === "D") lines.push("Degree total | Required | " + units + " | ANY | audit");
      if (kind === "L") lines.push("Level I limit | Required | " + units + " | LEVEL:1 | cap");
      if (kind === "U") lines.push("Upper-level Mathematics or Statistics | Elective | " + units + " | UPPER");
      if (!codes.length || codes.some(code => !/^[A-Z]{2,12} [1-9][A-Z][A-Z0-9]\d$/.test(code))) continue;
      if (kind === "R") lines.push(codes[0] + " | Required | " + units + " | " + codes[0]);
      if (kind !== "O") continue;
      const credits = new Set(codes.map(code => Number(code.match(/\d{1,2}$/)[0])));
      if (credits.size !== 1) continue;
      const count = units / [...credits][0];
      if (!Number.isInteger(count) || count < 1 || count >= codes.length) continue;
      const label = count === 1 ? "One of" : count + " of " + codes.length;
      const type = count === 1 && codes.length <= 5 ? "Required" : "Core";
      lines.push(label + " · " + codes[0] + " … | " + type + " | " + units + " | " + codes.join(", "));
    }
    return [...new Set(lines)].join("\n");
  }
  function parseProgram(html, item) {
    const start = html.match(/<h1\b[^>]*\bid=["']acalog-content["'][^>]*>([\s\S]*?)<\/h1\s*>/i);
    if (!start || normalize(plain(start[1])) !== normalize(item.name)) return "";
    const printable = html.slice(start.index + start[0].length).replace(/\s+/g, " ")
      .replace(/<li\b[^>]*>/gi, "\n• ").replace(/<\/?(?:h[1-6]|p|br|div|tr|ul|ol|li)\b[^>]*>/gi, "\n");
    const lines = printable.split("\n").map(plain).filter(Boolean);
    const at = lines.findIndex(line => /^(?:Degree |Program )?Requirements:?$/i.test(line));
    if (at < 0) return "";
    const blocks = [];
    for (let i = at + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^(?:[A-Z][.)] |Requirements for|Option |Admission|Course List|Specialization |Stream |Plan |Route |Back to top|Effective (?:Fall|September)|Levels? [IV]+.*(?:20\d{2}|effective|until|starting))/i.test(line)) break;
      const total = line.match(/^(\d+) units total\b/i);
      if (total) {
        blocks.push(["D", +total[1]]);
        const cap = line.match(/no more than (\d+) units may be Level I\b/i);
        if (cap) blocks.push(["L", +cap[1]]);
      }
      const heading = line.match(/^(\d+) units?(?: (from))?:?$/i);
      if (!heading) continue;
      const units = +heading[1], codes = [];
      let choice = !!heading[2], valid = true;
      if (/^from:?$/i.test(lines[i + 1])) { i++; choice = true; }
      while (lines[i + 1]?.startsWith("•")) {
        const bullet = lines[++i];
        const m = bullet.match(/^•\s*([A-Z]{2,12} [1-9][A-Z][A-Z0-9]\d)\b/);
        if (!m || /\b(?:or|except|if|unless)\b/i.test(bullet) || bullet.match(/[A-Z]{2,12} [1-9][A-Z][A-Z0-9]\d\b/g)?.length !== 1) valid = false;
        else codes.push(m[1]);
      }
      if (!valid || !codes.length || new Set(codes).size !== codes.length) continue;
      const values = codes.map(c => Number(c.match(/\d{1,2}$/)[0]));
      if (values.some(v => v === 0 || v > 15)) continue;
      if (choice) blocks.push(["O", units, ...codes]);
      else if (values.reduce((x, y) => x + y, 0) === units) codes.forEach((code, n) => blocks.push(["R", values[n], code]));
    }
    return describe(blocks);
  }
  const review = "Partial extraction only. Check program notes, admission year, alternatives, electives, milestones and exceptions in the linked calendar.";
  function fromPDF(year, item, generic) {
    if (item.type !== "undergraduate" || !year) return generic;
    const start = year.slice(0, 4);
    const matches = snapshots[start]?.filter(([name]) => normalize(name) === normalize(item.name)) || [];
    if (matches.length !== 1) return generic;
    const [[, page, blocks]] = matches;
    const notes = [review];
    if (blocks.some(([kind]) => kind === "U")) notes.push("Within the upper-level group include a course from the Scientific Communication list. Verify this separately.");
    return answer(year, "review", { groups: describe(blocks), offline: true, notes, source: pdf[start] + "#page=" + page });
  }
  async function lookup(value, item) {
    const year = cohort(value);
    if (!year || !item?.name || !["undergraduate", "graduate"].includes(item.type)) return answer(year, "unavailable");
    const result = await directory(year, item.type);
    if (result.status !== "ok") return result;
    const matches = result.programs.filter(p => normalize(p.name) === normalize(item.name));
    const none = answer(year, "not-found", { source: result.source, offline: result.offline });
    if (matches.length > 1) return answer(year, "ambiguous", { programs: matches, source: result.source });
    if (!matches.length || result.offline) return fromPDF(year, item, none);
    const source = matches[0].source;
    try {
      const html = await read(source);
      if (!sameEdition(html, year, item.type)) throw Error("Wrong program calendar");
      const groups = parseProgram(html, item);
      if (!groups) return fromPDF(year, item, answer(year, "review", { source, notes: [review] }));
      return answer(year, "review", { source, groups, notes: [review] });
    } catch {
      return fromPDF(year, item, answer(year, "unavailable", { source }));
    }
  }
  return { local, directory, lookup };
})();
if (typeof module !== "undefined") module.exports = plannerCalendar;
