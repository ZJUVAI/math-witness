import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.github/scripts'))
from site_assets import SITE, SHORTLIST, assets, digest


class SiteAssets(unittest.TestCase):
    def test_build_is_current(self):
        for path, expected in assets().items():
            self.assertEqual(digest((SITE / path).read_bytes()), digest(expected), path)

    def test_listing_and_prompts_match_frozen_tasks(self):
        raw = (SITE / 'data.js').read_bytes()
        source = json.loads(raw.split(b' = ', 1)[1].strip()[:-1])
        listing = json.loads((SITE / 'listing.js').read_bytes().split(b'window.atlas=', 1)[1].strip()[:-1])
        tasks = {t['id']: t for t in listing['tasks']}
        for task in source['tasks']:
            key = task['id']
            if task['group'] == 'Challenge' or task.get('historyRevision') or key == 'PK24-106':
                item = dict(tasks[key])
                if key not in SHORTLIST:
                    spec = item.pop('spec')
                    data = (SITE / 'views' / (spec + '.json')).read_bytes()
                    self.assertEqual(digest(data), spec)
                    item['prompt'] = json.loads(data)[key]
                self.assertEqual(item['prompt'], task['prompt'])
                for field, value in item.items():
                    self.assertEqual(value, task[field], (key, field))
        summary = json.loads(json.loads((SITE / 'standings.json').read_bytes())['payload'])
        for user in summary['users']:
            profile = json.loads((SITE / 'views' / (user['profile'] + '.json')).read_bytes())
            self.assertTrue(all(h['task'] in tasks for h in profile['history']))
