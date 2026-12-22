"""Accuracy test: run the pipeline on every photo in ground_truth.csv and score it.

    uv run python evals/run_eval.py [--model claude-sonnet-5-5] [--only water] [--label v2]

Counts are compared in single units (bottles, cans): a crate or case counts as its contents.
`match` lists words that identify the product in the pipeline's naming. Photos stay out of git
and are never used for training.
"""

import argparse
import csv
import json
import sys
import time
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from app.images import open_image
from app.pipeline import count_photo


def score(truth: list[dict], result) -> dict:
    used: set[int] = set()
    rows = []
    for t in truth:
        words = t["match"].split("|")
        hits = [i for i, p in enumerate(result.products) if i not in used and any(w in p.name.lower() for w in words)]
        used.update(hits)
        want = int(t["true_count"])
        got = sum(result.products[i].items for i in hits)
        flagged = any(result.products[i].flagged for i in hits)
        rows.append({"product": t["product"], "true": want, "got": got, "flagged": flagged})
    # Anything not in the truth list is a false count.
    for i, p in enumerate(result.products):
        if i not in used:
            rows.append({"product": f"(extra) {p.name}", "true": 0, "got": p.items, "flagged": p.flagged})
    return {"rows": rows}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--model")
    parser.add_argument("--effort", help="thinking level: low, medium, high")
    parser.add_argument("--catalogue", type=Path, help="text file of stocked product names, one per line")
    parser.add_argument("--truth", default="ground_truth.csv", help="ground_truth_public.csv: openly licensed photos")
    parser.add_argument("--pause", type=float, default=0, help="seconds between photos, for per-minute limits")
    parser.add_argument("--only", help="run photos whose name contains this")
    parser.add_argument("--label", default="run")
    args = parser.parse_args()

    truth: dict[str, list[dict]] = defaultdict(list)
    with open(HERE / args.truth, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            truth[row["photo"]].append(row)

    catalogue = args.catalogue.read_text(encoding="utf-8").split("\n") if args.catalogue else None
    catalogue = [n.strip() for n in catalogue if n.strip()] if catalogue else None
    all_rows, cost, seconds, report = [], 0.0, [], {}
    for photo, wanted in truth.items():
        if args.only and args.only not in photo:
            continue
        path = HERE / "photos" / photo
        if not path.exists():
            print(f"{photo}: missing, skipped")
            continue
        time.sleep(args.pause)
        try:
            result = count_photo(open_image(path), model=args.model, effort=args.effort, catalogue=catalogue)
        except Exception as err:  # noqa: BLE001 - one bad photo must not stop the run
            print(f"{photo}: FAILED {type(err).__name__}: {err}")
            all_rows += [{"true": int(t["true_count"]), "got": 0, "flagged": True} for t in wanted]
            continue
        scored = score(wanted, result)
        report[photo] = scored | {"seconds": result.seconds, "cost": result.claude.cost_usd}
        cost += result.claude.cost_usd
        seconds.append(result.seconds)
        print(f"\n{photo}  {result.seconds:.1f}s  ${result.claude.cost_usd:.4f}  {result.claude.model}")
        for r in scored["rows"]:
            mark = "ok " if r["true"] == r["got"] else "OFF"
            print(f"  {mark} true {r['true']:>3}  got {r['got']:>3}  {'flag' if r['flagged'] else '    '}  {r['product']}")
        all_rows += scored["rows"]

    n = len(all_rows) or 1
    errors = [abs(r["true"] - r["got"]) for r in all_rows]
    summary = {
        "lines": len(all_rows),
        "mean_abs_error": round(sum(errors) / n, 2),
        "exact_rate": round(sum(e == 0 for e in errors) / n, 3),
        "within_one_rate": round(sum(e <= 1 for e in errors) / n, 3),
        "total_true": sum(r["true"] for r in all_rows),
        "total_got": sum(r["got"] for r in all_rows),
        "silent_wrong": sum(1 for r in all_rows if r["true"] != r["got"] and not r["flagged"]),
        "claude_cost_per_photo": round(cost / max(1, len(report)), 5),
        "seconds_per_photo": round(sum(seconds) / max(1, len(seconds)), 1),
    }
    print("\n" + json.dumps(summary, indent=1))
    out = HERE / "output"
    out.mkdir(exist_ok=True)
    (out / f"eval_{args.label}.json").write_text(
        json.dumps({"summary": summary, "photos": report}, indent=1, ensure_ascii=False), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
