import random


def fun(n, time_budget_s, seed):
    """Try a few fixed-weight cyclic sets and retain the lowest difference energy."""
    rng = random.Random(seed)
    weight = n // 3
    attempts = max(1, min(12, 120000 // max(1, weight * weight)))
    best_energy = None
    best_points = []
    for _ in range(attempts):
        points = rng.sample(range(n), weight)
        frequencies = [0] * n
        for i, a in enumerate(points):
            for b in points[:i]:
                frequencies[(a - b) % n] += 1
                frequencies[(b - a) % n] += 1
        energy = sum(count * count for count in frequencies)
        if best_energy is None or energy < best_energy:
            best_energy = energy
            best_points = points
    signs = [-1] * n
    for point in best_points:
        signs[point] = 1
    return signs
