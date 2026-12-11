"""Show up to three publicly open configurations, without cloning a fork or solving one."""
import argparse
import json
from pathlib import Path
import random
import re

ROOT = Path(__file__).resolve().parents[1]


def shortlist(rows, interest, rng):
    words = re.findall(r"[^\s,，、]+", interest.casefold())
    scored = []
    for row in rows:
        terms = [row["family_id"], row["name"], *row["tags"]]
        matches = sum(any(word in term.casefold() for term in terms) for word in words)
        if matches or not words:
            scored.append((-matches, row["visible_authors"], rng.random(), row))
    chosen = []
    families = set()
    while scored and len(chosen) < 3:
        best = min(scored, key=lambda item: (item[0], item[1], item[3]["family_id"] in families, item[2]))
        scored.remove(best)
        row = best[3]
        families.add(row["family_id"])
        chosen.append(row)
    return chosen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interest", default="", help="领域、方法或题号，例如 装填、局部搜索、DG07")
    args = parser.parse_args()
    data = json.loads((ROOT / "discovery/catalog.json").read_text())
    rows = shortlist(data["configurations"], args.interest, random.SystemRandom())
    for row in rows:
        print(f"{row['family_id']} · {row['name']} · {row['config_id']} · {row['version']}")
        print(f"  {row['definition']} Base {row['base']}，当前最佳（含 Base）{row['best']}，社区上榜作者 {row['visible_authors']} 位。")
        print(f"  {row['idea']} 说明：discovery/{row['brief']}")
    if not rows:
        print("没有匹配的公开配置。请更换兴趣或清空筛选。")


if __name__ == "__main__":
    main()
