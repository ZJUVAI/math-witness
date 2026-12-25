"""Combine trusted verifier results with all previously published scores."""
import json
from copy import deepcopy
from core import sha, tasks, SITE
from standings import rank
def enc(v):return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
def check(ok):
 if not ok:raise RuntimeError('public result guard')

def validate_frames(key, scene, summaries):
    """Keep the scene and standings consistent with the reader in docs/sync.js."""
    check(scene['id'] == key and len(scene['frames']) == len(summaries))
    check(len({r['key'] for r in summaries}) == len(summaries))
    missing = object()
    for frame, summary in zip(scene['frames'], summaries):
        for field in ('key', 'value', 'points', 'who', 'author'):
            if frame.get(field, missing) != summary.get(field, missing):
                raise RuntimeError(f"Result mismatch on {key} / {frame['key']} / {field}")
        check(sha(frame['raw'].encode()) == frame['sha'])
        json.loads(frame['raw'])


def validated_atlas(site, feed):
    """Validate the entire revision before advancing the public pointer."""
    raw = (site / 'data.js').read_bytes()
    check(sha(raw) == feed['base'])
    atlas = json.loads(raw.split(b' = ', 1)[1].strip()[:-1])
    check(atlas['version'] == feed['version'])
    by_id = {t['id']: t for t in atlas['tasks']}
    seen, results = set(), set()
    for change in feed['changes']:
        key = change['id']
        task = by_id[key]
        check(key not in seen and (task['group'] == 'Challenge' or
              (task['group'] == 'Archive' and task.get('historyRevision') == change['revision']))
              and task['revision'] == change['prior'])
        seen.add(key)
        scene, frames = change['scene'], change['frames']
        validate_frames(key, scene, frames)
        check(sha(enc(scene))[:16] == change['revision'])
        check(len(frames) >= len(task['frames']))
        for original, current in zip(task['frames'], frames):
            check(original['key'] == current['key'] and original['value'] == current['value'])
        results.update((key, f['key'], f['author']) for f in frames if f.get('author'))
        task['frames'] = deepcopy(frames)
    check(results == {(h['task'], h['key'], u['id']) for u in feed['users'] for h in u['history']})
    return atlas


def emit(site,old,k,f):
 raw=(site/'data.js').read_bytes();a=json.loads(raw.split(b' = ',1)[1].strip()[:-1])
 check(a['version']==tasks[k]['version'])
 feed=dict(version=a['version'],base=sha(raw),changes=[])
 if old:
  check(old['version']==a['version'] and old['base']==feed['base'])
  feed['changes']=old['changes']
 byid={t['id']:t for t in a['tasks']}
 existing={c['id']:c for c in feed['changes']}
 if k not in existing:
  z=json.loads((site/'scenes'/(k+'.json')).read_bytes())
  if byid[k].get('objectOnly'):z.pop('instance',None)
  existing[k]=dict(id=k,prior=byid[k]['revision'],scene=z)
  feed['changes'].append(existing[k])
 for c in feed['changes']:
  t=byid[c['id']];check(t['revision']==c['prior'] and c['scene']['id']==t['id'])
  if 'frames'in c:t['frames']=c['frames']
 c=existing[k]
 found=next((r for r in c['scene']['frames'] if r['key']==f['key']),None)
 if found:check(found==f)
 else:
  c['scene']['frames'].append(f)
  byid[k]['frames'].append({x:y for x,y in f.items() if x not in ('sha','raw','links','drawing')})
 rank(a);feed['users']=a['users']
 for c in feed['changes']:
  c['revision']=sha(enc(c['scene']))[:16];c['frames']=byid[c['id']]['frames']
  from rendered_result import update_summary
  update_summary(c,byid[c["id"]])
 return feed
