# Undergraduate calendar snapshots

The local index contains program titles, PDF page numbers, course codes, credit amounts and review flags. It does not certify graduation. Source PDFs and extracted page text stay outside the repository.

## Rebuild

Use Python 3.10 or newer with `pypdf==6.21.4`. Save these three official advising editions outside the checkout and pass their paths in the same order.

1. [2024–25 undergraduate calendar](https://registrar.mcmaster.ca/wp-content/uploads/2024/09/UGRD-Calendar-2024-2025-pdf-version-1.pdf)
2. [2025–26 undergraduate calendar](https://registrar.mcmaster.ca/wp-content/uploads/2025/06/ug-calendar-covers-web.pdf)
3. [2026–27 undergraduate calendar](https://academiccalendars.romcmaster.ca/mime/media/view/65/14891/ug-book-2026+pdf.pdf)

From the project root run

```sh
python -m pip install pypdf==6.21.4
python -B tools/regenerate_calendar.py ../ug-2024.pdf ../ug-2025.pdf ../ug-2026.pdf
python -B -m unittest discover -s tools -p "test_*.py"
node --test tests/*.test.cjs
```

Use `--output` with an existing scratch directory to compare the result first. Regeneration writes `extension/calendar-index.js` and `extension/calendar-digests.js`. Review changes to **both** files against the official PDFs before publishing. The digest identifies the exact PDF bytes and does not independently establish official provenance.

## Coverage and limitations

| Calendar | Program and pathway titles | With at least one parsed fact | With explicit course codes in rules | Draft facts |
| --- | ---: | ---: | ---: | ---: |
| 2024–25 | 314 | 272 | 241 | 2,936 |
| 2025–26 | 322 | 283 | 266 | 2,886 |
| 2026–27 | 334 | 294 | 280 | 3,073 |

Counts include minors, gateways and degree variants. The same program can appear in multiple calendars. An entry with a degree total or one course is still a partial extraction.

Across 970 program-year entries, 849 have draft rules. Of the other 121, 50 include an explicit minor total for reference. The optional `review.minorUnits` field is a note only, excluded from degree progress and rule counts. A single-subject minor requiring 24 units with a six-unit Level I cap implies at least 18 upper-level units. The remaining six are reviewed manually. Multi-subject options and admissions criteria are never converted into this minimum.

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
