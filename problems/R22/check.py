"""Run the public practice case on a solver you trust, on your own machine."""
import argparse
import hashlib
import json
from pathlib import Path
import runpy


def edges(n):
    for left in range(n):
        for right in range(left + 1, n):
            text = f"Fn12/R22/{n}/{left}/{right}".encode("ascii")
            h = int.from_bytes(hashlib.sha256(text).digest()[:4], "big")
            if right == left + 1 or (left == 0 and right == n - 1) or h % 100 < 17:
                yield left, right


def check(n, order):
    if type(order) is not list or any(type(v) is not int for v in order) or sorted(order) != list(range(n)):
        raise ValueError("expected a permutation of range(n)")
    position = {vertex: i for i, vertex in enumerate(order)}
    graph = list(edges(n))
    return {"n": n, "edges": len(graph),
            "bandwidth": max(abs(position[i] - position[j]) for i, j in graph)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("solver")
    practice = json.loads((Path(__file__).resolve().parents[1] / "development.json").read_text())["R22"]["practice"]
    parser.add_argument("--n", type=int, choices=practice, default=20)
    args = parser.parse_args()
    result = runpy.run_path(args.solver)["fun"](args.n, 1, 1729)
    print(json.dumps(check(args.n, result)))
