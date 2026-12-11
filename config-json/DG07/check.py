"""Exact planar unit distances using SymPy and a separate rational-polynomial edge counter.

Field parser and primary verifier adapted from the frozen DG07 family.
"""
import re
from fractions import Fraction
from math import gcd
from functools import reduce
import sympy as sp
UNIT_DISTANCE = True
_RATIONAL = re.compile(r'-?(?:0|[1-9][0-9]*)(?:/[1-9][0-9]*)?\Z')
_X = sp.Symbol('x')


def _rational(v):
    if type(v) is int and v.bit_length() <= 256:
        return Fraction(v)
    if type(v) is str and len(v) <= 158 and _RATIONAL.fullmatch(v):
        q = Fraction(v)
        if max(q.numerator.bit_length(), q.denominator.bit_length()) <= 256:
            return q
    raise ValueError('expected integer or rational string, at most 256 bits / 158 characters')


def _parse(n, solution):
    if type(n) is not int or n < 3 or not isinstance(solution, dict):
        raise ValueError('expected integer n >= 3 and dictionary')
    if ('minimal_polynomial' in solution) != ('isolating_interval' in solution):
        raise ValueError('field keys must both be supplied or both omitted')
    raw = solution.get('minimal_polynomial', [0, 1])
    if not isinstance(raw, list) or not 2 <= len(raw) <= 65:
        raise ValueError('field degree must be 1 through 64')
    if any(type(c) is not int or c.bit_length() > 128 for c in raw) or raw[-1] <= 0:
        raise ValueError('field coefficients must be integers of at most 128 bits, positive leading coefficient')
    interval = solution.get('isolating_interval', [-1, 1])
    if not isinstance(interval, list) or len(interval) != 2:
        raise ValueError('expected two interval endpoints')
    lo, hi = map(_rational, interval)
    if lo > hi:
        raise ValueError('interval must satisfy lo <= hi')
    rows = solution.get('points')
    if not isinstance(rows, list) or len(rows) != n:
        raise ValueError('expected exactly n points')
    points = []
    degree = len(raw)-1
    for row in rows:
        if isinstance(row, dict) and set(row) == {'x', 'y'}:
            row = [row['x'], row['y']]
        if not isinstance(row, list) or len(row) != 2:
            raise ValueError('expected [x,y] or an object with exactly x,y')
        point = []
        for coordinate in row:
            coeffs = coordinate if isinstance(coordinate, list) else [coordinate]
            if not 1 <= len(coeffs) <= degree:
                raise ValueError('coordinate polynomial must be nonempty and have degree less than field degree')
            point.append(tuple(map(_rational, coeffs)))
        points.append(tuple(point))
    return raw, lo, hi, points


def _success(n, degree, objective):
    return dict(valid=True, objective=str(objective), exact_objective=str(objective),
                objective_float=float(objective), certification='exact',
                details={'n': n, 'field_degree': degree, 'pairs_checked': n*(n-1)//2})


def verify(n: int, solution: dict) -> dict:
    try:
        raw, lo, hi, rows = _parse(n, solution)
        if reduce(gcd, raw) != 1:
            raise ValueError('minimal polynomial must be primitive')
        f = sp.Poly.from_list(raw[::-1], _X, domain=sp.QQ)
        if not f.is_irreducible:
            raise ValueError('minimal polynomial is reducible')
        if f.count_roots(sp.Rational(lo), sp.Rational(hi)) != 1:
            raise ValueError('interval must isolate exactly one real root')
        def poly(c):
            return sp.Poly.from_list(c[::-1], _X, domain=sp.QQ)
        def key(p):
            return tuple(p.all_coeffs()[::-1])
        points = [(poly(x).rem(f), poly(y).rem(f)) for x,y in rows]
        if len({(key(x),key(y)) for x,y in points}) != n:
            raise ValueError('duplicate points in the field')
        squares, distances, units = {}, set(), 0
        # Memoizing repeated coordinate differences accelerates lattice witnesses;
        # each new square is still computed by SymPy's polynomial remainder.
        def square(p):
            k = key(p)
            if k not in squares:
                squares[k] = (p*p).rem(f)
            return squares[k]
        for i,(x,y) in enumerate(points):
            for u,v in points[:i]:
                d = key(square(x-u)+square(y-v))
                if UNIT_DISTANCE:
                    units += d == (1,)
                else:
                    distances.add(d)
        return _success(n, len(raw)-1, units if UNIT_DISTANCE else len(distances))
    except Exception as exc:
        return {'valid': False, 'error': str(exc)}


def _trim(a):
    a = list(a)
    while len(a) > 1 and not a[-1]:
        a.pop()
    return tuple(a or [Fraction(0)])


def _remainder(a, b):
    work = list(a)
    while len(work) >= len(b):
        scale = work[-1]/b[-1]
        offset = len(work)-len(b)
        if scale:
            for j in range(len(b)-1):
                work[offset+j] -= scale*b[j]
        work.pop()
    return _trim(work)


def _subtract(a,b):
    return _trim([(a[i] if i<len(a) else 0)-(b[i] if i<len(b) else 0) for i in range(max(len(a),len(b)))])


def _square_mod(a,f):
    out = [Fraction(0)]*(2*len(a)-1)
    for i,c in enumerate(a):
        if c:
            out[2*i] += c*c
            for j in range(i):
                if a[j]:
                    out[i+j] += 2*c*a[j]
    return _remainder(out,f)



def certified_edges(n, witness):
    """Compute the public edge list independently of the SymPy objective."""
    if not isinstance(witness, dict) or set(witness) - {'points','minimal_polynomial','isolating_interval'}:
        raise ValueError('Expected DG07 points and optional exact field')
    result = verify(n, witness)
    if not result['valid']:
        raise ValueError(result['error'])
    raw, _, _, pts = _parse(n, witness)
    field = tuple(map(Fraction, raw))
    squares = {}
    def square(x, y):
        delta = _subtract(x, y)
        if delta not in squares:
            squares[delta] = _square_mod(delta, field)
        return squares[delta]
    edges = []
    for j, (x, y) in enumerate(pts):
        for i in range(j):
            xx, yy = square(x,pts[i][0]), square(y,pts[i][1])
            if xx[0] + yy[0] == 1 and all(
                (xx[k] if k < len(xx) else 0) + (yy[k] if k < len(yy) else 0) == 0
                for k in range(1,max(len(xx),len(yy)))
            ):
                edges.append((i,j))
    if len(edges) != int(result['objective']):
        raise ValueError('Independent unit-edge count disagrees')
    return edges
