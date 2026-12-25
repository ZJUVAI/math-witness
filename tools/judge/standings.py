"""Rank verified constructions per instance and award points per family."""
from collections import defaultdict
from fractions import Fraction as F

from rules import score


def ranks(entries, key):
    last = None
    out = []
    for pos, entry in enumerate(sorted(entries, key=key, reverse=True), 1):
        if key(entry) != last:
            rank = pos
        last = key(entry)
        out.append(dict(entry, rank=rank))
    return out


def display_points(value):
    """Round a nonnegative total half up, without single-task cutoffs."""
    if value.denominator == 1:
        return str(value)
    cents = (200 * value.numerator + value.denominator) // (2 * value.denominator)
    return f'{cents // 100}.{cents % 100:02}' if cents else '<0.01'


def board(tasks):
    users = {}
    history = defaultdict(list)
    families = defaultdict(dict)
    for t in tasks:
        direction = 1 if t['dir'] == 'max' else -1
        subs = [r for r in t['frames'] if r.get('author')]
        best = {}
        for r in subs:
            user = r['author']
            users.setdefault(user, dict(id=user, name=r['who'], sizes=0, verified=0))
            users[user]['verified'] += 1
            value = direction * F(r['value'])
            if user not in best or best[user][0] < value:
                best[user] = value, r
        for user in best:
            users[user]['sizes'] += 1
        for r in subs:
            user = r['author']
            value = direction * F(r['value'])
            r['rank'] = 1 + sum(v > value for other, (v, _) in best.items() if other != user)
            r['best'] = best[user][1] is r
            entry = dict(task=t['id'], key=r['key'], rank=r['rank'], value=r['value'],
                         best=r['best'], familyPoints=None)
            history[user].append(entry)
            if not r['best'] or t['group'] != 'Challenge':
                continue
            # Compare normalized scores across sizes. An exact tie credits one stable ID.
            s = score(t['dir'], t['l'], t['s'], t['t'], r['value'])
            if s is None:
                continue
            prev = families[user].get(t.get('family',t['f']))
            if prev is None or s > prev[0] or (s == prev[0] and t['id'] < prev[1]['task']):
                families[user][t.get('family',t['f'])] = s, entry

    for user, stats in users.items():
        scores = families[user]
        total = F(0)
        for s, entry in scores.values():
            points = s + max(0, s - 60)
            entry['familyPoints'] = display_points(points)
            total += points
        stats.update(points=total, families=len(scores), history=history[user],
                     breakthroughs=sum(s > 60 for s, _ in scores.values()),
                     matched=sum(s == 60 for s, _ in scores.values()))

    result = ranks(users.values(), lambda u: (u['points'], u['breakthroughs'], u['matched']))
    for u in result:
        u['points'] = display_points(u['points'])
    return result


def rank(data):
    data['users'] = board(data['tasks'])
    for t in data['tasks']:
        eligible = []
        for f in t['frames']:
            f.pop('place', None)
            if f.get('author'):
                if f['best']:
                    eligible.append(f)
            elif f['key'] == 'sol' or f.get('kind') == 'verified-program':
                eligible.append(f)
        sign = 1 if t['dir'] == 'max' else -1
        order = ranks(eligible, lambda f: sign * F(f['value']))
        by_key = {f['key']: f['rank'] for f in order}
        for f in eligible:
            f['place'] = by_key[f['key']]
