"""Post a verified receipt from the publisher on its original GitHub PR."""
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.request

ROOT='https://api.github.com/repos/ZJUVAI/math-witness'


def api(path, data=None):
    body=None if data is None else json.dumps(data).encode()
    req=urllib.request.Request(ROOT+path,data=body,headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'],'User-Agent':'Math-Witness-Receipts','Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=30) as response:return json.load(response)


def post(file):
    r=json.loads(file.read_bytes());pr=r['pr'];head=r['head']
    if type(pr)!=int or pr<=0 or not re.fullmatch(r'[0-9a-f]{40}',head) or file.stem!=f'{pr}-{head}':
        raise ValueError('Invalid trusted receipt identity')
    live=api(f'/pulls/{pr}')
    if live['head']['sha']!=head or live['base']['ref']!='feature/per-config-json' or live['state']!='open':return
    marker=f'<!-- math-witness:cloud:{pr}:{head} -->'
    if r['status']=='verified':
        msg=f"Verified {r['family_id']} / {r['config_id']} · objective `{r['objective']}` · score **{r['score']:.6f}**"
        if r['reproduction']:msg+='\n\nClassification: credited reproduction of the released Base.'
    elif r['status']=='invalid':
        msg='Validation failed. Check the JSON format, mathematical constraints and source declaration for this configuration.'
    else:raise ValueError('Unknown receipt type')
    page=1
    while True:
        comments=api(f'/issues/{pr}/comments?per_page=100&page={page}')
        if any(c['user']['login']=='github-actions[bot]' and c['body'].startswith(marker) for c in comments):return
        if len(comments)<100:break
        page+=1
    comment=api(f'/issues/{pr}/comments',dict(body=f'{marker}\n{msg}\n\nCommit `{head}` · GitHub-hosted evaluator.'))
    print(comment['html_url'])


if __name__=='__main__':
    if os.environ['GITHUB_EVENT_NAME']=='workflow_dispatch':
        files=sorted(Path('score-receipts').glob('*.json'))
    else:
        event=json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_bytes())
        files=[Path(f) for f in subprocess.check_output(['git','diff','--diff-filter=AM','--name-only','-z',event['before'],event['after'],'--','score-receipts/*.json']).decode().split('\0') if f]
    for f in files:post(f)
