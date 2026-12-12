"""Build local, advisory-only McMaster undergraduate calendar snapshots.

Use Python 3.10+ and pypdf 6.21.4. Pass five official PDF paths, in calendar
order, on the command line. Only course facts and labels are written. Never
check in the PDFs or raw extracted text. See tools/README.md.
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import re
import unicodedata
from pathlib import Path

EXT = Path(__file__).resolve().parents[1] / "extension"
YEARS = (2022, 2023, 2024, 2025, 2026)
CODE = r"[A-Z]{2,12} [1-9][A-Z][A-Z0-9]\d"
BULLET = re.compile(r"^•\s*(" + CODE + r")\b")
UNIT = re.compile(r"^(\d+)(?:\s*(?:-|–|or)\s*(\d+))?\s+(units?|courses?)\b(.*)$", re.I)
HEAD = re.compile(
    r"^(?:(?:PROGRAM |DEGREE )?REQUIREMENTS|COURSE LISTS?|PROGRAM NOTES|NOTES?|ADMISSION|"
    r"ALTERNATIVE [A-Z]|STREAM [A-Z]|OPTION [A-Z]|Requirements(?:$| for students ))\b")
SUBJECTS = {
    "ECONOMICS": "ECON", "KINESIOLOGY": "KINESIOL", "MATHEMATICS": "MATH",
    "STATISTICS": "STATS", "COMPUTER SCIENCE": "COMPSCI", "FRENCH": "FRENCH",
    "PHILOSOPHY": "PHILOS", "HISTORY": "HISTORY", "POLITICAL SCIENCE": "POLSCI",
    "SOCIOLOGY": "SOCIOL", "ANTHROPOLOGY": "ANTHROP", "ENGLISH": "ENGLISH",
    "BIOLOGY": "BIOLOGY", "BIOCHEMISTRY": "BIOCHEM", "CHEMISTRY": "CHEM",
    "PHYSICS": "PHYSICS", "GREEK": "GREEK", "LATIN": "LATIN", "GERMAN": "GERMAN",
    "ART HISTORY": "ARTHIST", "LINGUISTICS": "LINGUIST", "COMMERCE": "COMMERCE",
    "MUSIC": "MUSIC", "SOCIAL WORK": "SOCWORK", "EARTH SCIENCES": "EARTHSC",
    "IARTS": "IARTS", "ITALIAN": "ITALIAN",
    "COMMUNICATION STUDIES": "CMST", "MEDIA ARTS": "MEDIAART",
}
LEVELS = {roman: n + 1 for n, roman in enumerate(["I", "II", "III", "IV", "V"])}
ADDITIONAL = {
    "Undergraduate Medical (MD) Program", "Medical Radiation Sciences (Level I)",
    "Business I", "Honours Commerce", "Honours Commerce with Internship",
    "Honours Commerce with Co-op Program", "Engineering I/Engineering I Co-op",
    "Humanities I", "Music I", "iArts (Integrated Arts) I", "B.Tech. I",
    "Social Sciences I", "Honours Economics I", "Economics I", "Honours Health and Society I",
    "Chemical and Physical Sciences Gateway", "Environmental and Earth Sciences Gateway",
    "Life Sciences Gateway", "Mathematics and Statistics Gateway",
    "Honours Medical Radiation Sciences (Level I)", "Honours Kinesiology (Level I)",
    "Honours Integrated Science (Level I)", "Integrated Business and Humanities",
    "Integrated Business and Humanities with Internship Program",
    "Integrated Biomedical Engineering and Health Sciences (iBioMed) I/"
    "Integrated Biomedical Engineering and Health Sciences (iBioMed) I Co-op",
    "Combined Honours Program in Arts & Science and Another Subject",
    "Specialized Minor in Commerce for Students Completing a Single Honours B.A. in Humanities",
    "Bachelor of Health Sciences (Honours) Integrated Rehabilitation and Humanities Program",
}
# Some 2023 program names use section typography or untagged text instead
# of the usual 11-point heading. Keep the corrections scoped to these pages.
HEADINGS_2023 = {
    257: {"Honours Chemistry (B.Sc.)"},
    266: {"Honours Environmental Sciences (B.Sc.)"},
    270: {"Honours Geography and Environmental", "Sciences (B.Sc.)"},
    277: {"Honours Medical Radiation Sciences -", "Radiography Specialization (B.M.R.Sc.)"},
    278: {"Honours Medical Radiation Sciences -", "Ultrasonography Specialization (B.M.R.Sc.)"},
    298: {"Honours Mathematics and Computer", "Science (B.Sc.)"},
    306: {"Honours Mathematics and Statistics -", "Statistics Specialization (B.Sc.)"},
    308: {"Honours Mathematics and Statistics Co-op", "(B.Sc.)"},
    318: {"Honours Physics (B.Sc.)"},
}


def normalize(name):
    text = unicodedata.normalize("NFKD", name).upper().replace("&", "AND")
    return re.sub("[^A-Z0-9]", "", re.sub(r"\bHONOU?RS?\b", "HONOURS", text))


def catalogue():
    # Reuse preferred display spelling and identities, never another year's rules.
    text = (EXT / "catalog.js").read_text(encoding="utf-8")
    names = {normalize(n): n for n in ADDITIONAL}
    names.update({normalize(n): n for n in re.findall(r'\["([^"\n]+)",\s*\d+\]', text)})
    return names


def scan(path, year):
    from pypdf import PdfReader
    pdf = PdfReader(path)
    front = pdf.pages[0].extract_text()
    if f"{year}-{year+1}" not in front or "undergraduate calendar" not in front.lower():
        raise ValueError(f"{path.name}: expected the {year}-{year+1} undergraduate calendar")
    # Academic program sections end before the course catalogue in these editions.
    start = {2022: 44, 2023: 42}.get(year, 45)
    for offset in range(start, min(505, len(pdf.pages))):
        marks = []

        def note(text, cm, tm, font, size):
            height = round(tm[3], 1)
            if (text.strip() and height >= 11 and "Bold" in (font or {}).get("/BaseFont", "")
                    and "|" not in text):
                marks.append((offset + 1, height, text.strip()))

        full = pdf.pages[offset].extract_text(visitor_text=note)
        yield from marks
        yield offset + 1, 0, full


def lines(rows, year):
    marks = collections.defaultdict(lambda: collections.defaultdict(collections.deque))
    for page, size, text in rows:
        if size:
            marks[page][text.strip()].append(size)
            continue
        # "Engineering" can occur in a heading and in many course titles.
        # Consume a heading marker once, never wherever that word recurs.
        for raw in text.splitlines():
            line = raw.strip()
            if not line or line.startswith("|"):
                continue
            labels = marks[page].get(line)
            height = labels.popleft() if labels else 0
            if (line.upper() == "HONOURS ARTS & SCIENCE (B.ARTS SC.)" or
                    year == 2023 and line in HEADINGS_2023.get(page, ()) or
                    year == 2024 and height >= 13 and line in {"Honours Chemistry (B.Sc.)", "Honours Physics (B.Sc.)"}):
                height = 11
            elif year == 2025 and height == 13 and not re.match(r"[A-Z]\. Programs", line):
                height, line = 0, line.upper()
            yield page, height, line.replace("\xa0", " ")


def sections(scan_rows, year):
    names = catalogue()
    entries = list(lines(scan_rows, year))
    index = 0
    while index < len(entries):
        page, height, title = entries[index]
        index += 1
        if height != 11:
            continue
        while index < len(entries) and entries[index][:2] == (page, 11):
            part = entries[index][2]
            if (re.search(r"\(B\..+\)$", title) or title in ("BUSINESS I", "HONOURS COMMERCE")
                    or part.startswith("MINOR IN ") and not title.endswith("WITH A SPECIALIZED")):
                break
            title += ("" if title.endswith("-") and not title.endswith(" -") else " ") + part
            index += 1
        start = index
        while index < len(entries) and not entries[index][1]:
            index += 1
        if "STREAM (B.SC.N" in title:
            title = "BACHELOR OF SCIENCE IN NURSING — " + title
        if year <= 2023 and title in {"MUSIC 1", "HUMANITIES 1", "B.TECH. 1"}:
            title = title[:-1] + "I"
        if year == 2023 and " - FOR STUDENTS WHO ENTERED THE PROGRAM IN " in title:
            title, cohort = title.split(" - FOR STUDENTS WHO ENTERED THE PROGRAM IN ", 1)
            if not relevant_heading(cohort, year):
                continue
        key = normalize(title)
        if key in names:
            display = names[key]
        elif (("(B." in title and title.endswith(")")) or title.startswith("MINOR IN ")):
            display = re.sub(r"\b(Of|In|With|And|Or|The|For|To|Op)\b", lambda m: m[0].lower(), title.title())
            display = re.sub(r"\bI[iv]*\b", lambda m: m[0].upper(), display)
        else:
            continue
        yield page, display, [line for _, _, line in entries[start:index]]


def relevant_heading(heading, year):
    match = re.search(r"\b(20\d\d)(?:[-–](20\d\d))?", heading)
    if not match:
        return bool(re.fullmatch(r"(?:PROGRAM |DEGREE )?REQUIREMENTS(?::\s*(?:\d+ UNITS)?)?", heading, re.I))
    first = int(match[1])
    if "PRIOR TO" in heading or "BEFORE SEPTEMBER" in heading:
        return year < first
    if "OR PRIOR" in heading or "OR EARLIER" in heading:
        return year <= first
    if "OR LATER" in heading or "OR AFTER" in heading:
        return year >= first
    if match[2]:
        return first <= year <= int(match[2])
    if any(token in heading for token in ("EFFECTIVE", "OR LATER", "OR AFTER", "ONWARDS", "BEGINNING")):
        return year >= first
    return year == first


def requirements(lines, name, year, topics):
    if year >= 2024 and name == "Minor in Computer Science" and "EFFECTIVE 2024-2025:" in lines:
        # The 24-unit paragraph is for students admitted in or before 2022.
        topics.add("cohort")
        lines = lines[lines.index("EFFECTIVE 2024-2025:") + 1:]
        if "REQUIREMENTS: 30 UNITS:" in lines:
            return ["30 units total", *lines[lines.index("REQUIREMENTS: 30 UNITS:") + 1:]]
        topics.add("manual")
        return []
    if name.startswith("Minor in ") and lines[:1] == ["24 units total"]:
        return lines
    for index, line in enumerate(lines):
        if not re.match(r"^(?:PROGRAM |DEGREE )?REQUIREMENTS\b", line, re.I):
            continue
        end = index + 1
        if re.search(r"\b(FOR|WHO|PRIOR|EFFECTIVE|STUDENTS)\b", line, re.I):
            topics.add("cohort")
            while end < len(lines) and end <= index + 2:
                more = lines[end]
                if (not more.isupper() and not more.startswith("20")) or UNIT.match(more) or HEAD.match(more) or re.match(r"^LEVEL", more):
                    break
                if re.search(r"20\d\d", line) and not line.endswith((" OR", "-", "–")):
                    break
                line += ("" if line.endswith(("-", "–")) else " ") + more
                end += 1
        if relevant_heading(line.upper(), year):
            if year <= 2023 and "History" in name and line.endswith("2019-2020 OR LATER"):
                # The outer heading covers admissions and notes before the
                # actual History requirements. Do not import admission units.
                nested = next((i for i in range(end, len(lines)) if HEAD.match(lines[i])
                               and lines[i].startswith("REQUIREMENTS")), None)
                if nested and lines[nested] == "REQUIREMENTS":
                    end = nested + 1
            if "Nursing —" in name and "effective" in line.lower():
                # In 2024 the effective-year header surrounds an electives
                # preamble and a second generic heading for that same intake.
                nested = next((i for i in range(end, min(len(lines), end + 24))
                               if lines[i].upper().startswith("REQUIREMENTS")), None)
                if nested and lines[nested].upper() == "REQUIREMENTS" and not any(
                        UNIT.match(x) for x in lines[end:nested]):
                    end = nested + 1
            if name.startswith("Midwifery") and lines[end + 1:end + 2] == ["NOTE"]:
                level = next((i for i in range(end + 2, min(len(lines), end + 7))
                              if lines[i].upper().startswith("LEVEL I:")), None)
                if level:
                    topics.add("conditions")
                    return [lines[end], *lines[level:]]
            return lines[end:]
    if name in {"Business I", "Engineering I/Engineering I Co-op", "Honours Commerce", "Integrated Business and Humanities"}:
        return lines
    # Gateway recommendations must not be relabelled as degree requirements.
    topics.add("manual")
    return []


def blocks(lines, year, topics):
    current = None
    skip_level = skip_stream = False
    for line in lines:
        if HEAD.match(line) or re.match(r"^(?:[A-Z][.)] [A-Z]|(?:PATHWAY|ALTERNATIVE|PLAN|ROUTE) [A-Z]\b|HONOURS [A-Z]|EFFECTIVE (?:FALL|SEPTEMBER))", line):
            topics.add("cohort" if "20" in line or line.startswith("REQUIREMENTS FOR") else "pathway")
            break
        if re.match(r"^(?:LEVELS? [IV1-5]+\b|(?:Spring|Summer|Fall|Winter) Term\b)", line, re.I):
            if current:
                yield current
                current = None
            if re.match(r"^LEVEL", line, re.I):
                skip_stream = False
                skip_level = bool(re.search(r"20\d\d|EFFECTIVE|STARTING|UNTIL", line, re.I))
                if skip_level:
                    topics.add("cohort")
                    if (re.match(r"^LEVEL II:", line, re.I) and
                            f"({year}-{year+1} ONLY)" in line.upper()):
                        skip_level = False
            continue
        if not line.startswith("•") and re.search(r"\b(?:Streams?|Specialization|Pathway|Option|Concentration):?$", line, re.I):
            if current:
                yield current
                current = None
            topics.add("pathway")
            skip_stream = True
        if skip_level or skip_stream:
            continue
        match = UNIT.match(line)
        if match:
            if current:
                yield current
            current = [int(match[1]), match[2], match[3].lower(), [match[4].strip()] if match[4].strip() else []]
        elif current:
            current[-1].append(line)
    if current:
        yield current


def credit(code):
    return int(re.search(r"\d{1,2}$", code)[0])


def bullet_codes(text, choice=False):
    if not text.startswith("•"):
        return []
    pieces = text.split("•")[1:]
    ids = []
    for chunk in pieces:
        match = BULLET.match("•" + chunk)
        if not match or len(re.findall(CODE, chunk)) != 1:
            return []
        if re.search(r"\b(?:if|except|excluding|unless|substitut\w*|either|and/or|instead|permission|replaced)\b", chunk, re.I):
            return []
        # Shorthand such as "(or 1AX3)" is not another unqualified mandatory course.
        if re.search(r"\bor\s+[1-9][A-Z][A-Z0-9]\d\b", chunk, re.I):
            return []
        if re.search(r"\bor\s*$", chunk, re.I) and not choice:
            return []
        ids.append(match[1])
    return ids if len(ids) == len(set(ids)) else []


def required_with_alternatives(text, amount):
    """Resolve parenthesized one-course substitutions without flattening sets."""
    alias = re.compile(r"\((?i:or) (?:([A-Z]{2,12}) )?([1-9][A-Z][A-Z0-9]\d)\)")
    if not text.startswith("•") or not alias.search(text):
        return []
    facts = []
    seen = set()
    for part in text.split("•")[1:]:
        substitutions = alias.findall(part)
        ids = bullet_codes("•" + alias.sub("", part))
        if len(ids) != 1 or len(substitutions) > 1:
            return []
        code = ids[0]
        if substitutions:
            subject, number = substitutions[0]
            other = (subject or code.split()[0]) + " " + number
            if other == code or credit(other) != credit(code):
                return []
            ids.append(other)
        if seen.intersection(ids) or not 0 < credit(code) <= 24:
            return []
        seen.update(ids)
        facts.append(["O" if substitutions else "R", credit(code), *ids])
    return facts if sum(fact[1] for fact in facts) == amount else []


def list_name(text):
    value = re.sub(r"^(?:•\s*)?(?:from )?(?:the )?", "", text, flags=re.I)
    value = re.sub(r"\s*\(see [^)]*\)\.?$", "", value, flags=re.I)
    value = re.sub(r"\bin the\b", "in", value, flags=re.I)
    return normalize(value) if re.fullmatch(
        r"(?:[a-z ]+ )?COURSE LIST(?: [A-Z0-9]+)?(?: [-–] [a-z ,&-]+)?", value, re.I) else None


def course_lists(lines):
    result = {}
    for pos, line in enumerate(lines):
        label = list_name(line)
        if not label or not line.isupper() or line.startswith("•"):
            continue
        end = pos + 1
        while end < len(lines):
            item = lines[end]
            if HEAD.match(item) or UNIT.match(item) or (item.isupper() and not item.startswith("•")):
                break
            end += 1
        ids = bullet_codes(" ".join(lines[pos + 1:end]), choice=True)
        if label in result or not ids:
            result[label] = []
        else:
            result[label] = ids
    return result


def subject_rule(text, units):
    simple = re.sub(r"\s*\(see [^)]*\)\.?$", "", text, flags=re.I)
    match = re.fullmatch(r"(?:•\s*)?(?:from )?Levels? ([IV, ]+(?:(?:or|and) [IV]+)?) ([a-z ]+?)(?: courses?)?\.?", simple, re.I)
    if not match:
        return None
    subject = SUBJECTS.get(match[2].upper().strip())
    levels = [LEVELS.get(t) for t in re.findall(r"\b[IV]+\b", match[1].upper())]
    if (not subject or not levels or None in levels or
            levels != list(range(min(levels), max(levels) + 1))):
        return None
    return ["S", units, subject, levels[0], levels[-1]]


def fact_block(units, tail, lists):
    if not tail or not units:
        return []
    text = " ".join(tail)
    rule = subject_rule(text, units)
    if rule:
        return [rule]
    option = bool(re.fullmatch(r"from(?: the following(?: courses)?)?:?", tail[0], re.I))
    if option:
        text = " ".join(tail[1:])
    text = re.sub(r"^\(see [^)]*\)\s*", "", text, flags=re.I)
    if not option:
        alternatives = required_with_alternatives(text, units)
        if alternatives:
            return alternatives
    reference = list_name(text)
    ids = lists.get(reference, []) if reference else bullet_codes(text, option)
    if not ids or len(ids) > 100:
        return []
    values = [credit(code) for code in ids]
    if any(value <= 0 or value > 24 for value in values):
        return []
    if option or reference:
        if sum(values) < units:
            return []
        if sum(values) > units:
            if len(set(values)) == 1 and not units % values[0]:
                return [["O", units, *ids]]
            if len(set(values)) > 1:
                # A unit block does not authorize any fixed number of courses.
                possible = {0}
                for v in values:
                    possible |= {n + v for n in possible if n + v <= units}
                if units in possible:
                    return [["C", units, *ids]]
            return []
    if sum(values) == units:
        return [["R", amount, code] for code, amount in zip(ids, values)]
    return []


def minor_requirements(name, lines, topics):
    """Normalize exact minor clauses. A minor total is never a degree audit."""
    text = " ".join(lines)
    if text == "24 UNITS • Computer Science courses (at most 6 units from Level 1)":
        topics.add("conditions")
        return 24, ["18 units", "• Levels II, III, IV, V Computer Science", "6 units"]
    if text == "• Six units of Level I English and 18 units of Levels II and III English.":
        return 24, ["6 units", "• Level I English", "18 units", "• Levels II and III English"]
    capped = re.fullmatch(
        r"(?:24 UNITS )?• 24 units of (Greek|Latin|Philosophy|IARTS), "
        r"of which no more than six units may be from Level I\.?", text)
    if capped:
        # Only the guaranteed 18 upper-level units are counted. The remaining
        # six may be taken at any level and must be verified separately.
        topics.add("conditions")
        return 24, ["18 units", "• Levels II, III, IV, V " + capped[1], "6 units"]
    total = re.match(r"^(?:• )?(24|30) units (?:total\b|of |in )", text)
    units = int(total[1]) if total else None
    if name == "Minor in Public Leadership":
        labels = {
            "Foundations of Public Policy, Public Administration and Public Service",
            "Leadership and Leadership Practices", "Spaces, Places and Needs for Public Leadership",
            "Other Aspects of Leadership",
        }
        lines = [line for line in lines if line not in labels]
    return units, lines


def rules(year, name, lines):
    topics = set()
    full = " ".join(lines)
    for key, pattern in {
        "admission": r"\bADMISSION\b|prior to admission",
        "grades": r"\b(?:GPA|Grade Point Average|grade of|cumulative average)\b",
        "placements": r"\b(?:work term|internship|practicum|placement|clinical practice)\b",
        "milestones": r"\b(?:thesis|capstone|defence|dissertation|comprehensive exam|portfolio)\b",
        "conditions": r"\b(?:program notes?|permission|exceptions?|exemptions?)\b",
    }.items():
        if re.search(pattern, full, re.I):
            topics.add(key)
    if "gateway" in name.lower():
        topics.add("pathway")
    relevant = requirements(lines, name, year, topics)
    lists = course_lists(lines[:len(lines) - len(relevant)]) if relevant else {}
    output, zero = [], []
    omitted = 0
    seen = set()
    minor = "minor" in name.lower() and not name.lower().startswith("honours")
    minor_units = None
    if minor:
        minor_units, relevant = minor_requirements(name, relevant, topics)
    for amount, upper, unit_type, tail in blocks(relevant, year, topics):
        joined = " ".join(tail)
        if re.match(r"^total\b", joined, re.I):
            if minor:
                topics.add("conditions")
                omitted += 1
            elif amount >= 30 and not any(item[0] == "D" for item in output):
                output.append(["D", amount])
                cap = re.search(r"\b(?:no more than |of which )(\d+) units may be Level I\b", joined, re.I)
                if cap:
                    output.append(["L", int(cap[1])])
            continue
        if re.search(r"\belectives?\b", joined, re.I):
            topics.add("electives")
        if re.search(r"\b(?:course list|approved list)\b", joined, re.I):
            topics.add("lists")
        if upper or not amount or not tail:
            topics.add("conditions")
            omitted += 1
            continue
        if unit_type.startswith("course"):
            ids = bullet_codes(joined)
            topics.add("milestones")
            if len(ids) == amount and all(credit(code) == 0 for code in ids):
                zero.extend(ids)
            else:
                omitted += 1
            continue
        # Some mandatory groups list a non-credit tutorial beside graded
        # classes. Split them only when the positive credits exactly reconcile.
        # A "from" list is a choice and must never make a tutorial mandatory.
        ids = bullet_codes(joined)
        noncredit = [code for code in ids if not credit(code)]
        if (noncredit and all(credit(code) <= 24 for code in ids)
                and sum(credit(code) for code in ids) == amount):
            zero.extend(noncredit)
            topics.add("milestones")
            tail = ["• " + code for code in ids if credit(code)]
        if minor and tail == ["from", "• Level I German", "• Level II German"]:
            tail = ["• Levels I and II German"]
        if name == "Minor in Computer Science" and tail[:1] == ["from:"]:
            if amount == 9:
                tail = tail[1:]
            elif any(code in joined for code in ("ENGINEER 1P13", "IBEHS 1P10")):
                # 2026 accepts a much larger course as a three-unit exception.
                # The general mixed-credit allocator cannot express that cap.
                topics.add("conditions")
                omitted += 1
                continue
        facts = fact_block(amount, tail, lists)
        if not facts:
            omitted += 1
            continue
        for item in facts:
            if tuple(item) in seen:
                topics.add("pathway")
                omitted += 1
                continue
            seen.add(tuple(item))
            output.append(item)

    if normalize(name) == normalize("Honours Mathematics and Statistics (B.Sc.)") and year in (2022, 2023, 2026):
        # Program Notes and first applicable requirements on PDF pp.297–298
        # (2022), pp.301–302 (2023) and pp.350–351 (2026). Each edition's
        # Core list still comes from its own document, e.g. STATS 2DA3 in 2023.
        if ("Completion of MATH 1C03 is required" not in full or
                not all(code in full for code in ("COMPSCI 1MD3", "DATASCI 2G03", "MATH 1MP3", "PHYSICS 2G03")) or
                "15 units from • Levels III, IV, V Mathematics or Statistics" not in " ".join(relevant)):
            raise ValueError(f"{year}: review Mathematics and Statistics notes")
        output.extend([["R", 3, "MATH 1C03"],
                       ["O", 3, "COMPSCI 1MD3", "DATASCI 2G03", "MATH 1MP3", "PHYSICS 2G03"],
                       ["U", 15]])
    total = next((item[1] for item in output if item[0] == "D"), minor_units)
    if total and sum(item[1] for item in output if item[0] not in ("D", "L")) > total:
        # Multiple pathways or conflicting sections must not form one impossible degree.
        topics.add("pathway")
        omitted += sum(item[0] not in ("D", "L") for item in output)
        output = [item for item in output if item[0] in ("D", "L")]
    if not output:
        topics.add("manual")
    review = {"omitted": omitted, "topics": sorted(topics), "zero": sorted(set(zero))}
    if minor_units:
        review["minorUnits"] = minor_units
    return output, review


def edition(rows, year):
    entries = {}
    for page, name, lines in sections(rows, year):
        key = normalize(name)
        if key in entries:
            # Business sections list the current entry year first, then historic
            # cohorts. Never merge distinct editions of the same program.
            topics = entries[key][3]["topics"]
            if "cohort" not in topics:
                topics.append("cohort")
            continue
        facts, review = rules(year, name, lines)
        entries[key] = [name, page, facts, review]
    return sorted(entries.values())


def write_js(path, symbol, description, payload):
    content = f'"use strict";\n\n// {description}\n// Generated by tools/regenerate_calendar.py.\n'
    content += f"const {symbol} = " + payload + ";\n"
    content += f'if (typeof module !== "undefined") module.exports = {symbol};\n'
    path.write_text(content, encoding="utf-8", newline="\n")


def build(snapshots, hashes, directory):
    output = ["{"]
    for year, entries in snapshots.items():
        if len(entries) < 280:
            raise ValueError(f"{year}: only {len(entries)} titles extracted; verify the PDF and parser")
        output.append(f"  {year}: [")
        for entry in entries:
            output.append("    " + json.dumps(entry, ensure_ascii=False, separators=(",", ":")) + ",")
        output.append("  ],")
        courses = sum(any(rule[0] in {"R", "O", "C"} for rule in entry[2]) for entry in entries)
        facts = sum(len(entry[2]) for entry in entries)
        print(f"{year}: {len(entries)} entries, {courses} with explicit courses, {facts} draft facts")
    output.append("}")
    write_js(directory / "calendar-index.js", "plannerCalendarIndex",
             "Partial undergraduate index: [program, PDF page, draft facts, review metadata].",
             "\n".join(output))
    write_js(directory / "calendar-digests.js", "plannerCalendarDigests",
             "SHA-256 of the original PDF bytes, keyed by starting calendar year.",
             json.dumps(hashes, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", nargs=len(YEARS), type=Path, help="2022 through 2026 undergraduate PDFs, in order")
    parser.add_argument("--output", type=Path, default=EXT, help="Existing output directory")
    args = parser.parse_args()
    snapshots, hashes = {}, {}
    for year, path in zip(YEARS, args.pdf):
        hashes[year] = hashlib.sha256(path.read_bytes()).hexdigest()
        snapshots[year] = edition(scan(path, year), year)
    build(snapshots, hashes, args.output)


if __name__ == "__main__":
    main()
