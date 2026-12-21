from datetime import date

from django.test import SimpleTestCase

from core.views import _completed_week_periods


class WeeklyReportPeriodTests(SimpleTestCase):
    def test_only_full_seven_day_periods_are_returned(self):
        start = date(2025, 1, 1)

        self.assertEqual(
            _completed_week_periods(start, date(2025, 1, 6)),
            [],
        )
        self.assertEqual(
            _completed_week_periods(start, date(2025, 1, 7)),
            [(1, date(2025, 1, 1), date(2025, 1, 7))],
        )
        self.assertEqual(
            _completed_week_periods(start, date(2025, 1, 14)),
            [
                (1, date(2025, 1, 1), date(2025, 1, 7)),
                (2, date(2025, 1, 8), date(2025, 1, 14)),
            ],
        )
