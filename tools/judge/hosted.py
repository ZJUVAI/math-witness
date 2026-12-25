"""Trusted, serialized queue and release jobs. Only run on upstream main."""
import base64
from fractions import Fraction
import time
import json
import os
from pathlib import Path
import re
import sys
import subprocess
import hashlib
import urllib.request
import urllib.error
import zipfile
import io

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bench import output, points, download, FixedHost
from core import SITE, sha, tasks
from board import enc, check, emit, validated_atlas
from rendered_result import enrich
from public_views import project

REPO = 'ZJUVAI/math-witness'
API = 'https://api.github.com/repos/' + REPO + '/'
WEB = 'https://github.com/' + REPO
URL = 'https://zjuvai.cn/math-witness/'
STATE = 'mw-v2-queue'
FILE = 'contents/queue.json'
CONTEXT = 'Math Witness / Program replay'
RUN = os.getenv('GITHUB_RUN_ID', '')
LINK = WEB + '/actions/runs/' + RUN
MESSAGES = {
    'format': 'Open a clean branch and add exactly one new submission.zip under programs/<lowercase-login>/<challenge-id>/.',
    'duplicate': 'This package is already scored for your account.',
    'replay': 'Program replay failed. Check the kit, runtime limits and byte-for-byte JSON output, then push a new commit.',
    'verify': 'The official verifier could not certify this result. Check the construction and push a new commit.',
}


last_write = 0.0


def api(path, data=None, method=None):
    # Space mutations out separately from read-only queue inspection.
    global last_write
    if data is not None:
        time.sleep(max(0, last_write+1.05-time.monotonic()))
        last_write = time.monotonic()
    if path.startswith('/') or '..' in path:
        raise ValueError('Invalid repository API path')
    headers = {'Authorization':'Bearer '+os.environ['GH_TOKEN'], 'Accept':'application/vnd.github+json',
               'Content-Type':'application/json', 'User-Agent':'Math-Witness'}
    req = urllib.request.Request(API+path, None if data is None else enc(data), headers, method=method)
    try:
        with urllib.request.build_opener(FixedHost).open(req,timeout=35) as resp:
            data = resp.read()
            return json.loads(data) if data else None
    except urllib.error.HTTPError as err:
        print('GitHub API',err.code,req.get_method(),path.split('?')[0][:100],flush=True)
        raise


def load():
    item = api(FILE+'?ref='+STATE)
    if item['encoding']=='base64':
        body = base64.b64decode(item['content'])
    else:
        body = base64.b64decode(api('git/blobs/'+item['sha'])['content'])
    return json.loads(body), item['sha']


def save(state, prior):
    data = dict(message='Record public judge progress', branch=STATE,
                content=base64.b64encode(enc(state)).decode(), sha=prior)
    return api(FILE, data, 'PUT')['content']['sha']


def eligible(p):
    repo = p['head'].get('repo') or {}
    return (p['state']=='open' and not p['draft'] and p['base']['ref']=='main'
            and p['base']['repo']['id']==1491208995 and p['user']['type']=='User'
            and re.fullmatch('[a-zA-Z0-9-]{1,39}',p['user']['login'])
            and repo.get('private') is False
            and re.fullmatch(r'[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+',repo['full_name'])
            and '..' not in repo['full_name'] and re.fullmatch('[0-9a-f]{40}',p['head']['sha']))


def snapshot(rows):
    if len(rows)<4:
        return None
    todo = {r['pr'] for r in rows}
    found = {}
    page = 1
    while todo:
        prs = api('pulls?state=open&base=main&sort=created&direction=asc&per_page=100&page='+str(page))
        for p in prs:
            if p['number'] in todo:
                found[p['number']] = p
                todo.discard(p['number'])
        if len(prs)<100:
            break
        page += 1
    return found


def current(r, view=None):
    p = api('pulls/'+str(r['pr'])) if view is None else view.get(r['pr'])
    if p is None:
        return False
    return bool(eligible(p) and p['head']['sha']==r['head'] and p['user']['id']==r['uid']
                and p['user']['login']==r['author'] and p['head']['repo']['full_name']==r['repo'])


def ticket(p):
    return dict(pr=p['number'], head=p['head']['sha'], author=p['user']['login'],
                uid=p['user']['id'],repo=p['head']['repo']['full_name'],
                key=str(p['number'])+'-'+p['head']['sha'])


def intake(r, files):
    # Honor already prepared packages while advertising only the current path.
    folders = ('programs/', 'v2-submissions/')
    if not any(x['filename'].startswith(folders) for x in files):
        return 'ignore'
    if len(files)!=1 or files[0]['status']!='added':
        return 'format'
    f = files[0]
    prefix = next(p for p in folders if f['filename'].startswith(p))+r['author'].lower()+'/'
    m = re.fullmatch(re.escape(prefix)+r'([A-Z0-9]{3,4}-[0-9]+)/submission\.zip',f['filename'])
    if not (m and m[1] in tasks and re.fullmatch('[a-f0-9]{40}',f.get('sha') or '')):
        return 'format'
    r.update(task=m[1], path=f['filename'],blob=f['sha'])
    return 'ok'


def fair(candidates, last, limit=100):
    # Interleave oldest submissions per account. Resume after the last account served.
    groups = {}
    for r in candidates:
        groups.setdefault(r['uid'], []).append(r)
    users = list(groups)
    if last in users:
        cut = users.index(last)+1
        users = users[cut:]+users[:cut]
    batch, seen = [], set()
    while users:
        for user in users:
            r = groups[user].pop(0)
            key = user, r['blob']
            if key not in seen:
                batch.append(r)
                seen.add(key)
            if len(batch)==limit:
                return batch
        users = [u for u in users if groups[u]]
    return batch


def status(r, state, msg, url=LINK):
    api('statuses/'+r['head'],dict(state=state,context=CONTEXT,description=msg[:135],target_url=url))


def receipt(r, result, recover=True):
    if not current(r):
        return
    tag = '<!-- mw-v2-replay:'+r['head']+' -->'
    path = 'issues/'+str(r['pr'])+'/comments'
    comments = api(path+'?per_page=100') if recover else []
    prev = next((c for c in comments if c['user']['id']==41898282 and tag in (c['body'] or '')),None)
    if 'error' in result:
        title = 'Program test did not pass'
        text = MESSAGES[result['error']]+'\n\n[Submission guide]('+URL+'#submit)'
    else:
        key = r['task']
        t = tasks[key]
        title = key+' · '+result['points']+' points · verified'
        text = ('Exact objective **'+result['objective']+'** · Search Base '+t['l']+' · Reference '+t['s']+
                '\n\nAn isolated program reproduced the submitted JSON byte for byte. '
                'A separate job checked the construction with the official verifier.\n\n'
                '[View construction]('+URL+'#task='+key+'&entry='+result['entry']+') · '
                '[View profile]('+URL+'#profiles='+r['author'].lower()+')\n\n'
                'Output SHA-256 `'+result['digest']+'`. Pages may take a few minutes to refresh.')
        delta = Fraction(result['objective']) - Fraction(t['s'])
        if t.get('group') == 'Challenge' and (delta > 0 if t['dir'] == 'max' else delta < 0):
            text += ('\n\n**Above Reference** · Eligible for research review. '
                     'If an independent verification package becomes available, '
                     'you can download it from your result page.')
    body = ('### Math Witness · '+title+'\n\n'+text+'\n\n[Hosted test]('+result.get('run',LINK)+
            ')\n\nSubmission `'+r['head']+'`\n\n'+tag)
    comment = prev or api(path,dict(body=body))
    status(r,'failure' if 'error' in result else 'success',title,comment['html_url'])
    return 'error' not in result


def flush(state, recover=True):
    # Save before delivery. Repeating this phase must never add a second score.
    for key,(row,result) in list(state['receipts'].items()):
        if receipt(row,result,recover) is True:
            state.setdefault('closing', {})[key] = row
        del state['receipts'][key]


def close_published(state, wait=0):
    # Queue and delivery are already durable. A site outage must never undo either.
    if not state.get('closing'):
        return
    try:
        from finish import candidates, finish
        finish(candidates(state), wait=wait)
    except Exception as exc:
        print('::warning::Closure deferred until next scan: '+type(exc).__name__)


def refresh_site():
    """Coalesce updates. The main ref is the durable desired release.

    Check only after queue and receipt writes. Pages builds run independently.
    A later scan (even an empty one) or publication retries missed requests.
    """
    try:
        latest = api('pages/builds/latest')
        status = latest.get('status')
        if status not in ('built','errored'):
            print('Pages already active; leaving the newest main for the next refresh')
            return
        head = main_head()
        if status=='built' and latest['commit']==head:
            return
        # A superseded Pages build may briefly be reported as errored
        # while the replacement is queued. Do not cancel that replacement.
        if status=='errored':
            from datetime import datetime
            updated = datetime.fromisoformat(latest['updated_at'].replace('Z','+00:00'))
            if time.time()-updated.timestamp()<180:
                print('Pages recently interrupted; deferring retry')
                return
        api('pages/builds',{})
        print('Requested asynchronous Pages refresh for',head)
    except Exception as error:
        # Never turn a deployment or API outage into a failed submission.
        print('::warning::Pages refresh deferred: '+type(error).__name__)


def scan():
    state, prior = load()
    old = enc(state)
    # Migrate the old hint only. main already contains its full snapshot.
    state.pop('pages',None)
    if state['receipts']:
        flush(state)
        prior = save(state, prior)
        old = enc(state)
    candidates = []
    queries = 0
    live = set()
    page = 1
    while True:
        prs = api('pulls?state=open&base=main&sort=created&direction=asc&per_page=100&page='+str(page))
        for p in prs:
            if not eligible(p):
                continue
            r = ticket(p)
            key = r['key']
            live.add(key)
            if key in state['done']:
                continue
            if os.environ['MODE']!='all' and os.environ['MODE']!=r['head']:
                continue
            if key in state['waiting']:
                r = state['waiting'][key]
                if r['repo']!=p['head']['repo']['full_name'] or r['author']!=p['user']['login']:
                    del state['waiting'][key]
                    continue
            else:
                if queries>=100:
                    continue
                files = api('pulls/'+str(r['pr'])+'/files?per_page=100')
                queries+=1
                verdict = intake(r,files)
                if not current(r):
                    continue
                if verdict=='ignore':
                    state['done'][key]='ignored'
                    continue
                if verdict!='ok':
                    receipt(r,dict(error=verdict))
                    state['done'][key]=verdict
                    continue
                state['waiting'][key]=r
                if queries<=12:
                    status(r,'pending','Waiting for the next public replay slot.')
            if str(r['uid'])+'-'+r['blob'] in state['scored']:
                receipt(r,dict(error='duplicate'))
                state['done'][key]='duplicate'
                del state['waiting'][key]
                continue
            candidates.append(r)
        if len(prs)<100:
            break
        page += 1
    state['waiting'] = {k:r for k,r in state['waiting'].items() if k in live}
    # A closed PR or a replaced head can no longer consume a closure ticket.
    if 'closing' in state:
        state['closing'] = {k:r for k,r in state['closing'].items() if k in live}
    batch = fair(candidates,state.get('cursor'))
    if batch:
        state['cursor']=batch[-1]['uid']
        state['active'] = {'run':RUN,'batch':batch}
    if enc(state)!=old:
        save(state,prior)
    print('Selected',len(batch),'waiting',len(candidates)-len(batch))
    output('batch',batch)
    if not batch:
        refresh_site()
        close_published(state)


def frame(row, result):
    data = download(row)
    check(sha(data)==result['archive'])
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        raw = z.read('construction.json')
    check(sha(raw)==result['digest'] and len(raw)<=1048576)
    check(result['points']==points(row['task'],result['objective']))
    key = 'result-'+sha(enc([row['head'],row['task'],result['digest']]))[:24]
    f = dict(key=key,who=row['author'],author=row['author'].lower(),value=result['objective'],
             points=result['points'],sha=result['digest'],raw=raw.decode(),run='GitHub Actions · verified replay')
    enrich(row['task'],f)
    return f


def main_head():
    return api('git/ref/heads/main')['object']['sha']


def tree_entries(tree):
    listing = api('git/trees/'+tree)
    check(not listing['truncated'])
    return {entry['path']:entry['sha'] for entry in listing['tree']}


def checkout_id(path):
    return subprocess.check_output(
        ['git', 'rev-parse', 'HEAD:'+path], cwd=SITE.parent, text=True).strip()


def blob_bytes(blob):
    obj = api('git/blobs/'+blob)
    check(obj['encoding']=='base64' and obj['sha']==blob)
    return base64.b64decode(obj['content'])


def latest_feed(parent):
    # Pin every read to one immutable parent. Only the leaderboard may be stale.
    tree = api('git/commits/'+parent)['tree']['sha']
    root = tree_entries(tree)
    docs = tree_entries(root['docs'])
    for path, remote in [('tools',root['tools']), ('docs/data.js',docs['data.js']),
                         ('docs/scenes',docs['scenes']), ('docs/kits',docs['kits'])]:
        if checkout_id(path)!=remote:
            raise RuntimeError('Judge inputs changed: '+path+'; fresh verification required')
    rev = json.loads(blob_bytes(docs['revision.json']))['revision']
    if not rev:
        # Never bootstrap an empty leaderboard over an existing one.
        check(not json.loads((SITE/'revision.json').read_bytes())['revision'])
        return tree, None
    check(re.fullmatch('[a-f0-9]{64}',rev))
    name = rev+'.json'
    local = SITE/'updates'/name
    if local.is_file():
        data = local.read_bytes()
    else:
        info = api('contents/docs/updates/'+name+'?ref='+parent)
        data = blob_bytes(info['sha'])
    check(sha(data)==rev)
    feed = json.loads(data)
    validated_atlas(SITE, feed)
    return tree, feed


def commit(entries):
    # Reuse only verified frames, never rankings computed on a stale revision.
    rows = [row for row, _ in entries]
    for attempt in range(5):
        parent = main_head()
        tree, feed = latest_feed(parent)
        for row, verified in entries:
            feed = emit(SITE,feed,row['task'],verified)
        validated_atlas(SITE, feed)
        view = snapshot(rows)
        check(all(current(r,view) for r in rows))
        if main_head()!=parent:
            print('Main advanced during ranking; refreshing snapshot',flush=True)
            continue
        new = stage_snapshot(parent,tree,feed)
        view = snapshot(rows)
        check(all(current(r,view) for r in rows))
        try:
            result = api('git/refs/heads/main',dict(sha=new,force=False),'PATCH')
        except urllib.error.HTTPError as err:
            if err.code not in (409,422):
                raise
            head = main_head()
            if head==new:
                return new
            if head==parent:
                raise
            print('Main advanced before publication; recomputing ranks',flush=True)
            continue
        check(result['object']['sha']==new)
        return new
    raise RuntimeError('Main changed repeatedly; leaving batch queued')


def stage_snapshot(parent,tree,feed):
    payload = enc(feed)
    rev = sha(payload)
    # Read tracked names, not checked-out files: Actions uses sparse checkout.
    # Immutable objects missing in a stale checkout may safely be staged again.
    present = set(subprocess.check_output(
        ['git','ls-tree','-r','--name-only','HEAD','--','docs/views'],
        cwd=SITE.parent,text=True).splitlines())
    changes = []
    for path,body in project(SITE,feed,rev).items():
        name = 'docs/'+path
        if name not in present:
            changes.append(dict(path=name,mode='100644',type='blob',content=body.decode()))
    for path,data in [('updates/'+rev+'.json',payload),('revision.json',enc({'revision':rev}))]:
        obj = api('git/blobs',dict(encoding='base64',content=base64.b64encode(data).decode()))
        changes.append(dict(path='docs/'+path,mode='100644',type='blob',sha=obj['sha']))
    tree = api('git/trees',dict(base_tree=tree,tree=changes))['sha']
    return api('git/commits',dict(tree=tree,parents=[parent],message='Publish verified scores from run '+RUN))['sha']


def publish():
    state,prior = load()
    batch = json.loads(os.environ['BATCH'])
    check(state['active']==dict(run=RUN,batch=batch))
    results = json.loads(os.environ['RESULTS'])
    entries = []
    view = snapshot(batch)
    for r in batch:
        key = r['key']
        result = results[key]
        if result is None or not current(r,view):
            continue
        if 'error' not in result:
            f = frame(r,result)
            result['entry']=f['key']
            entries.append((r,f))
            state['scored'][str(r['uid'])+'-'+r['blob']]=f['key']
        result['run']=LINK
        state['receipts'][key]=[r,result]
        state['done'][key]=result.get('entry') or result.get('error')
        del state['waiting'][key]
    if entries:
        commit(entries)
    del state['active']
    prior = save(state,prior)
    flush(state, recover=False)
    save(state,prior)
    print('Published',len(entries),'verified results')
    refresh_site()
    # Prioritize queued programs. If Pages is still deploying, idle scans retry.
    close_published(state, wait=0 if state['waiting'] else 240)


if __name__=='__main__':
    check(os.environ['GITHUB_REPOSITORY']==REPO and os.environ['GITHUB_REF']=='refs/heads/main')
    check(os.environ['GITHUB_EVENT_NAME'] in ('schedule','workflow_dispatch','workflow_run'))
    if sys.argv[1]=='scan':
        scan()
    elif sys.argv[1]=='publish':
        publish()
