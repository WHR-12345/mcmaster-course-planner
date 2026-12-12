"use strict";

// Read only (no sign-in, student data, form submission, or remote script execution).
// HTML is tokenized as plain text; never attach a fetched document to the panel.
const plannerCalendar = (() => {
  const origin = "https://academiccalendars.romcmaster.ca";
  const snapshots = typeof plannerCalendarIndex !== "undefined" ? plannerCalendarIndex :
    (typeof require === "function" ? require("./calendar-index.js") : {});
  const pdf = {
    2022: "https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf",
    2023: "https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf",
    2024: "https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf",
    2025: "https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf",
    2026: origin + "/mime/media/view/65/14891/ug-book-2026+pdf.pdf",
  };
  // Older editions are available through the Registrar's archive, not necessarily
  // in the live calendar selector. Link them without substituting newer rules.
  const archives = "https://registrar.mcmaster.ca/undergraduate-calendar-overview/";
  const graduateIndex = "https://gs.mcmaster.ca/programs/";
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
    return { year, status, source: origin + "/", programs: [], groups: "", notes: [], offline: false,
      pdfSource: "", method: "none", verified: false, changed: false, clauses: [], pending: [], ...extra };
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
      source: pdf[start], pdfSource: pdf[start], offline: true, method: "snapshot",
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
  async function read(url, refresh = false) {
    const cached = pages.get(url);
    if (cached && (cached.loading || (!refresh && cached.expires > Date.now()))) return cached.result;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const entry = { loading:true, expires: Date.now() + 5 * 60 * 1000 };
    entry.result = (async () => {
      const request = () => (typeof plannerPublicFetch === "function" ? plannerPublicFetch : fetch)(url, {
        credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
        cache: "no-store", signal: controller.signal
      });
      let response = await request();
      // One bounded retry of a pending request, never interact with a challenge.
      if (response.status === 202 && !response.headers?.get("x-amzn-waf-action")) {
        const seconds = Number(response.headers?.get("Retry-After") || 0);
        if (seconds >= 0 && seconds <= 2) {
          await new Promise(resolve => setTimeout(resolve, Math.max(300, 1000 * seconds)));
          response = await request();
        }
      }
      if (response.status !== 200 || (response.url && new URL(response.url).origin !== new URL(url).origin)) throw Error("Unavailable calendar response");
      const raw = await response.text();
      if (!raw.trim() || raw.length > 5000000) throw Error("Unexpected calendar document");
      return clean(raw);
    })();
    // Coalesce overlapping requests from program search and lookup. Failed requests
    // get a short cooldown when users are typing; explicit refresh bypasses it.
    if (pages.size >= 45) pages.delete(pages.keys().next().value);
    pages.set(url, entry);
    try { return await entry.result; }
    catch (err) { entry.expires = Date.now() + 15000; throw err; }
    finally { entry.loading = false; clearTimeout(timer); }
  }
  function listFrom(html, id, type) {
    return links(html, "preview_program.php", id, "poid")
      .filter(item => !/^(?:new courses approved|back to top|add to|print|return to)/i.test(item.name))
      .map(item => program(item.name, type, item.source, item.raw));
  }
  function publicUrl(raw, base, path) {
    try {
      const url = new URL(decode(raw), base);
      if (url.origin === new URL(base).origin && !url.username && !url.password && path.test(url.pathname))
        return url.origin + url.pathname;
    } catch { /* malformed public link */ }
    return "";
  }
  function discoverPdf(html, id, year) {
    for (const [, href, body] of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)) {
      const label = plain(body);
      const date = label.match(/\b\d{4}\s*[-–—/]\s*(?:\d{4}|\d{2})\b/);
      if (!date || cohort(date[0]) !== year || !/(undergraduate|ugrd|\bug\b)/i.test(label) ||
        !/\bcalendar\b/i.test(label) || /dates|sessional|update|supplement|schedule/i.test(label)) continue;
      const source = publicUrl(href, origin, /^\/mime\/media\/view\/\d+\/\d+\/[^/]+\.pdf$/i);
      if (source.startsWith(origin + "/mime/media/view/" + id + "/")) return source;
    }
    return "";
  }
  async function registrarPdf(year, refresh) {
    try {
      const html = await read(archives, refresh);
      for (const [, href, body] of html.matchAll(/<option\b[^>]*?\svalue\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/option\s*>/gi)) {
        if (cohort(plain(body)) !== year) continue;
        const source = publicUrl(href, archives, /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.pdf$/i);
        if (!source) continue;
        // The registrar's selector has historically linked the wrong PDF for
        // one year. Never follow a filename that advertises a different year.
        const advertised = source.split("/").pop().match(/(?:19|20)\d{2}[-_](?:\d{4}|\d{2})(?!\d)/);
        if (!advertised || cohort(advertised[0].replace("_","-")) === year) return source;
      }
    } catch { /* preserve the exact known edition if available */ }
    return "";
  }
  async function graduatePrograms(refresh) {
    const html = await read(graduateIndex, refresh);
    const programs = new Map();
    for (const block of html.split(/<h3\b[^>]*>/i).slice(1)) {
      const name = plain(block.split(/<\/h3\s*>/i)[0]);
      const href = block.match(/<a\b[^>]*\shref\s*=\s*["']([^"']+)["']/i)?.[1];
      if (!name || name.length > 200 || !href) continue;
      const source = publicUrl(href, graduateIndex, /^\/program\/[a-z0-9-]+\/$/i);
      if (!source) continue;
      const badges = [...block.matchAll(/<span\b[^>]*class=["'][^"']*\bbadge\b[^"']*["'][^>]*>(.*?)<\/span>/gis)]
        .map(m => plain(m[1])).filter(text => !!text && text.length <= 45);
      for (const degree of badges.length ? badges : [""]) {
        const label = !degree || name === degree || name.endsWith("(" + degree + ")") ? name : name + " (" + degree + ")";
        const p = program(label, "graduate", source);
        programs.set(p.id, { ...p, referenceOnly: true });
      }
    }
    return [...programs.values()];
  }
  function currentSchoolYear() {
    const parts = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Toronto", month:"numeric", year:"numeric"})
      .formatToParts(Date.now());
    const field = key => Number(parts.find(part=>part.type===key).value);
    return cohort(field("year") - (field("month") < 9 ? 1 : 0));
  }
  async function directory(value, type = "undergraduate", {refresh = false} = {}) {
    const year = cohort(value);
    if (!year || !["undergraduate", "graduate"].includes(type)) return answer(year, "unavailable");
    const fallback = local(year, type);
    if (typeof publishedData !== "undefined" && publishedData.enabled) {
      if (fallback.offline) return fallback;
      return answer(year,"unavailable",{source:type==="graduate"?graduateIndex:archives});
    }
    let source = origin + "/", pdfSource = "", current = false, status = "unavailable";
    try {
      const all = editions(await read(source, refresh)).filter(p => p.type === type);
      if (!all.length) throw Error("No calendar selector");
      const found = all.filter(p => p.year === year);
      if (found.length > 1) return answer(year, "ambiguous");
      if (!found.length) {
        status = all.every(p => p.year < year) ? "unpublished" : "not-found";
        throw Error("Requested edition is not listed");
      }
      current = all.every(p => p.year <= year);
      const { id } = found[0];
      source = origin + "/index.php?catoid=" + id;
      const home = await read(source, refresh);
      if (!sameEdition(home, year, type)) throw Error("Wrong edition");
      if (type === "undergraduate") pdfSource = discoverPdf(home, id, year);
      const nav = links(home, "content.php", id, "navoid");
      const entries = type === "graduate" ? nav.filter(l => /Areas of Study|Programs \(by Degree\)/i.test(l.name)) :
        nav.filter(l => /Programs \(by Degree\)|Programs \(by Faculty\)/i.test(l.name))
          .sort((a,b) => Number(/Degree/i.test(b.name)) - Number(/Degree/i.test(a.name)));
      for (const entry of entries.slice(0, 2)) {
        try {
          const index = await read(entry.source, refresh);
          if (!sameEdition(index, year, type)) continue;
          const programs = listFrom(index, id, type);
          if (programs.length) return answer(year, "ok", { source:entry.source, programs,
            pdfSource: pdfSource || fallback.pdfSource, method:"html", verified:true });
        } catch { /* A faculty index may still be available */ }
      }
    } catch { /* public exact-year sources handled below */ }
    if (type === "graduate") {
      // A calendar outage must not make the undated graduate directory appear
      // historical. Only offer present-year references, never infer a catalog ID.
      const withoutSelector = source === origin + "/" && status === "unavailable" && year === currentSchoolYear();
      if (current || withoutSelector) {
        try {
          const programs = await graduatePrograms(refresh);
          if (programs.length) return answer(year, "ok", { source:withoutSelector ? graduateIndex : source, programs, referenceOnly:true });
        } catch { /* The School's directory is an optional search aid. */ }
      }
      return answer(year, status, { source });
    }
    // Archive publication and the HTML selector may update on different days.
    if (!pdfSource) pdfSource = await registrarPdf(year, refresh);
    if (fallback.offline) return { ...fallback, pdfSource: pdfSource || fallback.pdfSource };
    if (pdfSource) return answer(year, "ok", { source: pdfSource, pdfSource });
    if (status === "not-found" && Number(year.slice(0,4)) < 2022) status = "unavailable";
    if (Number(year.slice(0,4)) < 2022) source = archives;
    return answer(year, status, { source });
  }
  function describe(blocks) {
    const lines = [];
    for (const [kind, units, ...codes] of blocks) {
      if (!Number.isInteger(units) || units <= 0 || units > 300) continue;
      if (kind === "D") lines.push("Degree total | Required | " + units + " | ANY | audit");
      if (kind === "L") lines.push("Level I limit | Required | " + units + " | LEVEL:1 | cap");
      if (kind === "U") lines.push("Upper-level Mathematics or Statistics | Elective | " + units + " | UPPER");
      if (kind === "S") {
        const [subject, low, high] = codes;
        if (/^[A-Z]{2,12}$/.test(subject) && /^[1-9]$/.test(low) && /^[1-9]$/.test(high) && low <= high)
          lines.push(subject + " levels " + low + "–" + high + " | Elective | " + units + " | SUBJECTS:" + subject + "; LEVEL:" + low + "-" + high);
      }
      if (!codes.length || codes.some(code => !/^[A-Z]{2,12} [1-9](?:[A-Z0-9]{2}\d|\d{2})$/.test(code))) continue;
      if (kind === "C") lines.push(units + " units · " + codes[0] + " … | Core | " + units + " | " + codes.join(", "));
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
  const course = /\b[A-Z]{2,12} [1-9](?:[A-Z0-9]{2}\d|\d{2})\b/g;
  const reqTitle = /^(?:Degree |Program |Course |Graduation |Curriculum )?Requirements:?$/i;
  const choose = /^(?:from(?: (?:the )?following(?: courses)?)?|one of(?: the following)?|selected from(?: the following)?)[:.]?$/i;
  const boundary = /^(?:[A-Z][.)] |(?:Degree |Program )?Requirements for|Option |Admission|Course List|Specialization |Stream |Plan |Route |Back to top|Effective (?:Fall|September)|Levels? [IV]+.*(?:20\d{2}|effective|until|starting))/i;
  const extraRule = /\b(?:except|if|unless|excluding|minimum grade|or equivalent|permission|approval|provided|substitute|not completed|instead of)\b/i;
  const facts = line => line.match(course) || [];
  const credits = code => / [1-9][A-Z][A-Z0-9]\d$/.test(code) ? Number(code.match(/\d{1,2}$/)[0]) : 0;
  function bullets(lines, start) {
    const codes = [];
    let i = start, valid = true;
    for (; i < lines.length && /^•/.test(lines[i]); i++) {
      const line = lines[i].slice(1).trim();
      const [first, extra] = facts(line);
      if (!first || !line.startsWith(first) || extra || extraRule.test(line) || /\bor\b/i.test(line)) valid = false;
      else codes.push(first);
    }
    return { end:i, codes, valid:valid && !!codes.length && new Set(codes).size === codes.length };
  }
  function namedLists(lines) {
    const lists = new Map();
    lines.forEach((line,i) => {
      if (!/^[A-Za-z0-9 &/()-]*course list(?: [A-Z])?:?$/i.test(line)) return;
      const key = normalize(line);
      const result = bullets(lines, i + 1);
      lists.set(key, lists.has(key) || !result.valid ? null : result.codes);
    });
    return lists;
  }
  function parseLines(lines, type = "undergraduate") {
    // Require explicit totals. Never infer graduate credit values from course numbers.
    const clauses = [];
    for (const value of lines) {
      if (typeof value !== "string") continue;
      const line = value.replace(/\s+/g," ").trim().replace(/^[●▪·]\s*/,"• ");
      if (/^(?:Back to Top|Print this Page|Add to My Favourites|Powered by .*Catalog|All calendars\b)/i.test(line)) break;
      if (line) clauses.push(line);
    }
    const pending = [], blocks = [];
    const at = clauses.findIndex(line => reqTitle.test(line));
    if (at < 0) return { groups:"", clauses, pending:[...clauses] };
    const lists = namedLists(clauses);
    for (const line of clauses.slice(0,at)) {
      if (/\b(?:must|required|thesis|co-op|placement|permission|GPA|examination|milestone)\b/i.test(line)) pending.push(line);
    }
    for (let i = at + 1; i < clauses.length; i++) {
      const line = clauses[i];
      if (boundary.test(line) || reqTitle.test(line)) {
        // Keep every alternate stream in the text, but don't prompt students
        // to complete its courses as part of the selected set of requirements.
        pending.push(line);
        break;
      }
      const total = line.match(/^(\d+) units? (?:in )?total\b/i);
      if (total) {
        blocks.push(["D", Number(total[1])]);
        const limit = line.match(/no more than (\d+) units? may be Level I\b/i);
        if (limit) blocks.push(["L", Number(limit[1])]);
        if (/\b(?:except|unless|if|at least|minimum|grade)\b/i.test(line)) pending.push(line);
        continue;
      }
      const heading = line.match(/^(\d+) units?(?: (.*?))?[:.]?$/i);
      if (!heading || !+heading[1]) {
        if (!/^LEVELS? [IV]+(?:[-–][IV]+)?(?::\s*\d+ UNITS?)?$/i.test(line)) pending.push(line);
        continue;
      }
      const units = +heading[1];
      let qualifier = heading[2]?.trim() || "";
      const begin = i;
      if (!qualifier && choose.test(clauses[i+1])) qualifier = clauses[++i];
      const choice = choose.test(qualifier);
      let {codes, end, valid} = bullets(clauses, i+1);
      if (end === i+2 && !valid && choice) {
        const key = normalize(clauses[i+1].replace(/^•\s*(the )?/i,""));
        const named = lists.get(key);
        if (named) { codes = named; valid = true; }
      }
      if (end === i+1 && qualifier && !extraRule.test(qualifier)) {
        const inline = facts(qualifier);
        const stripped = qualifier.replace(course,"").replace(/\b(?:or|and|from|one of)\b|[\s,;:()]/gi,"");
        if (inline.length && !stripped && !/\band\b/i.test(qualifier) && new Set(inline).size === inline.length) {
          codes = inline;
          valid = true;
        }
      } else if (qualifier && !choice) valid = false;
      i = end - 1;
      const issue = () => pending.push(...clauses.slice(begin,end));
      if (!valid || units > 300) { issue(); continue; }
      const alternatives = choice || /\b(?:or|from|one of)\b/i.test(qualifier);
      if (type === "graduate") {
        if (codes.length === 1 && !alternatives) blocks.push(["R",units,codes[0]]);
        else issue();
        continue;
      }
      const values = codes.map(credits);
      if (values.some(v => !v || v > 15)) { issue(); continue; }
      const sum = values.reduce((x,y) => x+y,0);
      if (alternatives && sum > units && values.every(v => v <= units)) {
        if (new Set(values).size === 1 && units % values[0] === 0) blocks.push(["O",units,...codes]);
        else if (!/\b(?:one of|or)\b/i.test(qualifier) && new Set(values).size > 1) blocks.push(["C",units,...codes]);
        else issue();
      } else if (sum === units && !/\b(?:one of|or)\b/i.test(qualifier)) {
        codes.forEach((code,n) => blocks.push(["R",values[n],code]));
      } else issue();
    }
    const rows = blocks.map(block => describe([block]));
    if (rows.filter(Boolean).length !== new Set(rows.filter(Boolean)).size || rows.includes("") ||
      blocks.filter(([k]) => k === "D").length > 1) return {groups:"", clauses, pending:[...clauses]};
    return {groups:rows.join("\n"), clauses, pending};
  }
  function parseProgram(html, item) {
    const start = html.match(/<h1\b[^>]*\bid=["']acalog-content["'][^>]*>([\s\S]*?)<\/h1\s*>/i);
    if (!start || normalize(plain(start[1])) !== normalize(item.name)) return null;
    const printable = html.slice(start.index + start[0].length).replace(/\s+/g, " ")
      .replace(/<li\b[^>]*>/gi, "\n• ").replace(/<\/?(?:h[1-6]|p|br|div|tr|ul|ol|li)\b[^>]*>/gi, "\n");
    const lines = printable.split("\n").map(plain).filter(Boolean);
    return parseLines(lines,item.type);
  }
  const review = "Partial extraction only. Check program notes, admission year, alternatives, electives, milestones and exceptions in the linked calendar.";
  function snapshotData(year, item) {
    const start = year.slice(0,4);
    const matches = snapshots[start]?.filter(([name]) => normalize(name) === normalize(item.name)) || [];
    if (matches.length !== 1) return { page:null, blocks:[], metadata:{}, notes:[], pending:[], groups:"" };
    const [[,page,blocks,metadata = {}]] = matches;
    const pending = [];
    if (metadata.omitted) pending.push("Unparsed unit blocks: " + metadata.omitted);
    if (Number.isInteger(metadata.minorUnits) && metadata.minorUnits > 0)
      pending.push("Minor units to verify separately: " + metadata.minorUnits);
    if (metadata.topics?.length) pending.push("Review: " + metadata.topics.join(", "));
    if (metadata.zero?.length) pending.push("Zero-unit courses: " + metadata.zero.join(", "));
    if (blocks.some(([kind]) => kind === "U")) pending.push("Within the upper-level group include a course from the Scientific Communication list. Verify this separately.");
    return { page, blocks, metadata, pending, notes:[review,...pending], groups:describe(blocks) };
  }
  const strings = rows => Array.isArray(rows) ? rows.filter(s => typeof s === "string" && s.trim()) : [];
  async function pdfOrSnapshot(year, item, pdfSource, generic, {readPdf,refresh = false}) {
    if (item.type !== "undergraduate" || !year) return generic;
    const prior = snapshotData(year, item);
    const dated = pdf[year.slice(0,4)];
    const source = pdfSource || dated;
    let extra = {};
    if (typeof readPdf === "function" && source) {
      let result;
      try {
        result = await readPdf({year, type:item.type, name:item.name, source, page:prior.page,
          blocks:prior.blocks, groups:prior.groups, metadata:prior.metadata, refresh});
      } catch { /* the user can still inspect a dated local draft */ }
      if (result) {
        const changed = result.changed === true, verified = result.verified === true;
        const usePrior = !changed && !!prior.page;
        const notes = strings(result.notes), explicit = typeof result.groups === "string";
        const groups = verified && explicit ? result.groups : usePrior ? prior.groups : "";
        const page = Number.isInteger(result.page) && result.page > 0 ? result.page : usePrior ? prior.page : null;
        const pending = [...new Set([...(usePrior ? prior.pending : []), ...strings(result.pending)])];
        extra = {clauses:strings(result.clauses),pending,verified,changed,checkedAt:result.checkedAt};
        if (verified || changed) {
          return answer(year, changed && !groups ? "changed" : "review", { ...extra, method:"pdf", groups, pdfSource:source,
            source:source + (page ? "#page=" + page : ""), notes:[...new Set([review,...(usePrior?prior.notes:[]),...notes])] });
        }
        extra.notes = [...new Set([...prior.notes,...notes])];
        if (!prior.page && (extra.clauses.length || pending.length)) {
          return answer(year,"review",{ ...extra, method:"pdf", source, pdfSource:source });
        }
      }
    }
    if (prior.page && dated) return answer(year, "review", {
      method:"snapshot", offline:true, source:dated + "#page=" + prior.page, pdfSource:source,
      notes:prior.notes, groups:prior.groups, pending:prior.pending, ...extra
    });
    return { ...generic, ...extra };
  }
  async function graduateReference(result, item, match, refresh) {
    // Only the current undated directory gets this fallback. A department
    // may list several levels, streams and calendars on the same page.
    const {year,source} = result;
    const reference = answer(year, "review", { source, referenceOnly:true,
      programSource:match?.source || graduateIndex, notes:[review],
      pending:["The current School of Graduate Studies program directory does not verify your cohort requirements."] });
    if (!match || !match.referenceOnly) return reference;
    const profile = publicUrl(match.source, graduateIndex, /^\/program\/[a-z0-9-]+\/$/i);
    const id = new URL(source).searchParams.get("catoid");
    if (!profile) return reference;
    try {
      const html = await read(profile, refresh);
      const cards = html.split(/<h3\b[^>]*>/i).slice(1)
        .map(block => block.split(/<h2\b/i)[0].split(/<\/h3\s*>/i))
        .filter(([title,body]) => body && normalize(plain(title)) === normalize(item.name));
      if (cards.length !== 1) return reference;
      const body = cards[0][1];
      const types = [...body.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt\s*>\s*<dd\b[^>]*>([\s\S]*?)<\/dd\s*>/gi)]
        .filter(([,key]) => /^(?:Program )?Type:?$/i.test(plain(key))).map(([,key,value]) => plain(value));
      if (types.length === 1 && types[0].length > 0 && types[0].length <= 140) {
        reference.programType = types[0];
        reference.notes.push("Program type (current directory): " + types[0]);
      }
      if (!/^\d+$/.test(id)) return reference;
      const candidates = links(body, "preview_program.php", id, "poid").filter(link => /^View Graduate Calendar$/i.test(link.name));
      if (candidates.length !== 1) return reference;
      reference.source = candidates[0].source;
      const calendar = await read(reference.source, refresh);
      if (!sameEdition(calendar, year, "graduate")) return { ...reference, source };
      const parsed = parseProgram(calendar, item);
      if (!parsed) return { ...reference, source };
      return { ...reference, ...parsed, referenceOnly:false, method:"html", verified:true };
    } catch { return reference; }
  }
  async function lookup(value, item, options = {}) {
    const year = cohort(value);
    if (!year || !item?.name || !["undergraduate", "graduate"].includes(item.type)) return answer(year, "unavailable");
    const result = await directory(year, item.type, options);
    if (result.status !== "ok") return result;
    const matches = result.programs.filter(p => normalize(p.name) === normalize(item.name));
    const fallback = generic => pdfOrSnapshot(year,item,result.pdfSource,generic,options);
    const none = answer(year, "not-found", { source:result.source, pdfSource:result.pdfSource, offline:result.offline });
    if (matches.length > 1) return answer(year, "ambiguous", { programs:matches, source:result.source });
    if (result.referenceOnly) return graduateReference(result, item, matches[0], options.refresh);
    if (!matches.length || result.offline) return fallback(none);
    const source = matches[0].source;
    try {
      const html = await read(source, options.refresh);
      if (!sameEdition(html, year, item.type)) throw Error("Wrong program calendar");
      const parsed = parseProgram(html, item);
      if (!parsed) throw Error("Wrong program title");
      const selected = answer(year, "review", { source, method:"html", verified:true, ...parsed, notes:[review], pdfSource:result.pdfSource });
      if (parsed.groups || parsed.clauses.length) return selected;
      return fallback(selected);
    } catch {
      return fallback(answer(year, "unavailable", { source, pdfSource:result.pdfSource }));
    }
  }
  return { local, directory, lookup, parseLines };
})();
if (typeof module !== "undefined") module.exports = plannerCalendar;
