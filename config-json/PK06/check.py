"""Check a PK06 witness locally against its frozen public size."""
import argparse
import hashlib
import json
from pathlib import Path
from json_witness import MAX_BYTES, parse_object, verify

HERE = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", help="Published configuration ID, e.g. n-187")
    parser.add_argument("construction", type=Path, help="The submitted construction.json")
    args = parser.parse_args()
    release = json.loads((HERE / "manifest.json").read_bytes())
    if hashlib.sha256((HERE / "json_witness.py").read_bytes()).hexdigest() != release["verifier_sha256"]:
        parser.error("Local verifier differs from this manifest")
    row = next((c for c in release["configs"] if c["config_id"] == args.config), None)
    if row is None:
        parser.error("Unknown public configuration")
    try:
        with args.construction.open("rb") as file:
            witness = parse_object(file.read(MAX_BYTES + 1))
        objective = verify(release["family_id"], row["n"], witness)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"Invalid witness: {exc}\n")
    print(f"{args.config} verified. R = {objective}. Base = {row['baseline']['objective']}.")


if __name__ == "__main__":
    main()
