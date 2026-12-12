"use strict";

const graduationPathways = (() => {
  const department = "https://math.mcmaster.ca/undergraduate/useful-links/opportunities-for-undergraduate-research/";
  const approval = "https://math.mcmaster.ca/undergraduate/useful-links/#permission-process";
  const calendar = "https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf";
  const projects = ["MATH 4P06", "STATS 4T06"];
  const projectAlternatives = [...projects, "PHYSICS 4P06", "ISCI 4A12"];
  const entries = new Map();
  for (const [index, code] of projects.entries()) {
    entries.set(code, {
      kind: "research", title: "高年级研究项目（论文方向）",
      aliases: "thesis senior research project dissertation mémoire recherche 毕业论文 论文 毕业项目 研究项目 科学沟通 scientific communication",
      eligibility: "系里列出的条件是 Honours Math & Stats Level IV、GPA 至少 9.0、找到导师并取得系里批准。项目跨两个学期，包括书面报告与口头报告。",
      conflicts: projectAlternatives.filter(other => other !== code),
      courseSource: `${calendar}#page=${index === 0 ? 726 : 818}`,
    });
  }
  for (const [code, title] of [
    ["MATH 4W03", "数学阅读课 I"], ["MATH 4WW3", "数学阅读课 II"], ["STATS 4W03", "统计阅读课"],
  ]) {
    entries.set(code, {
      kind: "reading", title,
      aliases: "reading independent study lecture dirigée lectures 阅读课 独立阅读 独立学习",
      eligibility: "系里列出的条件是 GPA 至少 7.0、找到导师并取得系里批准。",
    });
  }

  function conflictsFor(code) {
    return projectAlternatives.includes(code) ? projectAlternatives.filter(other => other !== code &&
      (projects.includes(other) || projects.includes(code))) : [];
  }

  function incompatibleWith(code, candidates, rules) {
    return [...candidates].filter(peer => peer !== code && (conflictsFor(code).includes(peer) ||
      rules.get(code)?.anti.includes(peer) || rules.get(peer)?.anti.includes(code)));
  }

  function eligibleScenario(candidates, enrolled, rules) {
    const all = new Set([...enrolled, ...candidates]);
    return new Set([...candidates].filter(code => !incompatibleWith(code, all, rules).length));
  }

  return { entries, department, approval, conflictsFor, incompatibleWith, eligibleScenario };
})();

if (typeof module !== "undefined") module.exports = graduationPathways;
