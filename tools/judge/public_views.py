"""Deterministic browser projections. The verified full snapshot remains canonical."""
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from board import check, enc, validate_frames, validated_atlas
from core import SITE, sha
from standings import board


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
                       catalog=asset(catalog), users=users))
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
