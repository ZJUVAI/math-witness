"""Offline checks. No writes to the real leaderboard, queue, or GitHub."""
import base64
import json
import os
import sys
import unittest
import urllib.error
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch, Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/judge'))
import hosted as h
from standings import board


def verified(author, key, value):
    raw = json.dumps({'fixture':key})
    return dict(key=key,who=author,author=author,raw=raw,sha=h.sha(raw.encode()),
                points=str(value),value=str(value))


class Publishing(unittest.TestCase):
    def setUp(self):
        # Real ranking and validation on a minimal in-memory atlas.
        raw = h.enc(dict(id='A-1',frames=[]))
        task = dict(id='A-1',f='A',revision=h.sha(raw)[:16],frames=[],group='Challenge',
                    dir='max',l='0',s='60',t='100',w='60')
        data = b'const atlas = '+h.enc(dict(version='test',tasks=[task]))+b';'
        self.files = {'data.js':data,'A-1.json':raw}
        site = Mock()
        def path(name):
            if name in ('scenes','updates'):
                return site
            file = Mock()
            file.read_bytes.side_effect = lambda:self.files[name]
            file.is_file.return_value = name in self.files
            return file
        site.__truediv__ = Mock(side_effect=path)
        self.site = site
        for item in (patch.object(h,'SITE',site),patch.dict(h.tasks,{'A-1':dict(version='test')}),
                     patch.object(h,'current',return_value=True)):
            item.start()
            self.addCleanup(item.stop)
        self.first = h.emit(site,None,'A-1',verified('alice','a',70))
        self.later = h.emit(site,deepcopy(self.first),'A-1',verified('bob','b',90))
        self.entries = [({'task':'A-1'},verified('cara','c',80))]

    def test_race_before_and_during_push(self):
        conflict = urllib.error.HTTPError('test',422,'not fast forward',{},None)
        with patch.object(h,'main_head',side_effect=['old','new','new','new','last','last','last']), \
             patch.object(h,'latest_feed',side_effect=[('t1',deepcopy(self.first)),
                         ('t2',deepcopy(self.first)),('t3',deepcopy(self.later))]), \
             patch.object(h,'stage_snapshot',side_effect=['lost','won']) as stage, \
             patch.object(h,'api',side_effect=[conflict,{'object':{'sha':'won'}}]) as api:
            self.assertEqual(h.commit(self.entries),'won')
            parent, tree, feed = stage.call_args.args
            self.assertEqual((parent,tree),('last','t3'))
            self.assertTrue(all(call.args[1]['force'] is False for call in api.call_args_list))
            self.assertEqual([(r['key'],r['place']) for r in feed['changes'][0]['frames']],
                             [('a',3),('b',1),('c',2)])
            atlas = h.validated_atlas(self.site,feed)
            self.assertEqual(feed['users'],board(atlas['tasks']))
            # Re-delivery after a successful ref update and interrupted queue save.
            again = h.emit(self.site,deepcopy(feed),'A-1',self.entries[0][1])
            self.assertEqual(again,feed)

    def test_current_pr_and_permission_guards(self):
        with patch.object(h,'main_head',return_value='new'), \
             patch.object(h,'latest_feed',return_value=('tree',self.later)), \
             patch.object(h,'stage_snapshot',return_value='commit'),patch.object(h,'api') as api:
            h.current.side_effect=[True,False]
            with self.assertRaises(RuntimeError):
                h.commit(self.entries)
            api.assert_not_called()
            h.current.side_effect=None
            api.side_effect=urllib.error.HTTPError('test',422,'invalid',{},None)
            with self.assertRaises(urllib.error.HTTPError):
                h.commit(self.entries)
            self.assertEqual(api.call_count,1)

    def test_remote_revision_and_input_drift(self):
        data=h.enc(self.later)
        pointer=h.enc({'revision':h.sha(data)})
        root={'tools':'tools','docs':'docs'}
        docs={k:'docs/'+k for k in ('data.js','scenes','kits','revision.json')}
        def api(path):
            if path=='git/commits/new':
                return {'tree':{'sha':'root'}}
            if path.startswith('git/trees/'):
                obj=root if path.endswith('/root') else docs
                return dict(truncated=False,tree=[dict(path=k,sha=v) for k,v in obj.items()])
            if path.startswith('git/blobs/'):
                key=path[len('git/blobs/'):]
                raw=pointer if key==docs['revision.json'] else data
                return dict(encoding='base64',sha=key,content=base64.b64encode(raw))
            self.assertEqual(path,'contents/docs/updates/'+h.sha(data)+'.json?ref=new')
            return dict(sha='payload')
        with patch.object(h,'api',side_effect=api),patch.object(h,'checkout_id',side_effect=lambda x:x):
            self.assertEqual(h.latest_feed('new'),('root',self.later))
            self.files[h.sha(data)+'.json']=b'corrupt'
            with self.assertRaises(RuntimeError):
                h.latest_feed('new')
            root['tools']='changed'
            with self.assertRaisesRegex(RuntimeError,'fresh verification'):
                h.latest_feed('new')

    def test_no_queue_write_or_receipt_on_exhaustion(self):
        row=dict(task='A-1',key='pr',uid=1,blob='pkg')
        batch=[row]
        state=dict(active=dict(run=h.RUN,batch=batch),waiting={'pr':row},scored={},done={},receipts={})
        with patch.dict(os.environ,{'BATCH':json.dumps(batch),'RESULTS':'{"pr":{}}'}), \
             patch.object(h,'load',side_effect=lambda:(deepcopy(state),'old')), \
             patch.object(h,'frame',return_value=self.entries[0][1]) as frame, \
             patch.object(h,'main_head',side_effect=map(str,range(10))), \
             patch.object(h,'latest_feed',side_effect=lambda head:('tree',deepcopy(self.first))), \
             patch.object(h,'save') as save,patch.object(h,'flush') as flush:
            with self.assertRaisesRegex(RuntimeError,'leaving batch queued'):
                h.publish()
            frame.assert_called_once()
            save.assert_not_called()
            flush.assert_not_called()


if __name__=='__main__':
    unittest.main()
