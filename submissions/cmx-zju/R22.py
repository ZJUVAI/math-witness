"""Construct a small-bandwidth order for the R22 graph."""

import hashlib
import random
import time


def _graph(n, deadline):
    adjacency = [0] * n
    labels = [str(i).encode("ascii") for i in range(n)]
    head = b"Fn12/R22/" + str(n).encode("ascii") + b"/"
    for i in range(n):
        if i % 8 == 0 and time.process_time() >= deadline:
            return None
        prefix = head + labels[i] + b"/"
        bit = 1 << i
        for j in range(i + 1, n):
            if (j == i + 1 or (i == 0 and j == n - 1)
                    or int.from_bytes(hashlib.sha256(prefix + labels[j]).digest()[:4], "big") % 100 < 17):
                adjacency[i] |= 1 << j
                adjacency[j] |= bit
    return adjacency


def _members(bits):
    while bits:
        bit = bits & -bits
        yield bit.bit_length() - 1
        bits ^= bit


def _bandwidth(order, adjacency):
    seen = 0
    degree_bitsets = [0] * len(order)
    best = 0
    for i, v in enumerate(order):
        neighbors = degree_bitsets[v]
        if neighbors:
            first = (neighbors & -neighbors).bit_length() - 1
            best = max(best, i - first)
        seen |= 1 << v
        bit = 1 << i
        for w in _members(adjacency[v] & ~seen):
            degree_bitsets[w] |= bit
    return best


def _initial(adjacency, rng, deadline):
    n = len(adjacency)
    deg = [row.bit_count() for row in adjacency]
    priorities = sorted(range(n), key=lambda v: (deg[v], rng.random()))
    neighbor_lists = [sorted(_members(row), key=lambda neighbor: deg[neighbor]) for row in adjacency]
    best = list(range(n))
    width = n - 1
    starts = priorities[:4] + rng.sample(priorities, min(n, 12))
    for root in starts:
        if time.process_time() >= deadline:
            break
        order = [root]
        visited = 1 << root
        for v in order:
            for w in neighbor_lists[v]:
                bit = 1 << w
                if not visited & bit:
                    visited |= bit
                    order.append(w)
        trial = _bandwidth(order, adjacency)
        if trial < width:
            best, width = order, trial
    return best, width


def _balls(adjacency):
    balls = []
    for v in range(len(adjacency)):
        seen = front = 1 << v
        layers = []
        while front:
            neighbors = 0
            for w in _members(front):
                neighbors |= adjacency[w]
            front = neighbors & ~seen
            if front:
                seen |= front
                layers.append(seen)
        balls.append(layers)
    return balls


def _decision(balls, order, bound, node_limit, deadline):
    """Try a bounded two-ended search with distance and Hall pruning."""
    n = len(order)
    full = (1 << n) - 1
    by_position = [full] * n
    for v, layers in enumerate(balls):
        for d, ball in enumerate(layers, 1):
            reach = bound * d
            size = ball.bit_count()
            if size > 2 * reach + 1:
                return None, True
            trim = max(0, size - reach - 1)
            for p in range(trim):
                by_position[p] &= ~(1 << v)
                by_position[n - 1 - p] &= ~(1 << v)

    layout = [0] * n
    nodes = 0
    stopped = False

    def visit(l, r, free, domains):
        nonlocal nodes, stopped
        nodes += 1
        if nodes >= node_limit or (nodes % 64 == 0 and time.process_time() >= deadline):
            stopped = True
            return False
        if l > r:
            return True

        left = domains[l] & free
        right = domains[r] & free
        if not left or not right:
            return False
        p = l if left.bit_count() <= right.bit_count() else r
        choices = left if p == l else right
        # End blocks sometimes have exactly as many available vertices as slots.
        # Reserve those vertices, or prune if there are too few.
        for start, step in ((l, 1), (r, -1)):
            union = 0
            for k in range(1, r - l + 1):
                q = start + (k - 1) * step
                union |= domains[q] & free
                count = union.bit_count()
                if count < k:
                    return False
                if count == k and start != p:
                    choices &= ~union
                if union == free:
                    break
        if not choices:
            return False
        if r == l:
            layout[p] = (choices & -choices).bit_length() - 1
            return True

        # Try vertices close to this slot in the incumbent first.
        candidates = order if p == l else reversed(order)
        for v in candidates:
            bit = 1 << v
            if not choices & bit:
                continue
            updated = domains.copy()
            for d, ball in enumerate(balls[v], 1):
                far = p + d * bound + 1 if p == l else p - d * bound - 1
                if far > r or far < l:
                    break
                slots = range(far, r + 1) if p == l else range(l, far + 1)
                mask = ~ball
                for q in slots:
                    updated[q] &= mask
            layout[p] = v
            if visit(l + (p == l), r - (p == r), free ^ bit, updated):
                return True
            if stopped:
                return False
        return False

    if visit(0, n - 1, full, by_position):
        return layout, True
    return None, not stopped


def _threshold_masks(n, cutoff):
    full = (1 << n) - 1
    return [full ^ (((1 << (min(n, i + cutoff + 1) - max(0, i - cutoff))) - 1)
                     << max(0, i - cutoff)) for i in range(n)]


def _improve(best, width, adjacency, rng, deadline, step_limit):
    n = len(best)
    tabu = [0] * n
    neighbors = [list(_members(row)) for row in adjacency]
    order = best[:]
    masks = [sum(1 << i for i, v in enumerate(order) if adjacency[u] >> v & 1)
             for u in range(n)]
    soft_gap = max(1, n // 32)
    target = 0
    idle = 0

    def swap(i, j):
        u, v = order[i], order[j]
        change = (1 << i) | (1 << j)
        for w in neighbors[u]:
            masks[w] ^= change
        for w in neighbors[v]:
            masks[w] ^= change
        order[i], order[j] = v, u

    for step in range(step_limit):
        if step % 12 == 0 and time.process_time() >= deadline:
            break
        if width <= 1:
            break
        if target != width - 1:
            target = width - 1
            far = _threshold_masks(n, target)
            near = _threshold_masks(n, max(0, target - soft_gap))
            very_far = _threshold_masks(n, min(n - 1, target + soft_gap))
        bad = [i for i, u in enumerate(order) if masks[u] & far[i]]
        if not bad:
            width = _bandwidth(order, adjacency)
            best = order[:]
            idle = 0
            continue

        idle += 1
        if idle >= max(35, n):
            idle = 0
            for _ in range(max(2, n // 10)):
                i, j = rng.sample(range(n), 2)
                swap(i, j)
            continue

        i = rng.choice(bad)
        u = order[i]
        a = masks[u]
        fi, ni, vi = far[i], near[i], very_far[i]
        best_delta = float("inf")
        chosen = i
        pos = list(range(n))
        rng.shuffle(pos)
        for j in pos:
            v = order[j]
            if j == i or tabu[v] > step:
                continue
            b = masks[v]
            # Common edge uv retains its length after the swap.
            adjacent = (a >> j) & 1
            if adjacent:
                a_other = a ^ (1 << j)
                b_other = b ^ (1 << i)
            else:
                a_other, b_other = a, b
            fj, nj, vj = far[j], near[j], very_far[j]
            over = ((a_other & fj).bit_count() - (a_other & fi).bit_count()
                    + (b_other & fi).bit_count() - (b_other & fj).bit_count())
            high = ((a_other & vj).bit_count() - (a_other & vi).bit_count()
                    + (b_other & vi).bit_count() - (b_other & vj).bit_count())
            low = ((a_other & nj).bit_count() - (a_other & ni).bit_count()
                   + (b_other & ni).bit_count() - (b_other & nj).bit_count())
            delta = 12 * over + 6 * high + low
            if delta < best_delta:
                best_delta = delta
                chosen = j
        if chosen != i:
            swap(i, chosen)
            tabu[u] = step + rng.randrange(2, 6)
    return best, width


def fun(n, time_budget_s, seed):
    """Return a list of vertices in layout order."""
    start = time.process_time()
    if n <= 2:
        return list(range(n))
    budget = max(0.0, min(1.0, time_budget_s)) * 0.88
    deadline = start + budget
    adjacency = _graph(n, deadline)
    if adjacency is None or time.process_time() >= deadline:
        return list(range(n))
    rng = random.Random(seed)
    best, width = _initial(adjacency, rng, deadline)
    if n <= 192 and time.process_time() < deadline:
        balls = _balls(adjacency)
        while width > 1 and time.process_time() < deadline:
            node_limit = 5500 if n <= 52 else 1800
            result, complete = _decision(balls, best, width - 1, node_limit, deadline)
            if result is None:
                if complete:
                    return best
                break
            best, width = result, _bandwidth(result, adjacency)
    if time.process_time() < deadline:
        best, width = _improve(best, width, adjacency, rng, deadline, 14000)
    return best
