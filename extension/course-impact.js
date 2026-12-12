"use strict";

const courseImpact = (() => {
  function creditStatus(view, code, firstHalf) {
    const { completed, registered, earlier, planned, schedule } = view.context;
    if (completed.has(code)) return "already-completed";
    if (view.projectedCodes?.has(code)) return view.credits.has(code) ? "counted" : "unknown-units";
    if (!earlier.has(code)) {
      if (!registered.has(code) && !planned.has(code)) return "unplanned";
      if (!registered.has(code) && !view.viablePlans.has(code)) return "blocked";
      if (firstHalf(code, registered.get(code) || planned.get(code), schedule)) return "part-a";
    }
    if (view.projectedCodes && view.credits.has(code)) return "blocked";
    return view.credits.has(code) ? "counted" : "unknown-units";
  }

  function compare(code, before, after = before, { matches, firstHalf } = plannerEngine) {
    const previous = new Map(before.projected.groups.map(group => [group.id, group]));
    const assignedGroup = after.projected.groups.find(group => group.id === after.projected.assignments.get(code)) || null;
    const eligibleGroups = after.projected.groups.filter(group => (!group.mode || group.mode === "allocate") && matches(group, code));
    const communication = eligibleGroups.filter(group => group.communication?.includes(code)).map(group => ({
      group,
      assigned: assignedGroup?.id === group.id,
      wasMet: previous.get(group.id)?.communicationMet ?? false,
      isMet: group.communicationMet,
    }));
    const groupChanges = [];
    for (const group of after.projected.groups) {
      const original = previous.get(group.id);
      if (!original || (original.remaining === group.remaining && original.earned === group.earned &&
          original.communicationMet === group.communicationMet)) continue;
      groupChanges.push({ group, remainingBefore: original.remaining, remainingAfter: group.remaining,
        earnedBefore: original.earned, earnedAfter: group.earned });
    }

    const countStatus = creditStatus(after, code, firstHalf);
    const units = after.credits.get(code) ?? null;
    const displacedCourses = [...before.viablePlans.keys()].filter(peer => peer !== code &&
      creditStatus(before, peer, firstHalf) === "counted" && creditStatus(after, peer, firstHalf) !== "counted");
    const priorAssignments = before.projected.assignments;
    const nextAssignments = after.projected.assignments;
    const reassignedCourses = [...new Set([...priorAssignments.keys(), ...nextAssignments.keys()])]
      .filter(peer => peer !== code && priorAssignments.get(peer) !== nextAssignments.get(peer))
      .map(peer => ({ code: peer, before: priorAssignments.get(peer) || null, after: nextAssignments.get(peer) || null }));
    return {
      units, countStatus, assignedGroup, eligibleGroups, communication, groupChanges, displacedCourses, reassignedCourses,
      candidateProjectedUnits: countStatus === "counted" ? units : 0,
      netUnits: Math.round((after.creditProgress.projected - before.creditProgress.projected) * 100) / 100,
      projectedTotal: after.creditProgress.projected,
      linkedActivities: after.activities?.filter(activity => activity.linkedCourse === code) || [],
    };
  }

  return { compare };
})();

if (typeof module !== "undefined") module.exports = courseImpact;
