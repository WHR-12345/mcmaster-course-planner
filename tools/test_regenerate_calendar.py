"""Synthetic generator regressions. No source PDFs required."""
import unittest

from regenerate_calendar import rules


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
