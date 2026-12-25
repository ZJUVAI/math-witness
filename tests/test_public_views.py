"""Release checks for the read-only projections of a verified generation."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/judge'))
from board import enc, validated_atlas, emit
from core import SITE, sha
import hosted
from public_views import project
from rendered_result import enrich
from projections import PROJECTIONS


class BrowserViews(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rev = json.loads((SITE / 'revision.json').read_bytes())['revision']
        cls.feed = json.loads((SITE / 'updates' / (cls.rev + '.json')).read_bytes())
        cls.files = project(SITE, cls.feed, cls.rev)

    def asset(self, key):
        data = self.files['views/' + key + '.json']
        self.assertEqual(sha(data), key)
        return json.loads(data)

    def test_full_round_trip(self):
        for path, expected in self.files.items():
            self.assertEqual((SITE / path).read_bytes(), expected, path)
        doc = json.loads(self.files['standings.json'])
        self.assertEqual(sha(doc['payload'].encode()), doc['digest'])
        meta = json.loads(doc['payload'])
        self.assertEqual(meta['revision'], self.rev)
        users = []
        for u in meta['users']:
            self.assertNotIn('history', u)
            profile = self.asset(u.pop('profile'))
            self.assertEqual(u['id'], profile['id'])
            users.append(dict(u, history=profile['history']))
        self.assertEqual(users, self.feed['users'])
        catalog = self.asset(meta['catalog'])
        changes = {r['id']:r for r in self.feed['changes']}
        atlas = validated_atlas(SITE, self.feed)
        self.assertEqual(set(catalog), {t['id'] for t in atlas['tasks']})
        for task in atlas['tasks']:
            key = task['id']
            row = catalog[key]
            source = (changes[key]['scene'] if key in changes else
                      json.loads((SITE / 'scenes' / (key+'.json')).read_bytes()))
            frames = [self.asset(f.pop('asset')) for f in row['frames']]
            self.assertEqual(row['frames'], task['frames'], key)
            self.assertEqual(frames, source['frames'], key)
            if task.get('objectOnly'):
                # Standalone frames carry the projection instead of a second instance download.
                self.assertIsNone(row['instance'], key)
                self.assertIn(key, PROJECTIONS)
                for frame in frames:
                    rebuilt = dict(raw=frame['raw'], value=frame['value'])
                    enrich(key, rebuilt)
                    self.assertEqual(frame.get('drawing'), rebuilt.get('drawing'), key)
            elif 'instance' in source:
                self.assertEqual(self.asset(row['instance']), source['instance'])

    def test_wrong_snapshot_never_published(self):
        with self.assertRaises(RuntimeError):
            project(SITE, self.feed, '0'*64)

    def test_new_result_and_summary_are_in_same_tree(self):
        feed = json.loads(enc(self.feed))
        c = next(c for c in feed['changes'] if any(f.get('author') for f in c['scene']['frames']))
        old = next(f for f in c['scene']['frames'] if f.get('author'))
        frame = dict(old, key='test-result', author='fixture', who='Fixture')
        feed = emit(SITE,feed,c['id'],frame)
        staged = {}
        def api(path, data):
            if path=='git/trees':
                self.assertEqual(data['base_tree'],'parent-tree')
                staged.update((item['path'],item) for item in data['tree'])
            return {'sha':'mock'}
        with patch.object(hosted,'api',side_effect=api):
            hosted.stage_snapshot('parent','parent-tree',feed)
        doc = json.loads(staged['docs/standings.json']['content'])
        summary = json.loads(doc['payload'])
        self.assertEqual(summary['revision'],sha(enc(feed)))
        self.assertIn('docs/revision.json',staged)
        self.assertIn('docs/updates/'+summary['revision']+'.json',staged)
        user = next(u for u in summary['users'] if u['id']=='fixture')
        for key in [user['profile'], summary['catalog'], sha(enc(frame))]:
            self.assertIn('docs/views/'+key+'.json',staged)
        self.assertLess(len(staged), 12)
