"""Close only the verified PR revision after its receipt and public results exist."""
from pathlib import Path
import json
import re
import sys
import time
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hosted import URL, api, current, enc, sha, FixedHost

BOT_ID = 41898282
DIGEST = re.compile(r'[0-9a-f]{64}')
ENTRY = re.compile(r'result-[0-9a-f]{24}')


def public(path):
    # A separate, unauthenticated client. Never follow a URL in a comment or PR.
    req = urllib.request.Request(URL + path, headers={'User-Agent': 'Math-Witness-Publication-Check'})
    with urllib.request.build_opener(FixedHost).open(req, timeout=12) as response:
        data = response.read(12 * 1024 * 1024 + 1)
        if len(data) > 12 * 1024 * 1024:
            raise ValueError('Oversize public view')
        return data


def asset(key):
    if not DIGEST.fullmatch(key):
        raise ValueError('Invalid view ID')
    data = public('views/' + key + '.json')
    if sha(data) != key:
        raise ValueError('Stale public view')
    return json.loads(data)


def published():
    # Validate the same generation that a browser on the canonical domain sees.
    query = '?check=' + str(int(time.time()))
    envelope = json.loads(public('standings.json' + query))
    if sha(envelope['payload'].encode()) != envelope['digest']:
        raise ValueError('Inconsistent standings')
    data = json.loads(envelope['payload'])
    if data['schema'] != 1 or not DIGEST.fullmatch(data['base']):
        raise ValueError('Unsupported generation')
    if ('<meta name="atlas-base" content="' + data['base'] + '">').encode() not in public(query):
        raise ValueError('Homepage and standings differ')
    index = asset(data['catalog'])
    results = {(f['author'], f['key']): (task, f)
               for task, row in index.items() for f in row['frames'] if f.get('author')}
    return results, {u['id']: u for u in data['users']}


def candidates(state):
    rows = []
    for key, row in state.get('closing', {}).items():
        result = state['done'].get(key, '')
        if (ENTRY.fullmatch(result) and key == str(row['pr']) + '-' + row['head']
                and state['scored'].get(str(row['uid']) + '-' + row['blob']) == result
                and key not in state['receipts'] and key not in state['waiting']):
            rows.append(dict(row, entry=result))
    return rows


def delivered(row, task, digest):
    tag = '<!-- mw-v2-replay:' + row['head'] + ' -->'
    link = '#task=' + task + '&entry=' + row['entry'] + ')'
    path = 'issues/' + str(row['pr']) + '/comments?per_page=100&page='
    page = 1
    while True:
        comments = api(path + str(page))
        for comment in comments:
            body = comment.get('body') or ''
            if (comment['user']['id'] == BOT_ID and tag in body and link in body
                    and body.startswith('### Math Witness · ' + task + ' · ')
                    and 'points · verified' in body.splitlines()[0]
                    and 'Output SHA-256 `' + digest + '`' in body):
                return True
        if len(comments) < 100:
            return False
        page += 1


def synchronized(row, results, people, profiles):
    author, entry = row['author'].lower(), row['entry']
    if author not in people or (author, entry) not in results:
        return None
    task, meta = results[author, entry]
    if author not in profiles:
        profile = asset(people[author]['profile'])
        if profile['id'] != author or len(profile['history']) != people[author]['verified']:
            return None
        profiles[author] = {(h['task'], h['key']): h for h in profile['history']}
    record = profiles[author].get((task, entry))
    if not record or record['value'] != meta['value'] or record['rank'] != meta['rank']:
        return None
    frame = asset(meta['asset'])
    digest = sha(frame['raw'].encode())
    if (digest != frame['sha'] or any(frame[k] != meta[k] for k in ('key', 'author', 'value', 'points'))
            or entry != 'result-' + sha(enc([row['head'], task, digest]))[:24]):
        return None
    return task, digest


def finish(rows, wait=240):
    deadline = time.monotonic() + wait
    while rows:
        pending = []
        try:
            results, people = published()
        except (OSError, ValueError, KeyError) as exc:
            print('Public snapshot pending:', type(exc).__name__, flush=True)
            pending = rows
        else:
            profiles = {}
            for row in rows:
                try:
                    verified = synchronized(row, results, people, profiles)
                except (OSError, ValueError, KeyError) as exc:
                    print('View pending', row['pr'], type(exc).__name__)
                    verified = None
                if not verified:
                    pending.append(row)
                    continue
                if not delivered(row, *verified):
                    print('Receipt unavailable; left open', row['pr'])
                    continue
                # Re-read the live head after all potentially slow site checks.
                if not current(row):
                    print('Changed submission; left untouched', row['pr'])
                    continue
                response = api('pulls/' + str(row['pr']), {'state': 'closed'}, 'PATCH')
                if response['state'] != 'closed' or response['merged']:
                    raise RuntimeError('Unexpected PR state')
                print('Closed verified PR', row['pr'], row['entry'], flush=True)
        if not pending or time.monotonic() >= deadline:
            print('Awaiting next check:', len(pending))
            return
        rows = pending
        time.sleep(min(20, max(0, deadline-time.monotonic())))
