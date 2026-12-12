"use strict";

const mathStatsProgram = (() => {
  const calendar = "https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf";
  const core = [
    "MATH 2ET3", "MATH 2LA3", "MATH 2R03", "MATH 3B03", "MATH 3F03",
    "MATH 3FF3", "MATH 3GR3", "MATH 3MB3", "MATH 3NA3", "MATH 3T03",
    "STATS 2DA3", "STATS 2MB3", "STATS 3A03", "STATS 3D03", "STATS 3S03", "STATS 3U03",
  ];
  const communication = [
    "MATH 3CY3", "MATH 3DC3", "MATH 3ET3", "MATH 3G03", "MATH 3MB3",
    "MATH 3QC3", "MATH 3TP3", "MATH 3U03", "MATH 3V03", "MATH 3Z03",
    "MATH 4FM3", "MATH 4MB3", "MATH 4P06", "MATH 4W03", "STATS 3A03",
    "STATS 3DA3", "STATS 3DS3", "STATS 3PG3", "STATS 4A03", "STATS 4M03",
    "STATS 4P03", "STATS 4T06", "STATS 4W03",
  ];
  const fixed = ["MATH 1C03", "MATH 2C03", "MATH 2X03", "MATH 2XX3", "MATH 3X03", "STATS 2D03"];
  const group = (id, title, codes, units = 3, kind = "必修") => ({ id, title, codes, units, kind });
  const creditChecks = [
    { ...group("degree-total", "毕业总学分", [], 120), any: true, mode: "audit" },
    { ...group("level-one-cap", "一级课程学分上限", [], 48), levels: [1, 1], mode: "cap" },
  ];
  const degreeNotes = deadlineSource => [
    { course: "MATH 1C03", text: "MATH 1C03 须在 Level II 结束前完成。", source: deadlineSource },
    {
      text: "四年制 Honours B.Sc. 的毕业累计 GPA 至少为 5.0。",
      source: "https://undergraduate.science.mcmaster.ca/graduation-information/",
    },
  ];
  const archive = {
    id: "2024-25",
    name: "2024–2025 校历 · Honours Mathematics and Statistics (B.Sc.)",
    source: calendar + "#page=317",
    notes: degreeNotes(calendar + "#page=316"),
    groups: [
      ...fixed.map(code => group(code, code, [code])),
      group("linear", "线性代数 · 二选一", ["MATH 2LA3", "MATH 2R03"]),
      group("analysis", "实分析 · 二选一", ["MATH 3A03", "MATH 3IA3"]),
      group("computing", "科学计算 · 四选一", ["COMPSCI 1MD3", "DATASCI 2G03", "PHYSICS 2G03", "MATH 1MP3"]),
      group("core", "核心课程清单", core, 9, "Core"),
      { ...group("upper", "高年级数学与统计", [], 15, "限选"), upper: true, communication },
      ...creditChecks,
    ],
  };
  const calendar2025 = "https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf";
  const archive2025 = {
    id: "2025-26",
    name: "2025–2026 校历 · Honours Mathematics and Statistics (B.Sc.)",
    source: calendar2025 + "#page=344",
    notes: [...degreeNotes(calendar2025 + "#page=344"),
      { course: "STATS 3U03", text: "该版 Core 清单写作 STATS 3J03，课程目录写作 STATS 3U03。请向系里核对 Core 归属。", source: calendar2025 + "#page=344" }],
    groups: [
      ...archive.groups.filter(item => !item.mode && !["MATH 2X03", "MATH 2XX3", "MATH 3X03", "core", "upper"].includes(item.id)),
      group("multivariable", "多元数学 · 二选一", ["MATH 2MC3", "MATH 2XA3"]),
      group("complex", "复分析 · 三选一", ["MATH 3CF3", "MATH 3CV3", "MATH 3X03"]),
      group("core", "核心课程清单", [...core.filter(code => code !== "STATS 3U03"), "MATH 2XB3"], 12, "Core"),
      archive.groups.find(item => item.id === "upper"),
      ...creditChecks,
    ],
  };
  // 2026–27 Academic Advising Edition, printed pages 349–350 (PDF 350–351).
  // The second block on printed page 350 is explicitly for September 2024
  // or earlier entrants. Do not merge it with this cohort.
  const calendar2026 = "https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf";
  const archive2026 = {
    id: "2026-27",
    name: "2026–2027 · Honours Mathematics and Statistics (B.Sc.)",
    source: calendar2026 + "#page=351",
    notes: [
      ...degreeNotes(calendar2026 + "#page=351"),
      {
        text: "Check Level I completion (30 units), admission GPA of at least 5.0 and a grade of C+ or better in the second calculus course. Course codes alone do not verify grades.",
        source: calendar2026 + "#page=350",
      },
      {
        text: "Levels II–IV require 90 units, including 39–45 elective units. Check the elective balance against your Level I record for MATH 1C03 and scientific computing.",
        source: calendar2026 + "#page=351",
      },
    ],
    groups: [
      group("admission-calculus-1", "Admission · Calculus I", ["MATH 1A03", "MATH 1LS3", "MATH 1X03", "MATH 1ZA3"]),
      { ...group("admission-calculus-2", "Admission · Calculus II (C+)", ["MATH 1AA3", "MATH 1LT3", "MATH 1XX3", "MATH 1ZB3"]),
        unverified: true, choiceCount: 1 },
      group("admission-algebra", "Admission · Linear algebra", ["MATH 1B03", "MATH 1ZC3"]),
      group("MATH 1C03", "MATH 1C03", ["MATH 1C03"]),
      group("MATH 2C03", "MATH 2C03", ["MATH 2C03"]),
      group("multivariable", "多元数学 · 二选一", ["MATH 2MC3", "MATH 2XA3"]),
      group("linear", "线性代数 · 二选一", ["MATH 2LA3", "MATH 2R03"]),
      group("complex", "复分析 · 三选一", ["MATH 3CF3", "MATH 3CV3", "MATH 3X03"]),
      group("analysis", "实分析 · 二选一", ["MATH 3A03", "MATH 3IA3"]),
      group("STATS 2D03", "STATS 2D03", ["STATS 2D03"]),
      group("computing", "科学计算 · 四选一", ["COMPSCI 1MD3", "DATASCI 2G03", "MATH 1MP3", "PHYSICS 2G03"]),
      group("core", "核心课程清单", [...core, "MATH 2XB3"], 12, "Core"),
      { ...group("upper", "高年级数学与统计", [], 15, "限选"), upper: true, communication: [...communication] },
      ...creditChecks,
    ],
  };
  const archives = new Map([archive, archive2025, archive2026].map(item => [item.id, item]));
  // Three-digit graduate codes describe course numbers, not their unit value.
  const archiveUnits = rules => new Map(rules.groups.flatMap(item => [...(item.codes || []), ...(item.communication || [])])
    .filter(code => /^[A-Z]{2,12} [1-9][A-Z][A-Z0-9]\d$/.test(code))
    .map(code => [code, Number(code.match(/\d{1,2}$/)[0])]));
  const knownTitles = {
    "MATH 2C03": "Introduction to Differential Equations",
    "MATH 2LA3": "Applications of Linear Algebra",
    "MATH 2MC3": "Multivariable Calculus",
    "MATH 2R03": "Theory of Linear Algebra",
    "MATH 2XA3": "Vector Calculus I",
    "MATH 2XB3": "Vector Calculus II",
    "MATH 3A03": "Real Analysis I",
    "MATH 3CF3": "Theory of Complex Functions",
    "MATH 3IA3": "Introduction to Analysis",
    "MATH 3X03": "Complex Analysis I",
    "MATH 3CV3": "Basic Complex Variables",
    "MATH 3MB3": "Introduction to Modelling",
    "MATH 3NA3": "Numerical Linear Algebra",
    "STATS 2DA3": "Data Science Methods",
    "STATS 3A03": "Applied Regression Analysis with SAS",
    "STATS 3D03": "Mathematical Statistics",
    "STATS 4A03": "Time Series",
    "STATS 4C03": "Generalized Linear Models",
    "STATS 4CI3": "Computational Methods for Inference",
    "STATS 5GT3": "Graduate Level Topics in Statistics",
    "MATH 5GT3": "Graduate Level Topics in Mathematics",
  };

  // Department guidance for registration permissions when no term-specific rule has been imported.
  const departmentPermissions = new Set([
    "MATH 4W03", "MATH 4WW3", "MATH 4P06", "MATH 5GT3",
    "STATS 4W03", "STATS 4T06", "STATS 5GT3",
  ]);
  const baseProgram = {
    id: "math-stats-honours", name: "Honours Mathematics and Statistics (B.Sc.)",
    type: "undergraduate", source: archive2026.source, available: true,
  };
  const undergraduate = typeof mcmasterCatalog === "undefined" ? [] : mcmasterCatalog.undergraduate;
  const graduate = typeof mcmasterCatalog === "undefined" ? [] : mcmasterCatalog.graduate;
  const programs = [
    baseProgram,
    ...undergraduate.filter(([name]) => name.toLowerCase() !== baseProgram.name.toLowerCase())
      .map(([name, page]) => ({ id: "ug:" + name, name, type: "undergraduate", source: calendar2025 + "#page=" + page })),
    ...graduate.flatMap(([name, source, degrees]) => (degrees.length ? degrees : [""]).map(degree => ({
      id: "sgs:" + name + ":" + (degree || "Graduate"),
      name: !degree || name === degree || name.endsWith("(" + degree + ")") ? name : name + " (" + degree + ")",
      type: "graduate", source,
    }))),
  ].sort((a, b) => a.name.localeCompare(b.name, "en"));

  function normalizeProgram(value) {
    return value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
      .replace(/\bhonou?rs?\b/g, "honour")
      .replace(/\bmaths?\b/g, "mathematics")
      .replace(/\bstats\b/g, "statistics")
      .replace(/\b(?:cs|compsci)\b/g, "computer science")
      .replace(/\becon\b/g, "economics")
      .replace(/\blife\s*sci\b/g, "life sciences")
      .replace(/\bco[\s\p{Dash_Punctuation}]+op\b/gu, "coop")
      .replace(/\b[a-z]{1,3}(?:\.[a-z]{1,7})+\.?/g, abbreviation => abbreviation.replace(/\./g, ""))
      .replace(/&/g, " and ")
      .replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  }

  function searchPrograms(value, items = programs) {
    const query = normalizeProgram(value);
    if (!query) return [];
    const words = query.split(" ");
    // For a short query, surface the parent degree before its streams.
    // Being a bundled archive does not give a program search priority.
    const parents = new Set(items.flatMap(item => {
      const [parent, stream] = item.name.split(/\s+[-–—]\s+/);
      return stream ? [parent] : [];
    }));
    const isParent = item => parents.has(item.name.replace(/\s*\([^()]+\)$/, ""));
    return items.map(item => {
      const name = normalizeProgram(item.name);
      if (name === query) return [item, 4];
      if (name.startsWith(query)) return [item, 3];
      if (name.includes(" " + query)) return [item, 2];
      const nameWords = name.split(" ");
      return [item, words.every(word => nameWords.some(part => part.startsWith(word))) ? 1 : 0];
    }).filter(([, score]) => score > 0)
      .sort(([a, aScore], [b, bScore]) => bScore - aScore || isParent(b) - isParent(a) || a.name.localeCompare(b.name, "en"))
      .map(([item]) => item);
  }

  return { archive, archives, archiveUnits, baseProgram, knownTitles, departmentPermissions, programs, normalizeProgram, searchPrograms };
})();
