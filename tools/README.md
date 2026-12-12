# Undergraduate calendar snapshots

The local index contains program titles, PDF page numbers, course codes, credit amounts and review flags. It does not certify graduation. Source PDFs and extracted page text stay outside the repository.

## Rebuild

Use Python 3.10 or newer with `pypdf==6.21.4`. Save these five official advising editions outside the checkout and pass their paths in the same order. The [Registrar's archive](https://registrar.mcmaster.ca/undergraduate-calendar-overview/) lists historical editions. These PDFs are abridged, so check the corresponding full Academic Calendar and the student's Academic Advisement Report before making registration decisions.

1. [2022–23 undergraduate calendar](https://registrar.mcmaster.ca/wp-content/uploads/2022/09/2022-2023_UG_Calendar-1.pdf)
2. [2023–24 undergraduate calendar](https://registrar.mcmaster.ca/wp-content/uploads/2023/08/UGRD-2023-Calendar-PDF.pdf)
3. [2024–25 undergraduate calendar](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf)
4. [2025–26 undergraduate calendar](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf)
5. [2026–27 undergraduate calendar](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf)

From the project root run

```sh
python -m pip install pypdf==6.21.4
python -B tools/regenerate_calendar.py ../ug-2022.pdf ../ug-2023.pdf ../ug-2024.pdf ../ug-2025.pdf ../ug-2026.pdf
python -B -m unittest discover -s tools -p "test_*.py"
node --test tests/*.test.cjs
```

Use `--output` with an existing scratch directory to compare the result first. Regeneration writes `extension/calendar-index.js` and `extension/calendar-digests.js`. Review changes to **both** files against the official PDFs before publishing. The digest identifies the exact PDF bytes and does not independently establish official provenance.

## Coverage and limitations

| Calendar | Program and pathway titles | With at least one parsed fact | With explicit course codes in rules | Draft facts |
| --- | ---: | ---: | ---: | ---: |
| 2022–23 | 308 | 268 | 239 | 2,949 |
| 2023–24 | 308 | 267 | 239 | 2,956 |
| 2024–25 | 314 | 272 | 241 | 2,972 |
| 2025–26 | 322 | 283 | 266 | 2,955 |
| 2026–27 | 334 | 294 | 280 | 3,148 |
| Total | 1,586 | 1,384 | 1,265 | 14,980 |

Counts include minors, gateways and degree variants. The same program can appear in multiple calendars. An entry with a degree total or one course is still a partial extraction.

Of the 202 entries without draft rules, 84 include an explicit minor total for reference. The optional `review.minorUnits` field is a note only, excluded from degree progress and rule counts. A single-subject minor requiring 24 units with a six-unit Level I cap implies at least 18 upper-level units. The remaining six are reviewed manually. Multi-subject options and admissions criteria are never converted into this minimum.

The 2022–23 and 2023–24 Computer Science minor sections specify 24 units. Later editions have a 30-unit intake with different requirements. The 2023–24 Honours Mathematics and Statistics core list includes STATS 2DA3 while the 2022–23 list does not. Both distinctions have regression tests. The same-year tests also check the special 2023–24 English cohort headings and separate the zero-credit PNB tutorial from its 18 graded units.

Each entry is `[title, page, facts, review]`. Page numbers are one-based PDF viewer pages. The facts use the following tags.

| Tag | Interpretation |
| --- | --- |
| D, L | Degree total and Level I cap, audited separately |
| R | A required course with a known credit value |
| O | A selection among equal-credit courses |
| C | A credit target with a mixed-credit list, without an implied course count |
| S | One subject within a continuous range of levels |
| U | The advanced mathematics or statistics group with a separate communication check |

`review.omitted` counts unconverted unit blocks in the selected section. It excludes whole pathways or cohorts deliberately skipped. A value of zero does not mean the program was fully parsed. `review.topics` identifies areas requiring manual review. `review.zero` preserves explicitly identified non-credit courses for follow-up. Recommendations for admission gateways are not mandatory degree rules.

## Updating the extraction

Check the new cover, page ranges, typography and repeated cohort headings before extending `YEARS`. Review department-specific streams and course substitutions, including wrapped titles, clinical training, credit caps and nested communication rules. Compare the new index with the previously shipped versions. Update the year registry in `extension/calendar.js`, any separately curated program rules, and regression tests. Generated facts intentionally leave conditional and unsupported language for human review. Never reuse another entry year's requirements.
