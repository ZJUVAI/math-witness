"""No network. Require the public frame, profile and receipt for this exact head."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/judge'))
import finish as f
import hosted


class Finish(unittest.TestCase):
    def setUp(self):
        digest = f.sha(b'{}')
        head = 'a' * 40
        entry = 'result-' + f.sha(f.enc([head, 'X-1', digest]))[:24]
        self.row = dict(pr=7, author='User', entry=entry, head=head)
        self.history = dict(task='X-1', key=entry, value='17', rank=2)
        self.frame = dict(key=entry, raw='{}', sha=digest, value='17', points='50', author='user')
        self.catalog = {('user', entry): ('X-1', dict(self.frame, rank=2, asset='frame'))}
        self.users = {'user': dict(profile='profile', verified=1)}
        self.assets = dict(profile=dict(id='user', history=[self.history]), frame=self.frame)
        self.comment = dict(user=dict(id=f.BOT_ID), body=(
            f'### Math Witness · X-1 · 50 points · verified\n'
            f'[View construction](https://zjuvai.cn/math-witness/#task=X-1&entry={entry})\n'
            f'Output SHA-256 `{digest}`\n<!-- mw-v2-replay:{head} -->'))
        self.sent = []

    def api(self, path, data=None, method=None):
        if path.startswith('issues/'):
            return [self.comment]
        self.sent.append((path, data, method))
        return dict(state='closed', merged=False)

    def run_case(self, current=True):
        with patch.object(f, 'published', return_value=(self.catalog, self.users)), \
             patch.object(f, 'asset', side_effect=self.assets.__getitem__), \
             patch.object(f, 'current', return_value=current), patch.object(f, 'api', self.api):
            f.finish([self.row], wait=0)

    def test_close_only(self):
        self.run_case()
        self.assertEqual(self.sent, [('pulls/7', {'state': 'closed'}, 'PATCH')])

    def test_stale_or_missing(self):
        self.run_case(False)
        self.comment['user']['id'] = 1
        self.run_case()
        self.comment['user']['id'] = f.BOT_ID
        self.history['rank'] = 1
        self.run_case()
        self.history['rank'] = 2
        self.frame['raw'] = '{"different":true}'
        self.run_case()
        self.catalog.clear()
        self.run_case()
        self.assertFalse(self.sent)

    def test_waiting_failed_or_pending_receipt(self):
        key = '7-' + self.row['head']
        state = dict(done={key: self.row['entry']}, scored={'1-package': self.row['entry']},
                     waiting={}, receipts={key: [dict(self.row, uid=1, blob='package'), {}]})
        self.assertFalse(f.candidates(state))
        with patch.object(hosted, 'receipt', return_value=True):
            hosted.flush(state)
        self.assertEqual(len(f.candidates(state)), 1)
        state['waiting'][key] = {}
        self.assertFalse(f.candidates(state))
        state['waiting'].clear()
        state['done'][key] = 'verify'
        self.assertFalse(f.candidates(state))

    def test_failure_cannot_enter_closure_queue(self):
        state = dict(receipts={'key': [self.row, {'error': 'verify'}]})
        with patch.object(hosted, 'receipt', return_value=False):
            hosted.flush(state)
        self.assertNotIn('closing', state)
