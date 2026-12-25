import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools/judge'))
sys.path.insert(0,str(ROOT/'tools'))
import hosted
import research


class ResearchReceipts(unittest.TestCase):
    def first(self,key,value):
        r=dict(head='a'*40,pr=999,author='Example',task=key)
        result=dict(digest='b'*64,entry='test',objective=value,points='60')
        with patch.object(hosted,'current',return_value=True), patch.object(hosted,'status'), \
             patch.object(hosted,'api',return_value=dict(html_url='test')) as api:
            hosted.receipt(r,result,False)
            return api.call_args.args[1]['body']

    def test_maximum(self):
        self.assertIn('Above Reference',self.first('DG24-9','16'))
        self.assertNotIn('Above Reference',self.first('DG24-9','15'))
        self.assertNotIn('Above Reference',self.first('DG24-9','14'))

    def test_minimum(self):
        self.assertIn('Above Reference',self.first('EC02-100','1/100'))
        self.assertNotIn('Above Reference',self.first('EC02-100','1/10'))

    def test_second(self):
        for r in json.loads((ROOT/'docs/research/index.json').read_bytes()):
            if r['status']!='verified':
                continue
            message=research.preview(r)
            self.assertIn(r['package'],message)
            self.assertIn(r['entry'],message)
            self.assertIsNone(research.preview(r,[{'body':message}]))
            self.assertEqual(message,research.preview(r,[{'body':'Program verified'}]))
