"""Regression checks for family credits and independent instance ranks."""
import sys
import unittest
from fractions import Fraction as F
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/judge'))
from standings import board, display_points, rank


def task(key, *results, minimize=False, group='Challenge'):
    # Invert the public curve for L=0, S=60, T=100, reflecting for minimization.
    d = -1 if minimize else 1
    frames = []
    for i, (user, points) in enumerate(results):
        x = F(points)
        value = 100 * x / (x + 40) if x <= 60 else x
        frames.append(dict(author=user, who=user, key=str(i), value=str(d * value)))
    return dict(id=key, f=key.split('-')[0], group=group, frames=frames,
                dir='min' if minimize else 'max', l=0, s=d * 60, t=d * 100)


class CommunityTest(unittest.TestCase):
    def test_bonus(self):
        for s, expected in [(0, '0'), (30, '30'), (60, '60'), (70, '80'),
                            (80, '100'), (100, '140')]:
            u, = board([task('A-1', ('alice', s))])
            self.assertEqual((u['points'], u['matched'], u['breakthroughs']),
                             (expected, int(s == 60), int(s > 60)))
            self.assertEqual(u['history'][0]['familyPoints'], expected)

    def test_one_credit_across_sizes_retries_and_equal_results(self):
        tasks = [task('A-2', ('alice', 45), ('alice', 70), ('alice', 70)),
                 task('A-1', ('alice', 70), minimize=True),
                 task('B-1', ('alice', 60)),
                 task('C-1', ('alice', 100), group='Control'),
                 task('D-1', ('alice', 100), group='Archive')]
        for ordered in (tasks, tasks[::-1]):
            u, = board(ordered)
            self.assertEqual((u['points'], u['families'], u['verified'], u['sizes']),
                             ('140', 2, 7, 5))
            counted = [(h['task'], h['familyPoints']) for h in u['history']
                       if h['familyPoints'] is not None]
            self.assertEqual(sorted(counted), [('A-1', '80'), ('B-1', '60')])
            self.assertEqual((u['matched'], u['breakthroughs']), (1, 1))

    def test_tie_breakers_and_shared_places(self):
        first = task('A-1', ('b', 60), ('c', 40), ('d', 40), ('a', 70), ('e', 0))
        second = task('B-1', ('b', 20), ('c', 40), ('d', 40))
        users = board([first, second])
        self.assertEqual([(u['id'], u['rank']) for u in users],
                         [('a', 1), ('b', 2), ('c', 3), ('d', 3), ('e', 5)])

    def test_exact_before_rounding(self):
        a = task('A-1', ('a', '30.004'), ('b', '30.003'))
        b = task('B-1', ('a', '30.004'), ('b', '30.003'))
        self.assertEqual([(u['points'], u['rank']) for u in board([a,b])],
                         [('60.01', 1), ('60.01', 2)])
        self.assertEqual(display_points(F('100.001')), '100.00')
        self.assertEqual(display_points(F('1.005')), '1.01')
        self.assertEqual(display_points(F('0.001')), '<0.01')

    def test_instance_and_model_ranks_are_independent(self):
        t = task('A-1', ('a', 70), ('b', 70), ('b', 50), ('c', 60), minimize=True)
        t['frames'].append(dict(key='sol', value='-70'))
        data = dict(tasks=[t, task('A-2', ('c', 90))])
        rank(data)
        self.assertEqual([f.get('place') for f in t['frames']], [1, 1, None, 4, 1])
        self.assertEqual(t['frames'][3]['rank'], 3)
        self.assertEqual(data['users'][0]['id'], 'c')
        self.assertEqual(data['users'][0]['points'], '120')
        self.assertEqual(data['users'][0]['matched'], 0)


if __name__ == '__main__':
    unittest.main()
