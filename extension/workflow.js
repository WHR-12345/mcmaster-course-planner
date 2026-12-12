"use strict";
const plannerWorkflow = (() => {
  const seasons = ["Winter", "Spring", "Spring/Summer", "Summer", "Fall"];
  function terms(saved, today = new Date()) {
    const y = today.getFullYear();
    const names = new Set(Object.keys(saved));
    for (let year = y - 1; year <= y + 1; year++) for (const season of seasons) names.add(season + " " + year);
    function position(label) {
      const year = Number(label.slice(-4));
      return year * 5 + seasons.indexOf(label.slice(0,-5));
    }
    return [...names].sort((a,b) => position(a) - position(b) || a.localeCompare(b));
  }
  const label = name => {
    const season = name.slice(0, -5);
    const months = ["01–04", "05–06", "05–08", "07–08", "09–12"][seasons.indexOf(season)];
    return months ? name + "  ·  " + months : name;
  };
  const priority = { "必修": 0, Core: 1, "限选": 2 };
  function byRequirement(a,b) {
    return (priority[a.kind] ?? 3) - (priority[b.kind] ?? 3) ||
      Number(a.any === true) - Number(b.any === true) || a.codes.length - b.codes.length;
  }
  function order(item) {
    // An open required course should not be buried below a blocked selection.
    const stage = {eligible:0, conditional:1, registered:2, unknown:3, blocked:4, completed:5}[item.assessment.status] ?? 3;
    return (stage<2 ? 0 : stage*10) + item.rank*2 + (stage===1 ? 1 : 0);
  }
  function matches(item, eligibility, requirement, onlyPlan, candidate) {
    const status = item.assessment.status;
    return (!eligibility || status === eligibility) &&
      (!requirement || (item.kind || "other") === requirement) &&
      (!onlyPlan || item.alreadySelected || candidate);
  }
  function cohort(program, year) {
    return program.available && /^(2024|2025|2026)$/.test(year) ? year + "-" + String(Number(year)+1).slice(-2) : "";
  }
  function officialLink(url) {
    try {
      const u = new URL(url);
      return u.protocol === "https:" && ["academiccalendars.romcmaster.ca", "registrar.mcmaster.ca","gs.mcmaster.ca"].includes(u.hostname) ? u.href : "";
    } catch { return ""; }
  }
  return {terms,label,byRequirement,order,matches,cohort,officialLink};
})();
if (typeof module !== "undefined") module.exports = plannerWorkflow;
