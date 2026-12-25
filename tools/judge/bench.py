"""Read-only jobs. The verifier never executes a contributor's program."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import urllib.request
from fractions import Fraction

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from core import tasks, sha, prepare, Invalid
from rules import score, show
from v2_replay import run


def output(key, value):
    with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
        print(key + '=' + json.dumps(value, separators=(',', ':')), file=f)


class FixedHost(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def download(row):
    # Only URLs from validated ASCII identifiers and immutable Git objects.
    url = 'https://raw.githubusercontent.com/{repo}/{head}/{path}'.format(**row)
    with urllib.request.build_opener(FixedHost).open(url, timeout=40) as response:
        data = response.read(2097153)
    if len(data) > 2097152 or hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest() != row['blob']:
        raise Invalid('Package size or identity mismatch.')
    return data


def verify(row, data):
    key = row['task']
    _, raw, _ = prepare(key, data)
    proc = subprocess.run([sys.executable, '-ISB', str(HERE/'verify.py'), key],
                          cwd=HERE, input=raw, capture_output=True, timeout=105,
                          env={'PATH':'/usr/bin:/bin', 'LC_ALL':'C'})
    if proc.returncode or len(proc.stdout)>4096:
        raise Invalid('Verifier could not certify the result.')
    x = str(Fraction(proc.stdout.strip().decode()))
    return dict(objective=x, digest=sha(raw), archive=sha(data), points=points(key,x))


def points(key, x):
    t = tasks[key]
    return show(score(t['dir'], t['l'], t['s'], t['t'], x))


def replay(row):
    data = download(row)
    src, raw, _ = prepare(row['task'], data)
    run(dict(row, archive=sha(data), expected=sha(raw), source=sha(src),
             kit=tasks[row['task']]['sha']))


if __name__ == '__main__':
    if sys.argv[1] == 'replay':
        replay(json.loads(os.environ['TICKET']))
    elif sys.argv[1] == 'verify':
        import time
        token = os.environ.pop('GH_TOKEN')
        batch = json.loads(os.environ['BATCH'])
        endpoint = ('https://api.github.com/repos/ZJUVAI/math-witness/actions/runs/'
                    + os.environ['GITHUB_RUN_ID'] + '/attempts/'
                    + os.environ['GITHUB_RUN_ATTEMPT'] + '/jobs?per_page=100')
        headers = {'Authorization':'Bearer '+token,'User-Agent':'Math-Witness-V2'}
        for _ in range(6):
            jobs = []
            for page in range(1, 4):
                req = urllib.request.Request(endpoint + '&page='+str(page), headers=headers)
                with urllib.request.build_opener(FixedHost).open(req,timeout=25) as response:
                    part = json.load(response)
                jobs.extend(part['jobs'])
                if len(jobs)>=part['total_count']:
                    break
            outcomes = {job['name']:job['conclusion'] for job in jobs}
            if all(outcomes.get('Replay '+row['key']) for row in batch):
                break
            time.sleep(4)
        else:
            raise RuntimeError('Missing hosted replay outcomes. Keep submissions queued.')
        # A failed entry must not invalidate other authors' independent results.
        from concurrent.futures import ThreadPoolExecutor
        def evaluate(row):
            if outcomes['Replay '+row['key']] != 'success':
                return {'error':'replay'}
            try:
                return verify(row, download(row))
            except (Invalid, ArithmeticError, ValueError, TypeError, subprocess.TimeoutExpired):
                return {'error':'verify'}
            except OSError:
                return None  # Transient network failure. Leave this item in the queue.
        with ThreadPoolExecutor(max_workers=4) as workers:
            results = {r['key']:v for r,v in zip(batch,workers.map(evaluate,batch))}
        output('results',results)
