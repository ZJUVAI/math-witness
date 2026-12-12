"""Check one published JSON witness offline, or explicitly submit it using the participant's gh login."""
import argparse
from dataclasses import dataclass
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
import time
from tempfile import TemporaryDirectory
from urllib.parse import urlencode

from check_config_pr import SLUG, gh_url

REPO = "ZJUVAI/math-witness"
BRANCH = "feature/per-config-json"

PACKS = Path(__file__).resolve().parents[1] / "config-json"
FAMILIES = tuple(sorted(d.name for d in PACKS.iterdir() if (d / "manifest.json").is_file()))
PACK = PACKS / "PK06"
sys.path.insert(0, str(PACK))
from json_witness import MAX_BYTES, parse_object, verify as verify_disks


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


@dataclass
class Candidate:
    manifest: dict
    row: dict
    raw: bytes
    metadata: dict
    objective: str

    @property
    def family(self):
        return self.manifest["family_id"]

    @property
    def branch(self):
        # Reformatting the object or repeating a click identifies the same submission.
        identity = [self.manifest["version"], self.family, self.row["config_id"], parse_object(self.raw), self.metadata]
        digest = hashlib.sha256(canonical(identity)).hexdigest()
        return f"mw-json/{self.family}/{self.row['config_id']}/{digest}"

    def summary(self):
        return dict(family_id=self.family, config_id=self.row["config_id"], n=self.row["n"],
                    version=self.manifest["version"], objective=self.objective,
                    base_objective=self.row["baseline"]["objective"], metadata=self.metadata)


def prepare(config_id, path, version, source=None, reproduction=False, *, family="PK06"):
    if family not in FAMILIES:
        raise ValueError("Unknown family")
    folder = PACKS / family
    manifest = json.loads((folder / "manifest.json").read_bytes())
    if manifest["family_id"] != family or version != manifest["version"]:
        raise ValueError("Release version differs from the local manifest; reopen the configuration")
    parser_path = "config-json/PK06/json_witness.py"
    if family == "PK06":
        checksums = {parser_path: manifest["verifier_sha256"]}
    elif family in ("DG07", "R52"):
        checksums = manifest["public_checker_sha256"]
        family_checker = "problems/R52/check.py" if family == "R52" else "config-json/DG07/check.py"
        if set(checksums) != {parser_path, family_checker}:
            raise ValueError("Incomplete verifier pin")
    else:
        checksums = {}
    for filename, expected in checksums.items():
        if hashlib.sha256((PACKS.parent / filename).read_bytes()).hexdigest() != expected:
            raise ValueError("Local verifier differs from the frozen release")
    row = next((c for c in manifest["configs"] if c["config_id"] == config_id), None)
    if row is None:
        raise ValueError("Unknown public configuration")
    with path.open("rb") as file:
        raw = file.read(MAX_BYTES + 1)
    witness = parse_object(raw)
    if family == "PK06":
        objective = verify_disks(family, row["n"], witness)
    elif family == "R52":
        if set(witness) != {"signs"}:
            raise ValueError("Expected signs")
        energy = runpy.run_path(str(PACKS.parent / family_checker))["energy"]
        objective = energy(row["n"],witness["signs"])
    elif family == "DG07":
        checker = runpy.run_path(str(folder/"check.py"))["certified_edges"]
        objective = len(checker(row["n"],witness))
    else:
        expected = set(row["baseline"]["construction"])
        optional = {"minimal_polynomial","isolating_interval"} if family=="DG06" else set()
        allowed = [expected - optional, expected | optional]
        if "verifier_hashes" in manifest:
            alternatives = {
                "AX11": [{"signs"}, {"hex"}],
                "CD08": [{"codewords"}, {"count", "words_z64"}],
                "SQ06": [{"word"}, {"length", "word_b64"}],
                "FG04": [{"bases"}, expected | {"overrides"}],
            }
            allowed.extend(alternatives.get(family, []))
            if family in {"DG01", "DG10", "NX05", "NX06", "PK21", "NX14"}:
                allowed.extend([{"points"}, {"points", "denominator"}])
        if set(witness) not in allowed:
            raise ValueError("Unexpected top-level construction fields")
        objective = None
    base = row["baseline"]
    manifest_url = f"https://github.com/{REPO}/blob/{BRANCH}/config-json/{family}/manifest.json"
    base_source = base["source"] if base["kind"] not in ("internal","historical_same_size") else manifest_url
    if "verifier_hashes" in manifest:
        # A reviewed source can be a bibliographic note. Cite the immutable input
        # via the manifest when that note cannot serve as an HTTP citation.
        try:
            gh_url(base_source)
        except ValueError:
            base_source = manifest_url
    if source is not None:
        gh_url(source)
        if not all(c.isprintable() for c in source):
            raise ValueError("Invalid source URL")
    if reproduction and source is None:
        source = base_source
    identical = canonical(witness) == canonical(base["construction"])
    if identical and source not in (base_source, manifest_url):
        raise ValueError("Exact Base copy: use --reproduction or cite its published source")
    if reproduction and not identical:
        raise ValueError("--reproduction requires the exact published construction")
    metadata = {"source": source} if source else {}
    if identical:
        metadata["reproduction"] = True
    return Candidate(manifest, row, raw, metadata, str(objective) if objective is not None else (base["objective"] if identical else None))


class ApiError(RuntimeError):
    def __init__(self, message):
        super().__init__(message)
        match = re.search(r"\(HTTP (\d+)\)", message)
        self.status = int(match[1]) if match else None


def api(path, body=None):
    command = ["gh", "api", "--hostname", "github.com", path]
    if body is not None:
        command += ["--method", "POST", "--input", "-"]
    result = subprocess.run(command, input=None if body is None else canonical(body),
                            capture_output=True, timeout=60)
    if result.returncode:
        raise ApiError(result.stderr.decode(errors="replace").strip() or "GitHub CLI request failed")
    return json.loads(result.stdout)


def owned_fork(login):
    target = f"{login}/{REPO.split('/')[1]}"
    try:
        fork = api(f"repos/{target}")
    except ApiError as exc:
        if exc.status != 404:
            raise
        try:
            created = api(f"repos/{REPO}/forks", {})
            target = created["full_name"]
        except ApiError as race:
            if race.status != 422:
                raise
            # A concurrent submission may already have requested the same fork.
        for attempt in range(15):
            try:
                fork = api(f"repos/{target}")
                break
            except ApiError as pending:
                if pending.status != 404 or attempt == 14:
                    raise
                time.sleep(2)
    if (fork["owner"]["login"].lower() != login.lower() or not fork["fork"]
            or REPO.lower() not in {fork.get(k, {}).get("full_name", "").lower() for k in ("parent", "source")}):
        raise ValueError("The destination must be the signed-in user's fork of " + REPO)
    return fork["full_name"]


def git_url(repo):
    protocol = os.environ.get("MATH_WITNESS_GIT_PROTOCOL", "https")
    if protocol == "ssh":
        return f"git@github.com:{repo}.git"
    if protocol != "https":
        raise ValueError("MATH_WITNESS_GIT_PROTOCOL must be https or ssh")
    return f"https://github.com/{repo}.git"


def git_env():
    # A contributor may launch from a Git hook with its own index, worktree or object store.
    local_keys = {"GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS",
                  "GIT_CONFIG_COUNT", "GIT_OBJECT_DIRECTORY", "GIT_DIR", "GIT_WORK_TREE",
                  "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE", "GIT_INDEX_FILE", "GIT_REPLACE_REF_BASE",
                  "GIT_PREFIX", "GIT_INTERNAL_SUPER_PREFIX", "GIT_SHALLOW_FILE", "GIT_COMMON_DIR",
                  "GIT_NAMESPACE", "GIT_QUARANTINE_PATH", "GIT_DEFAULT_HASH"}
    env = {k: v for k, v in os.environ.items() if k not in local_keys
           and not k.startswith(("GIT_CONFIG_KEY_", "GIT_CONFIG_VALUE_", "GIT_AUTHOR_", "GIT_COMMITTER_"))}
    return dict(env, GIT_TERMINAL_PROMPT="0")


def git(cwd, *args, data=None):
    # Work only with Git objects in a temporary bare repo; never checkout contributor files.
    command = ["git", "-c", "core.hooksPath=/dev/null", "-c", "credential.helper=",
               "-c", "credential.helper=!gh auth git-credential", "-C", str(cwd), *args]
    result = subprocess.run(command, input=data, capture_output=True, timeout=120,
                            env=git_env())
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors="replace").strip() or "Git operation failed")
    return result.stdout


def lookup(login, uid, branch):
    query = urlencode(dict(state="all", base=BRANCH, head=f"{login}:{branch}", per_page=100))
    pulls = api(f"repos/{REPO}/pulls?{query}")
    matches = [p for p in pulls if p["user"]["id"] == uid and p["head"]["ref"] == branch
               and p["base"]["ref"] == BRANCH and p["base"]["repo"]["full_name"].lower() == REPO.lower()]
    if pulls and not matches:
        raise ValueError("Existing PR belongs to a different author or target")
    return next((p for p in matches if p["state"] == "open"), matches[0] if matches else None)


def verify_commit(work, base, head, login, candidate):
    checker = Path(__file__).with_name("check_config_pr.py")
    checked = subprocess.run([sys.executable, "-I", str(checker), base, head, login, "--checkout", str(work),
                              "--payload"], capture_output=True, env=git_env(), timeout=60)
    if checked.returncode:
        raise ValueError(checked.stderr.decode(errors="replace").strip() or "Git submission failed validation")
    payload = json.loads(checked.stdout)
    if (payload["manifest"] != candidate.manifest or payload["family_id"] != candidate.family
            or payload["config_id"] != candidate.row["config_id"] or payload["metadata"] != candidate.metadata
            or canonical(payload["construction"]) != canonical(parse_object(candidate.raw))):
        raise ValueError("Existing Git submission differs from the selected configuration or construction")


def make_commit(work, base, login, uid, candidate):
    git(work, "read-tree", base)
    folder = f"submissions/{login.lower()}/{candidate.family}/{candidate.row['config_id']}"
    files = {"construction.json": candidate.raw}
    if candidate.metadata:
        files["meta.json"] = canonical(candidate.metadata) + b"\n"
    else:
        git(work, "update-index", "--index-info", data=f"0 {'0' * 40}\t{folder}/meta.json\n".encode())
    for name, content in files.items():
        blob = git(work, "hash-object", "-w", "--stdin", data=content).decode().strip()
        git(work, "update-index", "--add", "--cacheinfo", f"100644,{blob},{folder}/{name}")
    tree = git(work, "write-tree").decode().strip()
    title = f"Submit {candidate.family} {candidate.row['config_id']}"
    return git(work, "-c", f"user.name={login}", "-c", f"user.email={uid}+{login}@users.noreply.github.com",
               "-c", "commit.gpgSign=false", "commit-tree", tree, "-p", base, "-m", title).decode().strip()


def submit(candidate):
    user = api("user")
    login, uid = user["login"], user["id"]
    if not SLUG.fullmatch(login.lower()) or type(uid) is not int or uid < 1:
        raise ValueError("Invalid authenticated GitHub account")
    upstream = git_url(REPO)
    branch = candidate.branch
    ref = f"refs/heads/{branch}"
    with TemporaryDirectory(prefix="mw-config-") as directory:
        work = Path(directory)
        git(work, "init", "--bare", "-q")
        git(work, "fetch", "--quiet", "--no-tags", upstream, f"refs/heads/{BRANCH}:refs/mw/base")
        base = git(work, "rev-parse", "refs/mw/base").decode().strip()
        remote_manifest = json.loads(git(work, "show", f"{base}:config-json/{candidate.family}/manifest.json"))
        if remote_manifest != candidate.manifest:
            raise ValueError("Published Base changed; update the local release and recheck your witness")
        pr = lookup(login, uid, branch)
        if pr:
            git(work, "fetch", "--quiet", "--no-tags", upstream, f"refs/pull/{pr['number']}/head")
            head = git(work, "rev-parse", "FETCH_HEAD").decode().strip()
            if head != pr["head"]["sha"]:
                raise ValueError("PR changed during verification; retry")
            comparison = base if pr["state"] == "open" else git(work, "rev-parse", f"{head}^").decode().strip()
            verify_commit(work, comparison, head, login, candidate)
            return dict(status="reused", state=pr["state"], pr_url=pr["html_url"], login=login)
        head = make_commit(work, base, login, uid, candidate)
        verify_commit(work, base, head, login, candidate)
        fork = git_url(owned_fork(login))
        if not git(work, "ls-remote", "--heads", fork, ref).strip():
            try:
                git(work, "push", "--quiet", fork, f"{head}:{ref}")
            except RuntimeError:
                # Another invocation may have won the race. Verify its actual commit below.
                if not git(work, "ls-remote", "--heads", fork, ref).strip():
                    raise
        git(work, "fetch", "--quiet", "--no-tags", fork, ref)
        pushed = git(work, "rev-parse", "FETCH_HEAD").decode().strip()
        verify_commit(work, base, pushed, login, candidate)
        try:
            pr = api(f"repos/{REPO}/pulls", dict(title=f"{candidate.family} {candidate.row['config_id']} construction",
                     body=f"One configuration of {candidate.manifest['version']}, submitted for verification.",
                     head=f"{login}:{branch}", base=BRANCH))
            status = "submitted"
        except ApiError as exc:
            if exc.status != 422:
                raise
            pr = lookup(login, uid, branch)
            if pr is None:
                raise
            status = "reused"
        if pr["user"]["id"] != uid or pr["head"]["sha"] != pushed:
            raise ValueError("PR author or revision changed during submission; inspect the PR on GitHub")
        return dict(status=status, state=pr["state"], pr_url=pr["html_url"], login=login)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("family", choices=FAMILIES)
    parser.add_argument("config", help="Public configuration, e.g. n-187")
    parser.add_argument("construction", type=Path)
    parser.add_argument("--version", required=True, help="Protocol version displayed on the task card")
    parser.add_argument("--source", help="Public URL cited by this construction")
    parser.add_argument("--reproduction", action="store_true", help="Cite and reproduce the exact public Base")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Verify offline (default)")
    mode.add_argument("--submit", action="store_true", help="Submit on GitHub using your signed-in gh account")
    args = parser.parse_args(argv)
    try:
        candidate = prepare(args.config, args.construction, args.version, args.source, args.reproduction, family=args.family)
        result = submit(candidate) if args.submit else {"status": "verified_locally" if candidate.family in ("DG07","PK06","R52") else "format_checked; mathematical verification on PR"}
    except (KeyError, OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"Submission: {exc}\n")
    print(json.dumps(dict(candidate.summary(), **result), ensure_ascii=False))


if __name__ == "__main__":
    main()
