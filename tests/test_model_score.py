import sys
import unittest
from fractions import Fraction
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.github/scripts'))
from model_score import model_score, published_files


class ModelScore(unittest.TestCase):
    def setUp(self):
        self.selection = {'A-1': 'Challenge', 'A-2': 'Challenge', 'B-1': 'Challenge',
                          'C-1': 'Archive', 'D-1': 'Control'}
        self.tasks = [dict(id=key, f=key[0], dir='max', l='0', s='1', t='2', x=x)
                      for key, x in zip(self.selection, ['1', '100001/100000', '0', '2', '2'])]

    def test_equal_weight_before_rounding(self):
        # Two instances from A, one from B, no bonus for passing the reference.
        expected = (60 + Fraction('60.0004') + 0) / 3
        self.assertEqual(model_score(self.tasks, self.selection), expected)

    def test_requires_exactly_one_result_per_challenge(self):
        for tasks in (self.tasks[1:], self.tasks + self.tasks[:1],
                      [dict(self.tasks[0], x=None)] + self.tasks[1:]):
            with self.assertRaises(ValueError):
                model_score(tasks, self.selection)

    def test_published_model_score(self):
        for path, expected in published_files().items():
            self.assertEqual(path.read_text(), expected, path.name)


if __name__ == '__main__':
    unittest.main()
