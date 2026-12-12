"""Offline regression tests for score receipt links."""
import json
import unittest
from unittest.mock import Mock, patch

import feedback


class ReceiptTest(unittest.TestCase):
    def setUp(self):
        head = 'a' * 40
        self.receipt = dict(pr=3, head=head, family_id='GO05', config_id='n-52',
                            status='verified', objective='418444', score=50, reproduction=True)
        self.file = Mock(stem=f'3-{head}')
        self.file.read_bytes.side_effect = lambda: json.dumps(self.receipt).encode()
        self.live = dict(state='open', base=dict(ref='feature/per-config-json'), head=dict(sha=head))
        self.entry = dict(kind='community', pr=3, head_sha=head, id='b' * 64)
        self.config = dict(config_id='n-52', results=[self.entry])
        family = dict(configs=[self.config])
        self.index = dict(revision='release', families=dict(GO05=family))
        self.comments = []
        self.writes = []
        for name, value in [('atlas', Mock(return_value=self.index)), ('api', self.api)]:
            swap = patch.object(feedback, name, value)
            swap.start()
            self.addCleanup(swap.stop)
        feedback.publication_ready.cache_clear()
        self.addCleanup(feedback.publication_ready.cache_clear)
        network = patch('feedback.urllib.request.urlopen')
        self.urlopen = network.start()
        self.addCleanup(network.stop)
        self.urlopen.return_value.__enter__.return_value.read.return_value = b'{"revision":"release"}'

    def api(self, path, data=None, method=None):
        if path == '/pulls/3':
            return self.live
        if data is None:
            return self.comments
        self.writes.append((path, method, data['body']))
        if method == 'PATCH':
            self.comments[0].update(data)
        else:
            self.comments.append(dict(id=8, user=dict(login='github-actions[bot]'), **data))
        return dict(html_url='test')

    def test_verified_and_repeated(self):
        self.config['results'] += [dict(self.entry, pr=4), dict(self.entry, head_sha='c'*40),
                                   dict(self.entry, kind='model')]
        feedback.post(self.file)
        feedback.post(self.file)
        self.assertEqual(len(self.writes), 1)
        path, _, body = self.writes[0]
        self.assertEqual(path, '/issues/3/comments')
        self.assertIn('credited reproduction', body)
        self.assertIn('[View your construction](https://zjuvai.cn/math-witness/?open=GO05&config=n-52&entry='
                      + self.entry['id'] + ')', body)
        self.urlopen.assert_called_once()

    def test_upgrade_in_place(self):
        head = self.receipt['head']
        old = (f'<!-- math-witness:cloud:3:{head} -->\nVerified GO05 / n-52 · objective `418444` · score **50.000000**'
               '\n\nClassification: credited reproduction of the released Base.'
               f'\n\nCommit `{head}` · GitHub-hosted evaluator.')
        self.comments.append(dict(id=8, user=dict(login='github-actions[bot]'), body=old))
        feedback.post(self.file)
        feedback.post(self.file)
        self.assertEqual(len(self.writes), 1)
        self.assertEqual(self.writes[0][:2], ('/issues/comments/8', 'PATCH'))
        self.assertIn('View your construction', self.comments[0]['body'])

    def test_missing_or_ambiguous_match(self):
        for change in [dict(pr=4), dict(head_sha='c'*40), dict(kind='model'), dict(id='bad')]:
            self.config['results'] = [dict(self.entry, **change)]
            self.assertIsNone(feedback.construction_url(self.receipt))
        self.config['results'] = [self.entry, self.entry]
        self.assertIsNone(feedback.construction_url(self.receipt))
        self.config.update(config_id='n-53', results=[self.entry])
        self.assertIsNone(feedback.construction_url(self.receipt))

    def test_invalid(self):
        self.receipt['status'] = 'invalid'
        feedback.post(self.file)
        self.assertNotIn('https://', self.writes[0][2])
        self.urlopen.assert_not_called()

    def test_stale_head(self):
        self.live['head']['sha'] = 'd'*40
        feedback.post(self.file)
        self.assertFalse(self.writes)

    @patch('feedback.time.sleep')
    def test_delayed_publication(self, sleep):
        self.urlopen.return_value.__enter__.return_value.read.side_effect = [
            TimeoutError(), b'{"revision":"old"}', b'{"revision":"release"}']
        feedback.post(self.file)
        self.assertEqual(sleep.call_count, 2)
        self.assertNotIn('still be updating', self.writes[0][2])

    @patch('feedback.time.monotonic', side_effect=[0, 130])
    def test_slow_site_does_not_suppress_receipt(self, clock):
        feedback.post(self.file)
        self.assertIn('still be updating', self.writes[0][2])
        self.assertIn('View your construction', self.writes[0][2])
