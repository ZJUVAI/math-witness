"""Check the published generation and guard against split result metadata."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/judge'))
from board import validate_frames, validated_atlas
from core import SITE, sha
from standings import board


def snapshot():
    rev = json.loads((SITE / 'revision.json').read_bytes())['revision']
    payload = (SITE / 'updates' / (rev + '.json')).read_bytes()
    if sha(payload) != rev:
        raise ValueError('Stale revision')
    return json.loads(payload)


class PublishedResults(unittest.TestCase):
    def test_all_base_scenes(self):
        raw = (SITE / 'data.js').read_bytes()
        self.assertIn(f'name="atlas-base" content="{sha(raw)}"', (SITE / 'index.html').read_text())
        for task in json.loads(raw.split(b' = ', 1)[1].strip()[:-1])['tasks']:
            key = task['id']
            with self.subTest(task=key):
                data = (SITE / 'scenes' / (key + '.json')).read_bytes()
                self.assertEqual(sha(data)[:16], task['revision'])
                validate_frames(key, json.loads(data), task['frames'])

    def test_published_standings(self):
        feed = snapshot()
        atlas = validated_atlas(SITE, feed)
        self.assertEqual(board(atlas['tasks']), feed['users'])

    def test_one_changed_display_name_blocks_publication(self):
        feed = snapshot()
        item = feed['changes'][0]
        item['frames'][0]['who'] += ' (legacy)'
        with self.assertRaisesRegex(RuntimeError, 'Result mismatch on ' + item['id'] + ' / .* / who'):
            validated_atlas(SITE, feed)


if __name__ == '__main__':
    unittest.main()
