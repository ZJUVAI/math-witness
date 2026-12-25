"""Public, no-execution intake check. Read only the two blobs in the PR."""
import argparse
import ast
import json
import re
import subprocess


def git(*args):
    return subprocess.check_output(["git", *args])


def validate(base, head, login):
    if not all(re.fullmatch("[a-f0-9]{40}", sha) for sha in (base, head)):
        raise ValueError("Expected two complete commit SHAs")
    slug = login.lower()
    if not re.fullmatch("[a-z][a-z0-9-]{1,39}", slug):
        raise ValueError("Unsupported submission author slug")
    prefix = f"submissions/{slug}/"
    changes = set(filter(None, git("diff", "--name-only", "--no-renames", "-z", base + "..." + head).decode().split("\0")))
    if prefix + "R22.py" in changes:
        family = "R22"
        solver, meta = prefix + "R22.py", prefix + "meta.json"
    else:
        solvers = [p for p in changes if p.startswith(prefix) and p.endswith("/solver.py")]
        if len(solvers) != 1:
            raise ValueError("A PR must submit one solver")
        solver = solvers[0]
        family = solver[len(prefix):-len("/solver.py")]
        published = json.loads(git("show", base + ":problems/open.json"))
        if not re.fullmatch(r"[A-Z]{1,2}[0-9]{2}", family) or family == "R22" or family not in published:
            raise ValueError("The submitted family is not open")
        meta = prefix + family + "/meta.json"
    if solver not in changes or changes - {solver, meta}:
        raise ValueError("A PR must update one supported submission under the author's directory")

    def read_blob(path):
        entry = git("ls-tree", "-l", head, "--", path).split(b"\t")[0].split()
        if len(entry) != 4 or entry[:2] != [b"100644", b"blob"] or int(entry[3]) > 64000:
            raise ValueError("Expected a regular file of at most 64,000 bytes")
        return git("cat-file", "blob", entry[2].decode()).decode("utf-8")

    if json.loads(read_blob(meta)) != {"family": family, "author": slug}:
        raise ValueError("meta.json does not match the PR author's slug and family")
    source = ast.parse(read_blob(solver))
    if not any(isinstance(n, ast.FunctionDef) and n.name == "fun" for n in source.body):
        raise ValueError("Missing top-level fun function")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    parser.add_argument("head")
    parser.add_argument("login")
    args = parser.parse_args()
    validate(args.base, args.head, args.login)
    print("Submission format OK")
