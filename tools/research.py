"""Validate reviewed records, build lazy indexes and preview second receipts. No posting."""
import argparse, json, re, zipfile, hashlib
from fractions import Fraction
from pathlib import Path

docs=Path(__file__).resolve().parents[1]/'docs'
site='https://zjuvai.cn/math-witness/'
def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def check(test, msg):
    if not test:
        raise ValueError(msg)

def preview(r, comments=()):
    tag=f"<!-- mw-research:{r['entry']}:{r['sha']} -->"
    if any(tag in (c.get('body') or '') for c in comments):
        return None
    return f"""### Math Witness · {r['task']} · Independent verification complete

We checked your construction with a separate AI-assisted verifier. {r['comparison']}

[Download verification package]({site}research/packages/{r['package']}) · [View result]({site}#task={r['task']}&entry={r['entry']}) · [Source]({r['reference']})

Download the ZIP and ask your agent to follow the submission guide inside. Please run the included checker and review the result before submitting it.

{tag}"""

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--embed',action='store_true')
    parser.add_argument('--out',type=Path,help='local review queue and unsent receipts')
    parser.add_argument('--comments',type=Path,help='directory of complete PR-N.json comment lists for duplicate checks')
    a=parser.parse_args()
    records=json.loads((docs/'research/index.json').read_bytes())
    rev=json.loads((docs/'revision.json').read_bytes())['revision']
    data=(docs/'updates'/f'{rev}.json').read_bytes()
    check(digest(data)==rev,'snapshot')
    tasks=json.loads((docs.parent/'tools/judge/tasks.json').read_bytes())
    rows={(c['id'],f['key']):f for c in json.loads(data)['changes'] for f in c['scene']['frames'] if f.get('author')}
    seen=set()
    previews={}
    for r in records:
        k,e=r['task'],r['entry']
        f=rows[k,e]
        check(e not in seen and (r['sha'],r['author'],r['value'])==(digest(f['raw'].encode()),f['author'],f['value']),e)
        seen.add(e)
        check(r['status'] in ('verified','recognized','reviewing','refinement') and r['reference'].startswith('https://'),e)
        if not r.get('package'):
            check(r['status'] in ('reviewing','refinement'),e)
            continue
        name=r['package']
        check(r['status'] in ('verified','recognized') and re.fullmatch(r'[A-Za-z0-9_-]+\.zip',name),e)
        p=docs/'research/packages'/name
        check(r['digest']==digest(p.read_bytes()),name)
        with zipfile.ZipFile(p) as z:
            root=p.stem+'/'
            expected={root+x for x in ('README.md','record.json','construction.json','verify.py','verification.txt','attribution.md','submission-guide.md','previous-record.md','SHA256SUMS')}
            check(set(z.namelist())==expected and len(z.namelist())==len(expected),name)
            meta=json.loads(z.read(root+'record.json'))
            binding=json.dumps([meta['revision'],k,r['sha']],separators=(',',':')).encode()
            check('result-'+digest(binding)[:24]==e,'commit mismatch')
            check(meta['task']==k and meta['author'].lower()==f['author'] and meta['official_result']==r['value'] and
                  meta['source']=='https://github.com/ZJUVAI/math-witness/pull/'+str(r['pr']) and
                  meta['construction_sha256']==digest(z.read(root+'construction.json'))==r['sha'],name)
        if r['status']=='verified':
            pr=r['pr']
            comments=json.loads((a.comments/f'PR-{pr}.json').read_bytes()) if a.comments else []
            body=preview(r,comments)
            if body:
                previews[pr]=body
    # Match compact profile rows by their verified frame digest without downloading the frames.
    standings=json.loads((docs/'standings.json').read_bytes())
    payload=json.loads(standings['payload'])
    check(payload['revision']==rev,'standings version')
    catalog=json.loads((docs/'views'/(payload['catalog']+'.json')).read_bytes())
    groups={}
    for r in records:
        frame=next(f for f in catalog[r['task']]['frames'] if f['key']==r['entry'])
        asset=frame['asset']
        body=(docs/'views'/(asset+'.json')).read_bytes()
        check(digest(body)==asset and json.loads(body)['sha']==r['sha'],asset)
        r=dict(r,asset=asset)
        for field,scope in [('task','tasks'),('author','profiles')]:
            check(re.fullmatch('[a-zA-Z0-9_-]+',r[field]),field)
            groups.setdefault(scope+'/'+r[field],[]).append(r)
    def update(path,data):
        if a.embed:
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
        else:
            check(path.read_bytes()==data,'run --embed to refresh '+path.name)
    routes={}
    for scope,rows_for_scope in groups.items():
        raw=json.dumps(rows_for_scope,ensure_ascii=False,separators=(',',':')).encode()
        routes[scope]=digest(raw)
        update(docs/'research'/(scope+'.json'),raw)
    module=docs/'research.js'
    js,n=re.subn('^const routes = .*;$','const routes = '+json.dumps(routes,sort_keys=True)+';',module.read_text(),flags=re.M)
    check(n==1,'research routes')
    update(module,js.encode())
    viewer=docs/'viewer.js'
    code,n=re.subn(r'research[.]js[?]rev=[0-9a-f]+','research.js?rev='+digest(module.read_bytes())[:16],viewer.read_text())
    check(n==1,'research import')
    update(viewer,code.encode())
    html=docs/'index.html'
    updated=html.read_text()
    for asset in ('app.js','viewer.js','style.css'):
        updated,n=re.subn(re.escape(asset)+r'\?rev=[0-9a-f]+',asset+'?rev='+digest((docs/asset).read_bytes())[:16],updated)
        check(n==1,asset)
    update(html,updated.encode())
    queue=[]
    for (k,e),f in rows.items():
        t=tasks[k]
        delta=Fraction(f['value'])-Fraction(t['s'])
        if e not in seen and t.get('group')=='Challenge' and (delta>0 if t['dir']=='max' else delta<0):
            queue.append(dict(task=k,entry=e,author=f['author'],value=f['value'],sha=f['sha']))
    if a.out:
        a.out.mkdir(exist_ok=True,parents=True)
        (a.out/'queue.json').write_text(json.dumps(dict(snapshot=rev,pending=queue),indent=2))
        for old in a.out.glob('PR-*.md'):
            if old.name not in {f'PR-{pr}.md' for pr in previews}:
                raise ValueError('Stale preview detected. Use a fresh output directory.')
        for pr,text in previews.items():
            (a.out/f'PR-{pr}.md').write_text(text+'\n')
    print(len(records),'reviewed entries,',len(queue),'awaiting screening,',len(previews),'unsent previews')
if __name__=='__main__':
    main()
