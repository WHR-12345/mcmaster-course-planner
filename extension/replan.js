"use strict";

// Suggest a single atomic change, without mutating any imported or saved data.
const plannerReplan = (() => {
  function suggest(engine, context, code) {
    const { planned, registered, schedule, rules } = context;
    const incoming = schedule.get(code);
    if (!incoming?.length || registered.has(code) || context.completed.has(code) ||
        context.earlier.has(code) || planned.size > 12) return null;
    const known = row => row && row.seat === "open" && Array.isArray(row.meetings) &&
      row.id !== "NOT-OFFERED";
    const original = new Map();
    for (const [peer, id] of planned) {
      if (registered.has(peer) || !rules.has(peer)) return null;
      const selected = schedule.get(peer)?.find(row => row.id === id);
      if (!known(selected)) return null;
      original.set(peer, selected);
    }
    if (!rules.has(code)) return null;
    const before = engine.assess(code, context);
    if (original.has(code) ? before.status !== "blocked" :
        before.options.some(row => known(row) && row.selectable && !row.uncertain)) return null;
    if (!before.options.some(row => row.clashes.length)) return null;

    // Resolve only actual collisions. A moved course can displace one more.
    // A bounded search can return no suggestion even if a larger rearrangement exists.
    let visits = 320, checks = 24;
    function search(row, selected, moves, limit) {
      if (--visits < 0 || checks <= 0) return null;
      const fixed = new Set([code, ...moves.map(move => move.code)]);
      for (const [peer, choice] of selected) {
        if (!fixed.has(peer)) continue;
        for (const [other, prior] of selected) {
          if (other === peer || !engine.overlaps(choice, prior)) continue;
          if (fixed.has(other) || moves.length >= limit) return null;
          for (const alternate of schedule.get(other)) {
            if (visits <= 0 || checks <= 0) return null;
            if (alternate === prior || !known(alternate)) continue;
            const swap = { code: other, from: prior.id, to: alternate.id };
            const result = search(row, new Map(selected).set(other, alternate), [...moves, swap], limit);
            if (result) return result;
          }
          return null;
        }
      }
      if (!moves.length) return null;
      checks--;
      const plan = new Map([...selected].map(([peer, option]) => [peer, option.id]));
      const next = { ...context, planned: plan, viablePlans: undefined };
      next.viablePlans = engine.viablePlan(next);
      if (next.viablePlans.size !== plan.size) return null;
      for (const [peer, id] of plan) {
        const status = engine.assess(peer, next);
        const chosen = status.options.find(option => option.id === id);
        if (status.status !== "eligible" || !chosen?.selectable || chosen.uncertain) return null;
      }
      return { code, section: row.id, moves, planned: plan };
    }
    for (const limit of [1, 2]) {
      for (const row of incoming) {
        if (visits <= 0 || checks <= 0) return null;
        if (!known(row)) continue;
        const result = search(row, new Map(original).set(code, row), [], limit);
        if (result) return result;
      }
    }
    return null;
  }
  return { suggest };
})();
if (typeof module !== "undefined") module.exports = plannerReplan;
