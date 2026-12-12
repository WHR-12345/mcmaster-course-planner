# Historical schedule checks

[Run the Node tests](../tests/historic-schedules.test.cjs) with `node --test tests/historic-schedules.test.cjs`. Checked against public McMaster course outlines and an instructor’s archived course page on 12 December 2026. All times are local to Hamilton. Use the **teaching term inside each document**. Some upload paths and PDF metadata have unrelated years.

These are time-overlap checks. The 16 course examples supply 47 meeting combinations. The tests compare every pair of different courses in the same sample term, in both directions. They use no seat information, student records or assumed prerequisites. Each fixture has an internal ID, not a Mosaic class number. The source documents give the meeting times. The expected overlaps are manual comparisons of those times, not a registrar record of actual enrolment.

| Teaching term | Bundles | Pairs | Overlap | No overlap | Example |
| --- | ---: | ---: | ---: | ---: | --- |
| Winter 2022 | 5 | 9 | 1 | 8 | ECON T01 and ANTHROP lecture overlap on Monday. ECON C02/T02 avoids this. |
| Fall 2023 | 13 | 47 | 4 | 43 | The PROCTECH Monday lab starting at 15:00 intersects the end of the 14:30 GENTECH tutorial. |
| Fall 2024 | 7 | 10 | 3 | 7 | Moving the MATH tutorial to Tuesday frees IBEHS T01. IBEHS T05 still intersects Friday’s MATH lecture. |
| Fall 2025 | 11 | 43 | 5 | 38 | CIVENG and ENGPHYS L02 both meet on Thursday afternoon. |
| Winter 2026 | 11 | 35 | 7 | 28 | ENGPHYS lab intersects two Commerce lectures. The Monday ENGPHYS tutorial overlaps 2KA3 section 3. |
| **Total** | **47** | **144** | **20** | **124** | The suite also checks switching and removing a tutorial and isolating earlier study years. |

## Evidence by course

Times are transcribed in the test. Course links identify the source page for each fixture.

| Term | Public source | Fixture and scope |
| --- | --- | --- |
| Winter 2022 | [ECON 2Z03](https://maxlab.mcmaster.ca/economics/courses/intermediate-microeconomics-i/econ2z03-c01-c02-outline-zhen-he-winter-2022/%40%40display-file/outline_file/Econ2Z03%20C01%20%26%20C02%20Outline%20Zhen%20He%20Winter%202022.pdf#page=1) | E1 and E2 pair each lecture with its designated tutorial. The second tutorial ends exactly when the lecture starts. |
| Winter 2022 | [ANTHROP 2U03](https://facsocsci.mcmaster.ca/anthropology/courses/plagues-and-people/2u03-avery-winter-2022/%40%40display-file/outline_file/2U03%20Avery%20-%20Winter%202022.pdf#page=1) | A uses the three lecture periods. |
| Winter 2022 | [POLSCI 2H03](https://facsocsci.mcmaster.ca/political-science/courses/globalization-and-the-state/2021-22-winter-polsci-2h03-c01-andrews/%40%40display-file/outline_file/2H03outlinet2_2122%20Andrews.pdf#page=1) | P uses the Monday and Tuesday lectures. |
| Winter 2022 | [HLTHAGE 2F03](https://facsocsci.mcmaster.ca/health-aging-society/courses/aging-and-health-care-systems/2022-winter-hlthage-2f03-c01-razavi/%40%40display-file/outline_file/HLTHAGE_2F03%20_Razavi_Winter%202022.pdf#page=1) | H reserves Friday as the instructor requests, even though the slot was not used weekly. |
| Fall 2023 | [MECHENG 2Q04](https://www.eng.mcmaster.ca/app/uploads/2024/01/Course-Outline-2023-2024-ME-2Q04-NG-2023-09-14.pdf#page=2) | M includes the Friday hybrid meeting. |
| Fall 2023 | [PROCTECH 2CE3](https://www.eng.mcmaster.ca/app/uploads/2024/01/PROCTECH-2CE3-Fall-2023.pdf#page=1) | P plus day and starting hour distinguishes all seven lab windows. The outline does not pair those hours with numbered lab sections. |
| Fall 2023 | [GENTECH 3LS3](https://www.eng.mcmaster.ca/app/uploads/2024/06/GENTECH-3LS3-Fall-2023.pdf#page=1) | G1–G5 include synchronous online tutorials. |
| Fall 2024 | [MATH 2R03](https://ms.mcmaster.ca/~vantuyl/courses/oldcourses/2024_fall_math2R03.html) | M1 and M2 are the two C01 tutorial options. This is the archived instructor page. |
| Fall 2024 | [IBEHS 4P04](https://www.eng.mcmaster.ca/app/uploads/2024/01/IBEHS-4P04-Course-Outline-Fall-2024-.pdf#page=1) | I1–I5 cover the five weekly design studios. |
| Fall 2025 | [CIVENG 2A03](https://www.eng.mcmaster.ca/app/uploads/2024/01/CIVENG-2A03-Course-Outline-Fall-2025.pdf#page=1) | C1–C3 combine the lecture and T01 with each published lab time for comparison. T02 is omitted because the printed late-evening time was not corroborated. |
| Fall 2025 | [IBEHS 3A03](https://www.eng.mcmaster.ca/app/uploads/2024/01/IBEHS3A03_2025_Course_Outline-1.pdf#page=1) | I1–I4 use the four listed tutorial windows. |
| Fall 2025 | [IBEHS 4QZ3](https://www.eng.mcmaster.ca/app/uploads/2024/01/IBEHS_204QZ3_20Course_20Outline_20F2025_20-_20Public_20Posting_20Sept_201-1.pdf#page=1) | Q includes the Tuesday tutorial. |
| Fall 2025 | [ENGPHYS 3BA3](https://www.eng.mcmaster.ca/app/uploads/2024/01/EP3BA3-CourseOutline-2025-v4.pdf#page=1) | E1–E3 pair C01 with each lab window. |
| Winter 2026 | [ENGPHYS 3PN4](https://www.eng.mcmaster.ca/app/uploads/2024/01/3PN4-Course-Outline-2026.pdf#page=1) | E uses C01, T01 and L01. |
| Winter 2026 | [COMMERCE 2BC3](https://ug.degroote.mcmaster.ca/wp-content/uploads/sites/91/2025/12/COMM-2BC3-W26-course-outline-OBrady.pdf#page=1) | B2–B6 use the five published lecture and tutorial pairs. |
| Winter 2026 | [COMMERCE 2KA3](https://ug.degroote.mcmaster.ca/wp-content/uploads/sites/91/2026/01/COMM-2KA3-W26-course-outline-Elgamal.pdf#page=2) | K1–K5 use the section table on PDF page 2. |

## Limits

This sample covers one teaching term per year. It is not a complete timetable archive. No archived class search, section-linkage permission, seat count, holiday, rotating lab week or later cancellation is inferred. An intersection is a potential conflict in the published slots. A clear pair does not establish that both courses can be taken. The production planner never loads these historical fixtures as upcoming offerings. Check actual enrolment and linked activities in [MyTimetable](https://registrar.mcmaster.ca/build-degree/class-search/).
