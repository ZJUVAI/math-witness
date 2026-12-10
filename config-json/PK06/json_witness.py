"""Strict JSON input and trusted mathematical verification for public fixed configurations."""
from fractions import Fraction
import json
from math import lcm
import re


MAX_BYTES = 1_048_576
MAX_DEPTH = 32


def _unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON field")
        result[key] = value
    return result


def _integer(s):
    if len(s.lstrip("-")) > 64:
        raise ValueError("integer is too large")
    return int(s)


def _no_constant(_):
    raise ValueError("nonfinite JSON number")


def parse_object(raw_bytes):
    """Read one bounded UTF-8 JSON object; never interpret user strings as code."""
    if not isinstance(raw_bytes, bytes) or len(raw_bytes) > MAX_BYTES:
        raise ValueError("expected at most 1 MiB of JSON bytes")
    try:
        value = json.loads(raw_bytes.decode("utf-8"), object_pairs_hook=_unique,
                           parse_int=_integer, parse_constant=_no_constant)
    except (UnicodeError, RecursionError) as exc:
        raise ValueError("invalid JSON encoding or nesting") from exc
    if type(value) is not dict:
        raise ValueError("expected a JSON object")
    stack = [(value, 1)]
    while stack:
        item, depth = stack.pop()
        if depth > MAX_DEPTH:
            raise ValueError("JSON nesting is too deep")
        if type(item) is dict:
            stack.extend((child, depth + 1) for child in item.values())
        elif type(item) is list:
            stack.extend((child, depth + 1) for child in item)
        elif type(item) is float:
            # Exact pilot objects use integers; do not silently round 1.0, 1e300, etc.
            raise ValueError("use integer JSON literals for this pilot")
    return value


def rational(value):
    if type(value) is int and abs(value) < 10**64:
        return Fraction(value)
    if type(value) is str and re.fullmatch(r"-?[0-9]{1,64}(?:/[0-9]{1,64})?", value):
        try:
            return Fraction(value)
        except ZeroDivisionError:
            pass
    raise ValueError("expected an integer or an exact rational string (up to 64 digits per component)")


def verify(family, n, witness):
    """Return the validated exact objective. n comes from the trusted release."""
    if family != "PK06" or type(n) is not int or not 1 <= n <= 512:
        raise ValueError("unsupported family or disk count")
    if type(witness) is not dict or set(witness) != {"R", "centers"}:
        raise ValueError("expected R and centers")
    centers = witness["centers"]
    if type(centers) is not list or len(centers) != n:
        raise ValueError("expected one center per disk, ordered by increasing radius")
    radius = rational(witness["R"])
    if radius < n:
        raise ValueError("enclosing radius smaller than a disk")
    points = []
    for i, pair in enumerate(centers, start=1):
        if type(pair) is not list or len(pair) != 2:
            raise ValueError("each center must be a pair [x,y]")
        x, y = map(rational, pair)
        if x*x + y*y > (radius - i)**2:
            raise ValueError(f"disk {i} leaves the enclosing circle")
        # Scale each point independently. Avoid unbounded global LCM for unrelated denominators.
        scale = lcm(x.denominator, y.denominator)
        X, Y = x.numerator*(scale//x.denominator), y.numerator*(scale//y.denominator)
        for j, (u, v, denom) in enumerate(points, start=1):
            dx = X*denom-u*scale
            dy = Y*denom-v*scale
            if dx*dx + dy*dy < ((i+j)*scale*denom)**2:
                raise ValueError(f"disks {i} and {j} overlap")
        points.append((X, Y, scale))
    return radius
