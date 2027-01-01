#!/usr/bin/env python3
"""New submissions earn 10% of the previous points. Points already earned are kept.

Run from the repo root, just before you deploy:
  python3 install_points_reduction.py --dry-run
  python3 install_points_reduction.py
The cutoff defaults to the moment you run it; override with --cutoff 2027-01-02T00:00:00Z
"""
import argparse
import sys
from datetime import datetime, timezone
from pathlib import Path

LB = "lib/challenges/leaderboard.ts"
CRON = "app/api/cron/rotate-weekly-challenges/route.ts"
PAGE = "app/challenges/page.tsx"
HELP = "app/components/account/help/HelpTab.tsx"
EXPLAIN = "app/components/challenges/ChallengeExplainer.tsx"
TEST = "lib/challenges/points-cutoff.test.ts"

# file: (text that shows it is installed, [(old, new)])
EDITS = {
    LB: ("POINTS_CUTOFF", [
        ('/** Points awarded per published gallery submission',
         '/** Submissions made from this moment on earn 10% of the earlier points. */\n'
         'export const POINTS_CUTOFF = new Date("__CUTOFF__");\n\n'
         'export function scaledPoints(full: number, submittedAt: Date | string | null): number {\n'
         '  if (submittedAt !== null && new Date(submittedAt) < POINTS_CUTOFF) return full;\n'
         '  return full > 0 ? Math.max(1, Math.round(full / 10)) : 0;\n'
         '}\n\n'
         '/** Points awarded per published gallery submission'),
        ('  reviewed: boolean;\n};', '  reviewed: boolean;\n  submittedAt: Date | string | null;\n};'),
        ('      reviewed: a.reviewStatus === "approved",\n',
         '      reviewed: a.reviewStatus === "approved",\n      submittedAt: a.submittedAt,\n'),
        ('    for (const entry of buildLeaderboard(list, { period, now })) {\n',
         '    // Standing from earlier submissions only: these points are locked in.\n'
         '    const before = list.filter((a) => a.submittedAt !== null && new Date(a.submittedAt) < POINTS_CUTOFF);\n'
         '    const locked = new Map(\n'
         '      buildLeaderboard(before, { period, now }).map((e) => [e.participantKey, pointsForRank(e.rank)]),\n'
         '    );\n'
         '    for (const entry of buildLeaderboard(list, { period, now })) {\n'),
        ('      const earned = pointsForRank(entry.rank);\n',
         '      const kept = locked.get(entry.participantKey) ?? 0;\n'
         '      const gain = Math.max(0, pointsForRank(entry.rank) - kept);\n'
         '      // Anything gained after the cutoff counts at 10%.\n'
         '      const earned = kept + scaledPoints(gain, null);\n'),
        ('    const earned = pointsForGallerySubmission(submission.featured);\n',
         '    const earned = scaledPoints(pointsForGallerySubmission(submission.featured), submission.createdAt);\n'),
    ]),
    CRON: ("scaledPoints", [
        ('import { buildLeaderboard } from', 'import { buildLeaderboard, scaledPoints } from'),
        ('const pts = pointsForWeeklyRank(entry.rank, cycle.track);',
         'const pts = scaledPoints(pointsForWeeklyRank(entry.rank, cycle.track), entry.submittedAt);'),
    ]),
    PAGE: ("scaledPoints", [
        ('import { formatElapsed, type', 'import { formatElapsed, scaledPoints, type'),
        ('{pointsForWeeklyRank(entry.rank, track)} pts',
         '{scaledPoints(pointsForWeeklyRank(entry.rank, track), entry.submittedAt)} pts'),
    ]),
    HELP: ("10% of these", [
        ('additional points when featured.\n',
         'additional points when featured. Submissions from __DAY__ earn 10% of these values.\n'),
    ]),
    EXPLAIN: ("10% of these", [
        ('(+15 bonus if featured)."', '(+15 bonus if featured). Submissions from __DAY__ earn 10% of these values."'),
    ]),
}

TESTS = '''import assert from "node:assert/strict";
import { it } from "node:test";
import { POINTS_CUTOFF, scaledPoints } from "./leaderboard";

it("keeps earlier points and gives 10% from the cutoff", () => {
  assert.equal(scaledPoints(100, new Date(POINTS_CUTOFF.getTime() - 1)), 100);
  assert.equal(scaledPoints(100, POINTS_CUTOFF), 10);
  assert.equal(scaledPoints(5, POINTS_CUTOFF), 1);
  assert.equal(scaledPoints(0, POINTS_CUTOFF), 0);
});
'''


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--cutoff", help="UTC time, e.g. 2027-01-02T00:00:00Z")
    args = parser.parse_args()
    when = datetime.now(timezone.utc)
    if args.cutoff:
        when = datetime.fromisoformat(args.cutoff.replace("Z", "+00:00"))
        if when.tzinfo is None:
            sys.exit("--cutoff needs a time zone, e.g. ...Z or +01:00")
        when = when.astimezone(timezone.utc)
    stamp = when.strftime("%Y-%m-%dT%H:%M:%SZ")
    day = f"{when.day} {when.strftime('%B %Y')}"

    pending = {}
    for name, (marker, edits) in EDITS.items():
        path = Path(name)
        if not path.is_file():
            sys.exit(f"Missing {name}. Run this from the repo root.")
        raw = path.read_bytes().decode("utf-8")
        crlf = "\r\n" in raw
        text = raw.replace("\r\n", "\n")
        if marker in text:
            print(f"Already installed: {name}")
            continue
        for old, new in edits:
            if text.count(old) != 1:
                sys.exit(f"{name}: expected 1 match. Nothing was changed.\n---\n{old}")
            text = text.replace(old, new.replace("__CUTOFF__", stamp).replace("__DAY__", day))
        pending[path] = text.replace("\n", "\r\n") if crlf else text
    if not Path(TEST).exists():
        pending[Path(TEST)] = TESTS
    for path, text in pending.items():
        if not args.dry_run:
            path.write_bytes(text.encode("utf-8"))
        print(f"{'Would write' if args.dry_run else 'Wrote'}: {path}")
    if LB in [p.as_posix() for p in pending]:
        print(f"Cutoff: {stamp}")


if __name__ == "__main__":
    main()
