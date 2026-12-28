"""Deterministic browser projections. The verified full snapshot remains canonical."""
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from board import check, enc, validate_frames, validated_atlas
from core import SITE, sha
from standings import board


def card_index(tasks, catalog, files):
    """A read-only projection of the same ranked frames used by the detail view."""
    cards = {}
    inline_budget = 32 * 1024
    for task in tasks:
        if task['group'] != 'Challenge':
            continue
        key = task['id']
        row = catalog[key]
        frames = row['frames']
        # Match atlasLeader in viewer.js, including tied contributors.
        first = [f for f in frames if f.get('place') == 1]
        frame = next((f for f in first if f.get('author')), None)
        if not frame:
            frame = first[0] if first else next((f for f in frames if f['key'] == 'ref'), None)
        if not frame:
            continue
        card = dict(revision=row['revision'], instance=row['instance'], asset=frame['asset'],
                    key=frame['key'], place=frame.get('place'))
        # The first region is discrete geometry. Keep large outliers external.
        if task['f'].startswith('DG') and not row['instance']:
            body = files['views/' + frame['asset'] + '.json']
            if len(body) <= min(5000, inline_budget):
                card['frame'] = json.loads(body)
                inline_budget -= len(body)
        cards[key] = card
    return cards


def project(site, feed, revision):
    check(sha(enc(feed)) == revision)
    atlas = validated_atlas(site, feed)
    check(board(atlas['tasks']) == feed['users'])
    changed = {c['id']: c for c in feed['changes']}
    files = {}

    def asset(value):
        body = enc(value)
        digest = sha(body)
        files['views/' + digest + '.json'] = body
        return digest

    catalog = {}
    for task in atlas['tasks']:
        key = task['id']
        change = changed.get(key)
        if change:
            scene = change['scene']
            summaries = change['frames']
        else:
            data = (site / 'scenes' / (key + '.json')).read_bytes()
            check(sha(data)[:16] == task['revision'])
            scene = json.loads(data)
            summaries = task['frames']
            validate_frames(key, scene, summaries)
        frames = [dict(summary, asset=asset(frame))
                  for summary, frame in zip(summaries, scene['frames'])]
        catalog[key] = dict(frames=frames,
                            revision=change['revision'] if change else task['revision'],
                            instance=asset(scene['instance']) if 'instance' in scene and not task.get('objectOnly') else None,
                            best=(change or {}).get('best', task.get('w')),
                            room=(change or {}).get('room', task.get('room')))
    users = []
    for user in feed['users']:
        summary = {k: v for k, v in user.items() if k != 'history'}
        check(len(user['history']) == user['verified'])
        summary['profile'] = asset(dict(id=user['id'], history=user['history']))
        users.append(summary)
    payload = enc(dict(schema=1, base=feed['base'], revision=revision,
                       catalog=asset(catalog), cards=asset(card_index(atlas['tasks'], catalog, files)),
                       users=users))
    files['standings.json'] = enc(dict(digest=sha(payload), payload=payload.decode()))
    return files


def write_views(site, feed, revision):
    files = project(site, feed, revision)
    (site / 'views').mkdir(exist_ok=True)
    for path, data in files.items():
        target = site / path
        if not target.exists() or target.read_bytes() != data:
            target.write_bytes(data)


if __name__ == '__main__':
    pointer = json.loads((SITE / 'revision.json').read_bytes())
    revision = pointer['revision']
    write_views(SITE, json.loads((SITE / 'updates' / (revision+'.json')).read_bytes()), revision)
