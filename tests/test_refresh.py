"""Pages must not block queue progress or interrupt an existing build."""
import json
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch, call
from copy import deepcopy

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools/judge'))
import hosted as h


class RefreshTest(unittest.TestCase):
    def test_do_not_restart_inflight_build(self):
        for status in ('building','queued','pending',None):
            with self.subTest(status=status),patch.object(h,'api',return_value={'status':status}) as api:
                h.refresh_site()
                api.assert_called_once_with('pages/builds/latest')

    def test_coalesce_during_burst(self):
        with patch.object(h,'api') as api,patch.object(h,'main_head',return_value='newest'):
            api.side_effect=[dict(status='building')]*4+[dict(status='built',commit='old'),{},
                dict(status='built',commit='newest')]
            for _ in range(6):
                h.refresh_site()
            self.assertEqual(api.call_args_list.count(call('pages/builds',{})),1)

    def test_errored_build_cooldown(self):
        latest=dict(status='errored',commit='X',updated_at='2026-01-01T00:00:00Z')
        with patch.object(h.time,'time',side_effect=[1767225605,1767225900]), \
             patch.object(h,'api',side_effect=[latest,latest,{}]) as api, \
             patch.object(h,'main_head',return_value='X'):
            h.refresh_site()
            api.assert_called_once_with('pages/builds/latest')
            h.refresh_site()
            self.assertEqual(api.call_args_list[-1],call('pages/builds',{}))

    def test_delivery_saved_before_outage(self):
        r=dict(key='a',pr=1,task='A',uid=2,blob='package')
        batch=[r]
        state=dict(active=dict(run=h.RUN,batch=batch),waiting={'a':r},receipts={},
                   scored={'past':'old'},done={'past':'old'})
        seen=[]
        def save(obj,prior):
            seen.append(deepcopy(obj))
            return 'next'
        def unavailable(*args):
            self.assertEqual(len(seen),2)
            raise TimeoutError()
        with patch.dict(os.environ,{'BATCH':json.dumps(batch),'RESULTS':'{"a":{}}'}), \
             patch.object(h,'load',return_value=(state,'initial')),patch.object(h,'save',side_effect=save), \
             patch.object(h,'current',return_value=True),patch.object(h,'frame',return_value=dict(key='new')), \
             patch.object(h,'commit',return_value='abc') as commit,patch.object(h,'receipt') as receipt, \
             patch.object(h,'api',side_effect=unavailable) as api:
            h.publish()
            api.assert_called_once()
            commit.assert_called_once()
            receipt.assert_called_once()
            self.assertIn('a',seen[0]['receipts'])
            self.assertEqual(seen[1]['receipts'],{})
            self.assertEqual(seen[1]['done'],{'past':'old','a':'new'})
            self.assertEqual(seen[1]['scored'],{'past':'old','2-package':'new'})
            self.assertNotIn('active',seen[1])

    def test_idle_scan_recovers_old_pending_hint(self):
        state=dict(waiting={},done={'old':'verified'},receipts={},pages='stale')
        with patch.object(h,'load',return_value=(state,'prior')),patch.object(h,'save') as save, \
             patch.object(h,'output'),patch.object(h,'main_head',return_value='latest'), \
             patch.object(h,'api',side_effect=[[],dict(status='built',commit='old'),{}]) as api:
            h.scan()
            save.assert_called_once()
            self.assertNotIn('pages',state)
            self.assertEqual(state['done'],{'old':'verified'})
            self.assertEqual(api.call_args_list[-1],call('pages/builds',{}))
