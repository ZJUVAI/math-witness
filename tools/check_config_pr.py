"""Read a single JSON submission exclusively from Git blobs; execute no head content."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit


MAX_BYTES = 2 * 1024 * 1024
SHA = re.compile(r"[0-9a-f]{40}")
SLUG = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?")


def strict_object(raw):
    def unique(entries):
        row = dict(entries)
        if len(row) != len(entries):
            raise ValueError("Duplicate JSON object key")
        return row

    def invalid(_):
        raise ValueError("Use finite JSON numbers")

    try:
        obj = json.loads(raw.decode("utf-8"), object_pairs_hook=unique, parse_constant=invalid)
    except (UnicodeError, RecursionError) as exc:
        raise ValueError("Invalid or excessively nested UTF-8 JSON") from exc
    if not isinstance(obj, dict):
        raise ValueError("Expected a JSON object")
    return obj


def gh_url(value):
    if not isinstance(value, str) or len(value) > 2000 or any(ord(c)<32 for c in value):
        raise ValueError("Invalid source URL")
    parsed = urlsplit(value)
    if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("Supply an HTTP(S) public source citation")
    return value


def git_blob(checkout, commit, name, cap, optional=False):
    def git(*args):
        return subprocess.check_output(["git", "-C", str(checkout), *args], timeout=20)
    entry = git("ls-tree", "-l", commit, "--", name).split(b"\t")[0].split()
    if optional and not entry:
        return None
    if len(entry) != 4 or entry[:2] != [b"100644", b"blob"] or int(entry[3]) > cap:
        raise ValueError(f"Expected regular Git blob of at most {cap} bytes: {name}")
    return git("cat-file", "blob", entry[2].decode())


def inspect(checkout, base, head, login):
    if not all(SHA.fullmatch(s) for s in (base, head)) or not SLUG.fullmatch(login.lower()):
        raise ValueError("Invalid Git revision or GitHub user")
    changes = subprocess.check_output(["git", "-C", str(checkout), "diff", "--name-only",
                                       "--no-renames", "-z", base+"..."+head, "--"], timeout=20)
    paths = set(filter(None, changes.decode("utf-8").split("\0")))
    pattern = rf"submissions/{re.escape(login.lower())}/([A-Z]{{1,2}}[0-9]{{2}})/([a-z0-9][a-z0-9-]{{0,39}})/construction\.json"
    matches = [(p,m) for p in paths if (m:=re.fullmatch(pattern,p))]
    if len(matches) != 1:
        raise ValueError("Update construction.json for exactly one public configuration under your login")
    name, match = matches[0]
    family, config = match.groups()
    meta_path = name.rsplit("/",1)[0]+"/meta.json"
    if paths - {name, meta_path}:
        raise ValueError("Only construction.json and its optional meta.json may change")
    manifest = strict_object(git_blob(checkout, base, f"config-json/{family}/manifest.json", 8*MAX_BYTES))
    if manifest["family_id"] != family or not any(c["config_id"] == config for c in manifest["configs"]):
        raise ValueError("Configuration is not in the trusted base manifest")
    raw = git_blob(checkout, head, name, MAX_BYTES)
    metadata = git_blob(checkout, head, meta_path, 8192, optional=True)
    meta = strict_object(metadata) if metadata is not None else {}
    if set(meta)-{"source", "reproduction"} or type(meta.get("reproduction",False)) is not bool:
        raise ValueError("Metadata accepts only source and a boolean reproduction declaration")
    if "source" in meta:
        gh_url(meta["source"])
    if meta.get("reproduction") and not meta.get("source"):
        raise ValueError("Cite the public source when declaring a reproduction")
    return dict(family_id=family, config_id=config, construction=strict_object(raw), metadata=meta,
                construction_sha256=hashlib.sha256(raw).hexdigest(), manifest=manifest)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    for key in ("base","head","login"):
        parser.add_argument(key)
    parser.add_argument("--checkout",type=Path,default=Path("."))
    parser.add_argument("--payload",action="store_true",help="export the validated inputs to the trusted judge")
    args=parser.parse_args()
    try:
        result=inspect(args.checkout,args.base,args.head,args.login)
        print(json.dumps(result,ensure_ascii=True,allow_nan=False) if args.payload else "Single-configuration JSON format OK")
    except (ValueError, KeyError, RecursionError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Invalid submission: {error}\n")
