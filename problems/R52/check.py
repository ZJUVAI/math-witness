"""Run a trusted participant program on the public R52 example."""
import argparse
import json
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
    signs = runpy.run_path(parser.parse_args().solver)["fun"](53, 1, 1729)
    print(json.dumps({"public_n":53,"energy":energy(53, signs)}))
