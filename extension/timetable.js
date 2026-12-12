"use strict";

// Executed in the active tab's isolated extension context during an explicit import.
function readDisplayedGuestSchedule() {
  if (location.protocol !== "https:" || location.hostname !== "mytimetable.mcmaster.ca" ||
      (location.port && location.port !== "443") || location.pathname !== "/criteria.jsp") return null;
  const visible = element => element.getClientRects().length &&
    (element.checkVisibility?.({ checkVisibilityCSS: true, checkOpacity: true }) ?? true);
  const text = element => element.innerText.replace(/[\u00a0\u202f]/g, " ").replace(/\r\n?/g, "\n").trim();
  const buttons = [...document.querySelectorAll("button")].filter(visible).map(text);
  if (!buttons.some(label => /^SIGN IN$/i.test(label)) || buttons.some(label => /^SIGN OUT$/i.test(label))) return null;

  const monthNumbers = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const formatDate = (year, month, day) => {
    const number = monthNumbers.indexOf(month);
    if (number < 0) return "";
    const value = Date.UTC(Number(year), number, Number(day));
    return new Date(value).getUTCMonth() === number ? new Date(value).toISOString().slice(0, 10) : "";
  };
  const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const toClock = (hour, minute, half) => {
    const time = Number(hour);
    if (time < 1 || time > 12 || Number(minute) > 59) return "";
    return String(time % 12 + (half.toUpperCase() === "PM" ? 12 : 0)).padStart(2, "0") + ":" + minute;
  };
  const rows = new Map();
  let term = "";
  let skipped = 0;
  const headings = document.querySelectorAll("#legend_box h4.course_title");
  for (const heading of headings) {
    if (!visible(heading)) continue;
    // A/B suffixes identify the part offered in this term, while the planner uses the full course code.
    const label = text(heading).toUpperCase().replace(/\s+/g, " ");
    const yearPart = label.match(/\d\s*([AB])$/)?.[1];
    const code = label.replace(/(\d) ?(?:A\s*\/\s*B|[AB])$/, "$1");
    const legend = heading.closest(".course_cell_legend");
    const parts = [...(legend?.querySelectorAll(".vsbselectionnew") || [])].filter(visible);
    if (!/^[A-Z]{2,12} (?:[1-9][A-Z0-9]{2}\d|[1-9]\d{2})$/.test(code) || parts.length !== 1) {
      skipped++;
      continue;
    }
    const partText = text(parts[0]);
    const components = partText.split("\n")[0].split(/\s+[-–—]\s+/).map(part =>
      part.trim().match(/^[A-Z]{2,4}\s+([A-Z][A-Z\d]*\d[A-Z\d]*)$/i)?.[1].toUpperCase());
    const header = text(heading.parentElement);
    const termMatch = header.match(/\b(20\d{2})\s+(Winter|Fall|Spring(?:\s*\/\s*Summer)?|Summer):[ \t]*([A-Z][a-z]{2}) (\d{1,2})\s*[-–—]\s*([A-Z][a-z]{2}) (\d{1,2})/);
    if (!components.every(Boolean) || !termMatch) {
      skipped++;
      continue;
    }
    const [, year, name, fromMonth, fromDay, toMonth, toDay] = termMatch;
    const from = formatDate(year, fromMonth, fromDay);
    const to = formatDate(year, toMonth, toDay);
    if (!from || !to || from > to) {
      skipped++;
      continue;
    }
    const candidateTerm = name.replace(/\s+/g, "") + " " + year;
    if (term && term !== candidateTerm) return null;
    term = candidateTerm;

    const times = [...header.matchAll(/^([A-Za-z, ]+?)[ \t]*:[ \t]*(\d{1,2}):(\d{2})\s*(AM|PM)[ \t]*(?:to|[-–—])[ \t]*(\d{1,2}):(\d{2})\s*(AM|PM)[ \t]*$/gim)];
    const slots = times.map(([, day, startH, startM, startHalf, endH, endM, endHalf]) => {
      const days = day.trim().toLowerCase().split(/[ ,]+/).map(short =>
        weekdays.find(name => name.toLowerCase() === short || name.toLowerCase().slice(0, 3) === short)?.slice(0, 3));
      const start = toClock(startH, startM, startHalf);
      const end = toClock(endH, endM, endHalf);
      return days.every(Boolean) && start && end && start < end ? days.join(", ") + " " + start + "-" + end : "";
    });
    const pending = /\b(?:TBA|Time to be announced|Time to be determined)\b/i.test(header);
    const asynchronous = header.split("\n").filter(line => /^(?:Online\s*[-–]\s*)?Asynchronous$/i.test(line.trim())).length;
    const known = slots.filter(Boolean);
    const incomplete = pending || known.length !== slots.length ||
      known.length + asynchronous < components.length;
    // Keep every readable time, including when another component has no time yet.
    // A partially known bundle must not erase an already established clash.
    const hours = !known.length ? (incomplete ? "TBA" : "ASYNC")
      : [...known, ...Array(asynchronous).fill("ASYNC"), ...(incomplete ? ["TBA"] : [])].join("; ");
    const seats = [...partText.matchAll(/Seats:\s*([^\n]+)/gi)].map(match => match[1].trim().toLowerCase());
    const status = seats.some(seat => /\b(?:full|closed)\b/.test(seat)) ? "full"
      : seats.some(seat => /\breserved\b/.test(seat)) ? "reserved"
        : seats.length === components.length && seats.every(seat => seat === "available") ? "open" : "unknown";
    const bundle = components.join("+");
    const key = code + "|" + bundle;
    const values = [code, bundle, hours, status, from + ".." + to];
    if (yearPart) values.push(yearPart);
    const row = values.join(" | ");
    if (rows.has(key) && rows.get(key) !== row) rows.set(key, null);
    if (!rows.has(key)) rows.set(key, row);
  }
  const imported = [...rows.values()].filter(Boolean);
  return { term, rows: imported, skipped: skipped + rows.size - imported.length };
}

if (typeof module !== "undefined") module.exports = { readDisplayedGuestSchedule };
