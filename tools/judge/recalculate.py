"""Rebuild only the community standings from an existing verified snapshot."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from board import check, enc, validated_atlas
from core import SITE, sha
from standings import board
from public_views import write_views


def recalculate(site):
    pointer = site / 'revision.json'
    previous = json.loads(pointer.read_bytes())['revision']
    check(re.fullmatch('[a-f0-9]{64}', previous))
    payload = (site / 'updates' / (previous + '.json')).read_bytes()
    check(sha(payload) == previous)
    feed = json.loads(payload)
    atlas = validated_atlas(site, feed)
    users = board(atlas['tasks'])
    def records(rows):
        return sorted((u['id'], h['task'], h['key'], h['value'], h['rank'], h['best'])
                      for u in rows for h in u['history'])
    check(records(users) == records(feed['users']))
    feed['users'] = users
    data = enc(feed)
    revision = sha(data)
    write_views(site,feed,revision)
    if revision != previous:
        (site / 'updates' / (revision + '.json')).write_bytes(data)
        check(json.loads(pointer.read_bytes())['revision'] == previous)
        pointer.write_bytes(enc(dict(revision=revision)))
    return revision


if __name__ == '__main__':
    print(recalculate(SITE))
