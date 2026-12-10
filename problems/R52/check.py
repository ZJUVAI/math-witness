"""Run a trusted participant program on the public R52 example."""
import argparse
import json
from pathlib import Path
import runpy


def energy(n, signs):
    if (type(signs) is not list or len(signs) != n or
            any(type(s) is not int or s not in (-1,1) for s in signs) or signs.count(1) != n//3):
        raise ValueError("Expected n integer signs with exactly floor(n/3) positive")
    counts = [sum(signs[i] == signs[(i+d)%n] == 1 for i in range(n)) for d in range(1,n)]
    return sum(c*c for c in counts)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("solver")
    practice = json.loads((Path(__file__).resolve().parents[1] / "development.json").read_text())["R52"]["practice"]
    parser.add_argument("--n", type=int, choices=practice, default=53)
    args = parser.parse_args()
    signs = runpy.run_path(args.solver)["fun"](args.n, 1, 1729)
    print(json.dumps({"public_n": args.n, "energy": energy(args.n, signs)}))
