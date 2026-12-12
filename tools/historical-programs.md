# Historical undergraduate program checks

Run `node --test tests/historic-programs.test.cjs` from the repository root. This exercises the real directory fallback, calendar lookup, group reader and credit allocator in isolation from the network. No student data is needed.

## Sample and evidence

The fixed frame below contains 33 subject names in four broad strata. For each starting year in ascending order and each stratum in the listed order, rank unused names by the lowercase SHA-256 hex digest of the UTF-8 string `seed|year|stratum|name` and take the smallest. Remove that name from future draws. Use the standard B.Eng. heading including its co-op counterpart, the Honours B.Sc. heading for Science and the Honours B.A. heading otherwise. No replacements were made after drawing. This is a stratified pseudorandom sample from a limited frame. It cannot estimate accuracy across all faculties, minors, options, graduate programs or cohorts.

The reference values were transcribed from each year's original McMaster undergraduate PDF, inspected separately from the generated index. Pages count from 1 including covers. Links jump to the heading and the sampled requirements. Check intervening pages for degree totals and caps. A later edition cannot validate an earlier cohort. The PDF hashes pin the files used for this review. Offline tests compare these with the bundled digest manifest and do not redownload the sources.

| Edition | Program | PDF pages | Sampled facts in units |
| --- | --- | --- | --- |
| 2022–2023 | Mechanical Engineering, Mechanical Engineering Co-op (B.Eng.) | [108](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=108) | ENGINEER 2PX3 (3) · MECHENG 2C04 (4) · MECHENG 2W04 (4) |
| 2022–2023 | Honours Linguistics (B.A.) | [212](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=212)–[213](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=213) | 120 total, 48 Level I cap · 21 from LINGUIST 2D03, LINGUIST 2L03, LINGUIST 2PH3, LINGUIST 2SY3, LINGUIST 3A03, LINGUIST 3C03, LINGUIST 3I03, LINGUIST 3II3, LINGUIST 3M03 |
| 2022–2023 | Honours Astrophysics (B.Sc.) | [308](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=308)–[309](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=309) | 120 total, 48 Level I cap · ASTRON 2E03 (3) · ASTRON 3X03 (3) · MATH 2X03 (3) |
| 2022–2023 | Honours Health and Society (B.A.) | [354](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=354)–[355](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf#page=355) | 120 total, 48 Level I cap · HLTHAGE 2B03 (3) · HLTHAGE 2A03 (3) · 3 from HLTHAGE 3B03, HLTHAGE 3G03 |
| 2023–2024 | Mechatronics Engineering, Mechatronics Engineering Co-op (B.Eng.) | [77](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf#page=77) | MATH 2Z03 (3) · ENGPHYS 2CD4 (4) · MECHENG 2BA3 (3) |
| 2023–2024 | Honours Philosophy (B.A.) | [215](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf#page=215)–[216](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf#page=216) | 120 total, 48 Level I cap · 3 from PHILOS 3HH3, PHILOS 3SR3 · 3 from PHILOS 3B03, PHILOS 3NN3, PHILOS 3VV3, PHILOS 3WP3, PHILOS 3YY3 |
| 2023–2024 | Honours Biology and Mathematics (B.Sc.) | [239](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf#page=239)–[240](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf#page=240) | 120 total, 48 Level I cap · BIOLOGY 2C03 (3) · 6 from BIOLOGY 2A03, BIOLOGY 2B03, BIOLOGY 2D03, BIOLOGY 2EE3, BIOLOGY 2F03 · STATS 2D03 (3) |
| 2023–2024 | Honours Political Science (B.A.) | [374](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf#page=374) | 120 total, 48 Level I cap · POLSCI 2O06 (6) |
| 2024–2025 | Civil Engineering, Civil Engineering Co-op (B.Eng.) | [182](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf#page=182) | CIVENG 2B04 (4) · CIVENG 2P04 (4) · MATH 2Z03 (3) |
| 2024–2025 | Honours Art History (B.A.) | [135](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf#page=135) | 120 total, 48 Level I cap · mixed list requires review |
| 2024–2025 | Honours Physics (B.Sc.) | [333](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf#page=333) | 120 total, 48 Level I cap · PHYSICS 2BB3 (3) · MATH 2X03 (3) · PHYSICS 3MM3 (3) |
| 2024–2025 | Honours Sociology (B.A.) | [418](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf#page=418)–[419](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf#page=419) | 120 total, 48 Level I cap · SOCIOL 2KK3 (3) · SOCIOL 2Z03 (3) · SOCIOL 3FF3 (3) |
| 2025–2026 | Materials Engineering, Materials Engineering Co-op (B.Eng.) | [111](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf#page=111) | MATLS 2A04 (4) · MATLS 2Q03 (3) · CHEMENG 2O04 (4) |
| 2025–2026 | Honours Media Arts (B.A.) | [215](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf#page=215)–[216](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf#page=216) | 120 total, 48 Level I cap · CMST 1A03 (3) · CMST 3II3 (3) · HUMAN 2CP3 (3) |
| 2025–2026 | Honours Life Sciences (B.Sc.) | [319](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf#page=319)–[321](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf#page=321) | 120 total, 48 Level I cap · LIFESCI 2A03 (3) · STATS 2B03 (3) · 3 from LIFESCI 3P03, LIFESCI 3PP3 |
| 2025–2026 | Honours Anthropology (B.A.) | [395](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf#page=395) | 120 total, 48 Level I cap · ANTHROP 2E03 (3) · ANTHROP 2PA3 (3) · ANTHROP 3PD3 (3) |
| 2026–2027 | Engineering Physics, Engineering Physics Co-op (B.Eng.) | [108](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=108)–[109](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=109) | ENGPHYS 2A04 (4) · ENGPHYS 2QM3 (3) · ENGINEER 2PX3 (3) |
| 2026–2027 | Honours History (B.A.) | [240](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=240)–[241](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=241) | 120 total, 48 Level I cap · HUMAN 2CP3 (3) |
| 2026–2027 | Honours Chemistry (B.Sc.) | [299](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=299)–[300](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=300) | 120 total, 48 Level I cap · 3 from CHEM 2A03, CHEM 2AA3 · 3 from CHEM 3AA3, CHEMBIO 3AA3 |
| 2026–2027 | Honours Psychology, Neuroscience & Behaviour (B.A.) | [457](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=457)–[458](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf#page=458) | 120 total, 48 Level I cap · PNB 2XA3 (3) · PNB 2XF3 (3) · PNB 3XE3 (3) · PNB 2XT0 (0) |

The 20 checks cover 49 distinct fixed-course or finite-choice requirements, 15 degree totals and 15 Level I caps. Each selected requirement is tested with completed, permitted planned and blocked planned courses. For the Art History sample, the two degree rules and a manual-review warning are checked. The test does not claim to solve the 18-unit list combining subject and named-course alternatives. The final Psychology sample also verifies that the zero-unit tutorial remains visible.

These are targeted checks of specific facts. Both print editions and automatically extracted groups can be incomplete. For example, some adjacent headings and course lists do not reconcile by simple addition in 2023 Mechatronics on page 77, 2023 Philosophy on page 216 and 2025 Media Arts on page 216. Do not infer fixed requirements from those blocks. The checks cannot determine admission, exemptions, availability, progression, GPA, co-op completion or graduation.

## Offline reference data

The PDF entries hold the official URL and SHA-256. Each case lists the calendar start year, official heading, heading page, requirement page and selected facts. Each target holds required units, units per course and the exact candidate codes. Absent fields mean no claim is tested for that fact.

```json
{
  "seed": "McMaster-2022-2026-v0.6.1",
  "frame": [
    ["Engineering",["Chemical Engineering","Civil Engineering","Computer Engineering","Electrical Engineering","Engineering Physics","Materials Engineering","Mechanical Engineering","Mechatronics Engineering","Software Engineering"]],
    ["Humanities",["Art History","Communication Studies","English and Cultural Studies","French","History","Linguistics","Media Arts","Philosophy"]],
    ["Science",["Astrophysics","Biochemistry","Biology and Mathematics","Chemical Biology","Chemistry","Life Sciences","Mathematics and Statistics","Mathematics and Physics","Physics"]],
    ["Social sciences",["Anthropology","Economics","Health and Society","Political Science","Psychology, Neuroscience & Behaviour","Social Psychology","Sociology"]]
  ],
  "pdf": {
    "2022": ["https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf","c28df909a5d59884739cbd44884a6243641cf7e737d60da5c71a897ed5317b3a"],
    "2023": ["https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf","a83fe963cf3aed4bdfdd8b8783346c830d8c050999346f5ddd7249411fe30ae1"],
    "2024": ["https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf","b9c5a7446c619fe184397d03cd19d8919fddc34536f1feade9a397dc63179f2b"],
    "2025": ["https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf","44d801f297a1a258c919d8d9fba283866613fdcda991680c320efc15f55cd7de"],
    "2026": ["https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf","a58138ecdcbb919058f448ac11ca7b5ca47c02e9898f37508f83762d8a927ad0"]
  },
  "cases": [
    {"year":2022,"name":"Mechanical Engineering, Mechanical Engineering Co-op (B.Eng.)","title":108,"page":108,"targets":[[3,3,"ENGINEER 2PX3"],[4,4,"MECHENG 2C04"],[4,4,"MECHENG 2W04"]]},
    {"year":2022,"name":"Honours Linguistics (B.A.)","title":212,"page":213,"degree":120,"cap":48,"targets":[[21,3,"LINGUIST 2D03","LINGUIST 2L03","LINGUIST 2PH3","LINGUIST 2SY3","LINGUIST 3A03","LINGUIST 3C03","LINGUIST 3I03","LINGUIST 3II3","LINGUIST 3M03"]]},
    {"year":2022,"name":"Honours Astrophysics (B.Sc.)","title":308,"page":309,"degree":120,"cap":48,"targets":[[3,3,"ASTRON 2E03"],[3,3,"ASTRON 3X03"],[3,3,"MATH 2X03"]]},
    {"year":2022,"name":"Honours Health and Society (B.A.)","title":354,"page":355,"degree":120,"cap":48,"targets":[[3,3,"HLTHAGE 2B03"],[3,3,"HLTHAGE 2A03"],[3,3,"HLTHAGE 3B03","HLTHAGE 3G03"]]},
    {"year":2023,"name":"Mechatronics Engineering, Mechatronics Engineering Co-op (B.Eng.)","title":77,"page":77,"targets":[[3,3,"MATH 2Z03"],[4,4,"ENGPHYS 2CD4"],[3,3,"MECHENG 2BA3"]]},
    {"year":2023,"name":"Honours Philosophy (B.A.)","title":215,"page":216,"degree":120,"cap":48,"targets":[[3,3,"PHILOS 3HH3","PHILOS 3SR3"],[3,3,"PHILOS 3B03","PHILOS 3NN3","PHILOS 3VV3","PHILOS 3WP3","PHILOS 3YY3"]]},
    {"year":2023,"name":"Honours Biology and Mathematics (B.Sc.)","title":239,"page":240,"degree":120,"cap":48,"targets":[[3,3,"BIOLOGY 2C03"],[6,3,"BIOLOGY 2A03","BIOLOGY 2B03","BIOLOGY 2D03","BIOLOGY 2EE3","BIOLOGY 2F03"],[3,3,"STATS 2D03"]]},
    {"year":2023,"name":"Honours Political Science (B.A.)","title":374,"page":374,"degree":120,"cap":48,"targets":[[6,6,"POLSCI 2O06"]]},
    {"year":2024,"name":"Civil Engineering, Civil Engineering Co-op (B.Eng.)","title":182,"page":182,"targets":[[4,4,"CIVENG 2B04"],[4,4,"CIVENG 2P04"],[3,3,"MATH 2Z03"]]},
    {"year":2024,"name":"Honours Art History (B.A.)","title":135,"page":135,"degree":120,"cap":48,"targets":[],"manual":true},
    {"year":2024,"name":"Honours Physics (B.Sc.)","title":333,"page":333,"degree":120,"cap":48,"targets":[[3,3,"PHYSICS 2BB3"],[3,3,"MATH 2X03"],[3,3,"PHYSICS 3MM3"]]},
    {"year":2024,"name":"Honours Sociology (B.A.)","title":418,"page":419,"degree":120,"cap":48,"targets":[[3,3,"SOCIOL 2KK3"],[3,3,"SOCIOL 2Z03"],[3,3,"SOCIOL 3FF3"]]},
    {"year":2025,"name":"Materials Engineering, Materials Engineering Co-op (B.Eng.)","title":111,"page":111,"targets":[[4,4,"MATLS 2A04"],[3,3,"MATLS 2Q03"],[4,4,"CHEMENG 2O04"]]},
    {"year":2025,"name":"Honours Media Arts (B.A.)","title":215,"page":216,"degree":120,"cap":48,"targets":[[3,3,"CMST 1A03"],[3,3,"CMST 3II3"],[3,3,"HUMAN 2CP3"]]},
    {"year":2025,"name":"Honours Life Sciences (B.Sc.)","title":319,"page":321,"degree":120,"cap":48,"targets":[[3,3,"LIFESCI 2A03"],[3,3,"STATS 2B03"],[3,3,"LIFESCI 3P03","LIFESCI 3PP3"]]},
    {"year":2025,"name":"Honours Anthropology (B.A.)","title":395,"page":395,"degree":120,"cap":48,"targets":[[3,3,"ANTHROP 2E03"],[3,3,"ANTHROP 2PA3"],[3,3,"ANTHROP 3PD3"]]},
    {"year":2026,"name":"Engineering Physics, Engineering Physics Co-op (B.Eng.)","title":108,"page":109,"targets":[[4,4,"ENGPHYS 2A04"],[3,3,"ENGPHYS 2QM3"],[3,3,"ENGINEER 2PX3"]]},
    {"year":2026,"name":"Honours History (B.A.)","title":240,"page":241,"degree":120,"cap":48,"targets":[[3,3,"HUMAN 2CP3"]]},
    {"year":2026,"name":"Honours Chemistry (B.Sc.)","title":299,"page":300,"degree":120,"cap":48,"targets":[[3,3,"CHEM 2A03","CHEM 2AA3"],[3,3,"CHEM 3AA3","CHEMBIO 3AA3"]]},
    {"year":2026,"name":"Honours Psychology, Neuroscience & Behaviour (B.A.)","title":457,"page":458,"degree":120,"cap":48,"targets":[[3,3,"PNB 2XA3"],[3,3,"PNB 2XF3"],[3,3,"PNB 3XE3"]],"zero":"PNB 2XT0"}
  ]
}
```
