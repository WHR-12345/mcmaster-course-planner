"""Synthetic generator regressions. No source PDFs required."""
import unittest

from regenerate_calendar import edition, rules


class CalendarExtraction(unittest.TestCase):
    def parse(self, text):
        return rules(2026, "Demonstration (B.Sc.)", text.splitlines())

    def test_alternative_with_wrapped_text(self):
        result, _ = self.parse("""REQUIREMENTS
9 units
• EXAMPLE 2AA3
• EXAMPLE 2BB3 - Example title (or EXAMPLE
2BC3)
• EXAMPLE 2CC3""")
        self.assertEqual(result, [
            ["R", 3, "EXAMPLE 2AA3"],
            ["O", 3, "EXAMPLE 2BB3", "EXAMPLE 2BC3"],
            ["R", 3, "EXAMPLE 2CC3"],
        ])

    def test_mismatched_amounts_and_conditional_substitution_are_manual(self):
        for tail in ("(or EXAMPLE 2ZZ6)", "(or EXAMPLE 2ZZ3 if approved)", "(except EXAMPLE 2CC3)"):
            result, review = self.parse("REQUIREMENTS\n3 units\n• EXAMPLE 2AA3 " + tail)
            self.assertFalse(result)
            self.assertEqual(review["omitted"], 1)

    def test_stream_courses_are_never_added_together(self):
        result, review = self.parse("""REQUIREMENTS
LEVEL II: 6 UNITS
3 units
• EXAMPLE 2AA3
Blue Stream
3 units
• EXAMPLE 2BB3
Orange Stream
3 units
• EXAMPLE 2CC3""")
        self.assertEqual(result, [["R", 3, "EXAMPLE 2AA3"]])
        self.assertIn("pathway", review["topics"])

    def test_new_cohort_does_not_merge_with_prior_intake(self):
        result, _ = self.parse("""REQUIREMENTS FOR STUDENTS WHO ENTERED PRIOR TO SEPTEMBER 2026
3 units
• EXAMPLE 2AA3
REQUIREMENTS FOR STUDENTS WHO ENTER IN SEPTEMBER 2026 OR
LATER
3 units
• EXAMPLE 2BB3
REQUIREMENTS FOR STUDENTS WHO ENTER IN SEPTEMBER 2027
3 units
• EXAMPLE 2CC3""")
        self.assertEqual(result, [["R", 3, "EXAMPLE 2BB3"]])

    def test_mixed_credits_are_not_a_course_count(self):
        result, _ = self.parse("""REQUIREMENTS
6 units
from
• EXAMPLE 2AA3
• EXAMPLE 2BB3
• EXAMPLE 2CC6""")
        self.assertEqual(result, [["C", 6, "EXAMPLE 2AA3", "EXAMPLE 2BB3", "EXAMPLE 2CC6"]])

    def test_tutorial_is_not_a_graded_course_or_a_forced_choice(self):
        block = "• EXAMPLE 2AA3\n• EXAMPLE 2BB3\n• EXAMPLE 2TT0"
        result, review = self.parse("REQUIREMENTS\n6 units\n" + block)
        self.assertEqual(result, [["R", 3, "EXAMPLE 2AA3"], ["R", 3, "EXAMPLE 2BB3"]])
        self.assertEqual(review["zero"], ["EXAMPLE 2TT0"])
        for heading in ("3 units", "6 units\nfrom"):
            result, review = self.parse("REQUIREMENTS\n" + heading + "\n" + block)
            self.assertEqual(result, [])
            self.assertEqual(review["zero"], [])

    def test_2023_wrapped_titles_select_current_entry_cohort_only(self):
        rows = []
        for page, cohort, code in [(190, "2022-23 OR EARLIER", "2AA3"), (191, "2023-24 OR LATER", "2BB3")]:
            heading = ["EXAMPLE (B.A.) - FOR STUDENTS", "WHO ENTERED THE PROGRAM IN " + cohort]
            rows.extend((page, 11, text) for text in heading)
            rows.append((page, 0, "\n".join(heading + ["REQUIREMENTS", "3 units", "• EXAMPLE " + code])))
        entries = edition(rows, 2023)
        self.assertEqual(len(entries), 1)
        self.assertEqual(entries[0][1:3], [191, [["R", 3, "EXAMPLE 2BB3"]]])

    def test_history_cohort_header_does_not_absorb_admissions(self):
        result, _ = rules(2022, "Honours History (B.A.)", [
            "REQUIREMENTS FOR STUDENTS WHO ENTER THE PROGRAM IN 2019-", "2020 OR LATER",
            "ADMISSION", "3 units", "• EXAMPLE 1AA3", "REQUIREMENTS", "120 units total",
            "3 units", "• EXAMPLE 2AA3", "REQUIREMENTS FOR STUDENTS WHO ENTERED PRIOR TO 2019",
            "3 units", "• EXAMPLE 2ZZ3",
        ])
        self.assertEqual(result, [["D", 120], ["R", 3, "EXAMPLE 2AA3"]])
