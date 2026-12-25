"""Post a verified receipt from the publisher on its original GitHub PR."""
from functools import lru_cache
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlencode
import urllib.request

ROOT='https://api.github.com/repos/ZJUVAI/math-witness'
SITE='https://zjuvai.cn/math-witness/'


def api(path, data=None, method=None):
    body=None if data is None else json.dumps(data).encode()
    req=urllib.request.Request(ROOT+path,data=body,method=method,headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'User-Agent':'Math-Witness-Receipts','Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=30) as response:return json.load(response)


@lru_cache(maxsize=1)
def atlas():
    return json.loads(Path('docs/atlas-data/index.json').read_bytes())


def construction_url(receipt):
    # Reproductions can share geometry and scores. Only link the credited record.
    family = atlas()['families'].get(receipt['family_id'], {})
    entries = [
        result.get('id')
        for config in family.get('configs', [])
        if config['config_id'] == receipt['config_id']
        for result in config['results']
        if result.get('kind') == 'community' and result.get('pr') == receipt['pr']
        and result.get('head_sha') == receipt['head']
    ]
    if len(entries) != 1 or not re.fullmatch('[0-9a-f]{64}', entries[0] or ''):
        print(f"::warning::No unique published construction for PR #{receipt['pr']}")
        return None
    return SITE + '?' + urlencode(dict(open=receipt['family_id'], config=receipt['config_id'], entry=entries[0]))


@lru_cache(maxsize=1)
def publication_ready():
    # Pages and this job start on the same push. Wait once per batch, without
    # sending GitHub credentials to the website or blocking feedback indefinitely.
    revision = atlas()['revision']
    deadline = time.monotonic() + 120
    while time.monotonic() < deadline:
        url = SITE + 'atlas-data/revision.json?' + urlencode(dict(check=time.time_ns()))
        try:
            with urllib.request.urlopen(url, timeout=5) as response:
                if json.loads(response.read(4096))['revision'] == revision:
                    return True
        except (OSError, HTTPException, ValueError, KeyError, TypeError):
            pass
        time.sleep(5)
    print('::warning::Could not confirm the Pages revision before reporting scores')
    return False


def post(file):
    r=json.loads(file.read_bytes());pr=r['pr'];head=r['head']
    if type(pr)!=int or pr<=0 or not re.fullmatch(r'[0-9a-f]{40}',head) or file.stem!=f'{pr}-{head}':
        raise ValueError('Invalid trusted receipt identity')
    url = construction_url(r) if r['status']=='verified' else None
    ready = publication_ready() if url else False
    live=api(f'/pulls/{pr}')
    if live['head']['sha']!=head or live['base']['ref']!='feature/per-config-json' or live['state']!='open':return
    marker=f'<!-- math-witness:cloud:{pr}:{head} -->'
    if r['status']=='verified':
        msg=f"Verified {r['family_id']} / {r['config_id']} · objective `{r['objective']}` · score **{r['score']:.6f}**"
        if r['reproduction']:msg+='\n\nClassification: credited reproduction of the released Base.'
    elif r['status']=='invalid':
        msg='Validation failed. Check the JSON format, mathematical constraints and source declaration for this configuration.'
    else:raise ValueError('Unknown receipt type')
    footer=f'Commit `{head}` · GitHub-hosted evaluator.'
    old_body=f'{marker}\n{msg}\n\n{footer}'
    body=old_body
    upgradable={old_body}
    if url:
        msg+=f'\n\n[View your construction]({url})'
        notice='The website may still be updating. If your entry is missing, reopen the link shortly.'
        pending=f'{marker}\n{msg}\n\n{notice}\n\n{footer}'
        upgradable.add(pending)
        body=f'{marker}\n{msg}\n\n{footer}' if ready else pending
    page=1
    while True:
        comments=api(f'/issues/{pr}/comments?per_page=100&page={page}')
        for c in comments:
            if c['user']['login']!='github-actions[bot]' or not c['body'].startswith(marker):
                continue
            # Only upgrade known bot templates. Never overwrite custom edits.
            if url and c['body'] in upgradable and c['body']!=body:
                comment=api(f"/issues/comments/{c['id']}",dict(body=body),method='PATCH')
                print(comment['html_url'])
            return
        if len(comments)<100:break
        page+=1
    comment=api(f'/issues/{pr}/comments',dict(body=body))
    print(comment['html_url'])


if __name__=='__main__':
    if os.environ['GITHUB_EVENT_NAME']=='workflow_dispatch':
        files=sorted(Path('score-receipts').glob('*.json'))
    else:
        event=json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_bytes())
        files=[Path(f) for f in subprocess.check_output(['git','diff','--diff-filter=AM','--name-only','-z',event['before'],event['after'],'--','score-receipts/*.json']).decode().split('\0') if f]
    for f in files:post(f)
