# McMaster Course Planner

[简体中文](README.zh-CN.md)

[**Open the web planner**](https://whr-12345.github.io/mcmaster-course-planner/) · [20 program checks](tools/historical-programs.md) · [Historical schedule checks](tools/historical-sections.md)

An independent student project for McMaster students. Open the web planner without installing software or signing in. Use Mosaic for your official audit, seats, registration and changes.

## Open the planner

Every new visit starts in **English**, even for older profiles. Choose English, 简体中文 or Français in the guide or navigation. Your selection applies to the current visit. **Don’t show automatically again** remembers your guide preference. Select **Guide** to reopen it. Plans stay in local browser storage, separately for each website, extension or local file.

**Web planner.** Opening the site loads published undergraduate calendar checks and term dates. The GitHub Pages workflow attempts a refresh from McMaster daily. The interface shows the date of the last successful check. **Sync now** reloads the published data. A changed PDF needs review before the previous index can be used for that edition. Enter sections manually on the web. For graduate programs consult the applicable graduate calendar.

**Optional extension.** The extension can check official pages and PDFs directly and read a visible guest timetable. In Edge, open `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the [extension](extension/) directory containing `manifest.json`. To upgrade an existing installation, replace files in that folder and choose **Reload**. Double-clicking the HTML file opens an offline copy.

**Resolving overlaps.** Expand conflicting sections to see the times involved. **Find a section swap** can suggest moving one or two planned courses when open sections, known hours and prerequisite checks allow it. Registered sections stay fixed. Review the changes before applying them. The bounded search can miss other arrangements.

[English guide](guide-en.png) · [简体中文指南](guide-zh-CN.png) · [Guide en français](guide-fr.png)

## Choose the year you entered your program

1. Enter the academic **start year** of the program you are planning. For entry in fall 2026, select **2026** to look up the **2026–2027** Calendar.
2. Search for your program, including the stream, specialization or degree designation when applicable. Select the matching entry and apply its graduation requirements. Check the program title, Calendar year, published source and any notes shown.
3. For a direct-entry program, use the year you entered that program. If you started in a Level I gateway and entered a different named program in Level II, use the year you entered the named program. For example, a September 2025 gateway student entering a Level II program in September 2026 would look up the 2026–2027 requirements for that program.

The Faculty of Science describes the entry-year rule and the exception for later Calendar changes that explicitly apply. Faculty, transfer and plan-change decisions can affect your individual requirements. Compare the result with your Mosaic Advisement Report or your faculty office. Graduate programs also publish program-specific requirements through the School of Graduate Studies. [Science graduation rules](https://undergraduate.science.mcmaster.ca/graduation-information/) · [Level II selection](https://registrar.mcmaster.ca/build-degree/level-ii/) · [Undergraduate Calendars](https://registrar.mcmaster.ca/undergraduate-calendar-overview/) · [Graduate programs](https://gs.mcmaster.ca/programs/)

### Read the requirements

Check each requirement's unit target, completed courses and remaining choices. “One of” means choose an allowed alternative. “6 units from” means meet the unit target from the specified list. Compare projected credit from your plan with credit already awarded. Open **Credit options** on a course to inspect the associated group, alternatives and conditions.

When the selected year's published rules are unavailable or require interpretation, use a dated Calendar or Advisement Report to enter the confirmed rules. Record individual permissions, thesis defences, placements, exams and transfer awards as appropriate. A course-linked milestone and its course represent the same credit. A completed non-credit milestone can still satisfy a degree requirement.

## Choose the term you want to study in

The program-entry year selects graduation rules. The term selects the teaching schedule, seats and current course restrictions. In July 2027, for example, a class meeting that July might be a **Summer 2027** or a **full Spring/Summer 2027** class. To plan for classes starting the following September, select **Fall 2027**. The Registrar lists teaching periods and enrolment appointments separately. [Dates and deadlines](https://registrar.mcmaster.ca/dates-and-deadlines/) · [Class Search](https://registrar.mcmaster.ca/build-degree/class-search/)

1. Choose the teaching term and review the dates shown for each section. Open public **MyTimetable**, select the same term, generate a timetable and display the **Course Legend**.
2. Open the extension from that tab. In the timetable import controls, read the displayed guest schedule, review the linked lecture, tutorial and lab sections, and save. Import another displayed combination to add alternatives. You can also enter verified section data manually. Re-import when offerings change.
3. Review required courses, options within a requirement, and other courses. Check each eligibility explanation. A planned prerequisite can make a later choice conditional on completing the earlier course. Recheck the later term after changing your earlier plan. Use Mosaic for seats, permissions, reserved capacity and the final enrolment decision.

A section bundle contains all its teaching components. Add every meeting so that time conflicts can be checked. **TBA** requires further verification. A/B courses span terms and earn their course credit after the complete sequence. [MyTimetable guide](https://registrar.mcmaster.ca/build-degree/mytimetable/) · [Multi-term courses](https://registrar.mcmaster.ca/build-degree/multi-term/)

## Manual entry reference

The following rows illustrate the input format. Use the actual course list, section times and credit values from your own program and term.

| Field | Example |
| --- | --- |
| Requirement or overall audit | `Degree total \| Required \| 120 \| ANY \| audit` |
| Subject and level filters | `Upper-level electives \| Elective \| 6 \| SUBJECTS:LINGUIST; LEVEL:4; EXCEPT: LINGUIST 4Y06` |
| Official course units | `SGS 101 \| 0` |
| Non-course milestone | `Thesis defence \| thesis \| pending` |
| Award without a course code | `Approved external credit \| transfer \| approved \| 3` |
| Section bundle | `EXAMPLE 2A03 \| C01+T01 \| Mon 10:30-11:20; Fri 09:30-10:20 \| open` |

For a report's **outstanding** group, enter its remaining units. For an overall audit or cap, enter its full target or limit. Use official unit overrides for graduate courses, zero-unit courses and other exceptions.

## What the planner can verify

Extension version 0.6.1 searches public program pages first. If those pages are empty or unavailable, it checks the undergraduate advising PDF for the selected year. It compares the file with the indexed edition using SHA-256. If the file changes, the planner attempts a fresh extraction and asks for review. If the network is unavailable, the panel identifies any same-year local draft. A new year must have a matching published source. The planner never fills a gap with another year's rules.

Expand **Review these conditions** and the extracted text to compare the draft with the source. The review count groups topics and does not count every exception. Check the active year above the progress cards. Confirm partial rules before using them. **Sync now** leaves your saved plan in place. For graduate programs the directory can identify the degree and program type even if the relevant calendar cannot be verified. These details alone award no credit.

The table covers local undergraduate snapshots. Each row includes program, pathway, gateway and minor titles. A single recognized rule can be just a unit cap. Even an entry with explicit course codes can omit entire branches. See the [index documentation and rebuild steps](tools/README.md).

| Entry calendar | Titles | At least one draft rule | Includes explicit courses |
| --- | ---: | ---: | ---: |
| [2022–23](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf) | 308 | 268 | 239 |
| [2023–24](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf) | 308 | 267 | 239 |
| [2024–25](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf) | 314 | 272 | 241 |
| [2025–26](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf) | 322 | 283 | 266 |
| [2026–27](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf) | 334 | 294 | 280 |

Use the original program notes to check electives, grade requirements, placements, exceptions and milestones. Record a minor's total separately from the degree total. The published PDF is an advising edition. See the [Registrar](https://registrar.mcmaster.ca/undergraduate-calendar-overview/) for updates.

### Public data and permissions

The extension requests public pages at `registrar.mcmaster.ca`, `academiccalendars.romcmaster.ca` and `gs.mcmaster.ca` without sending sign-in cookies. Edge may ask for access to those sites when you update. It processes PDFs on this device using bundled [PDF.js 5.6.205](https://github.com/mozilla/pdf.js) from Mozilla, distributed under the [Apache 2.0 license](extension/vendor/pdfjs/LICENSE). No separate PDF reader is required.

On the authorized public MyTimetable tab, **Courses & schedule** and **Sync now** check for a visible guest Course Legend. Review and save to import that combination. Signed-in pages are excluded. Opening credit options for an undergraduate course looks for requisites in the teaching year's calendar. Those excerpts are for checking the rules you enter. Seats and registration decisions remain in Mosaic.

### Bring in completed courses

In **Edit profile**, select a plain TXT list of completed course codes or a CSV up to 1 MB with a header such as `Course,Units,Status` and entries like `EXAMPLE 1A03,3,Passed`. Review the merged course and unit fields before saving. This importer does not read PDF transcripts. For full requirements leave the full-calendar box checked. Clear it for the outstanding portion of an audit to avoid subtracting prior credit twice.

### Try an example across two terms

Use a separate test profile and the fictional data below. Save the first term, add its course, then enter the second term. A section row and a rule row go in different fields.

| Term | Section | Rule |
| --- | --- | --- |
| Fall 2026 | `EXAMPLE 2X03 \| C01+T01 \| Mon 09:00-09:50; Fri 10:30-11:20 \| open` | `EXAMPLE 2X03 \|` |
| Winter 2027 | `EXAMPLE 2XX3 \| C01 \| Mon 10:00-10:50 \| open` | `EXAMPLE 2XX3 \| EXAMPLE 2X03` |

The winter course is conditional on passing the fall course. Remove the fall course to see the winter plan flagged and excluded from projected credit. Adding the prerequisite back restores it if all other conditions still hold. Enter a second fall section with a Friday lab at 10:40 to check for a tutorial conflict. Use the eligibility, requirement and subject filters together. Missing information is flagged for review. The term selector shows planning periods, not a statement of open enrolment.

## Data and local checks

Profiles and saved timetables stay in the browser profile on this device. The public timetable reader imports the schedule you display. You can consult your personal Advisement Report separately in Mosaic. [Mosaic guide](https://registrar.mcmaster.ca/build-degree/mosaic/)

With Node.js installed, run `node --test tests/*.test.cjs` from the project folder. `node tests/preview.cjs` starts a standalone preview at `http://127.0.0.1:41830`. Load the browser extension to test importing a guest timetable.

With Playwright and Edge installed, `node tests/ui-smoke.cjs` checks English defaults, offline handling, filtering, confirmed swaps and cross-term changes. Run `node web/build-site.cjs` then `node tests/web-smoke.cjs` for 20 isolated browser checks. Add `--live` to test the deployed site.
