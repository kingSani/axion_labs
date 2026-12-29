#!/usr/bin/env python3
"""
Axion Labs — Calibrate challenge target masses from Volumes.csv.

What this installer does:
1. Updates `data/drawings-manifest.json` with verified `volumeMm3`, `targetMassG`
   (at each entry's `densityGCm3`, rounded to 3 decimals), and `calibrated`
   for all 38 dimensioned drawings (leaving F360-10 uncalibrated since it is
   image-only with no dimensions).
2. Updates `scripts/import-drawings.ts` so future imports automatically seed
   `targetMassG` and `calibrated` from the manifest.
3. Creates `scripts/calibrate-drawings-from-csv.ts` using `@neondatabase/serverless`
   (HTTPS port 443) to update `modelling_challenges` in Neon Postgres.
4. Adds `"calibrate:drawings"` to `package.json`.

Run from the root of your `axion_labs` repository:
    python3 install_drawing_mass_calibration.py
    npm run calibrate:drawings -- --dry-run
    npm run calibrate:drawings
"""

import json
from pathlib import Path
import sys

ROOT = Path.cwd()

# Verified FreeCAD STEP volumes (in drawing units^3, 1 unit = 1 mm) from Volumes.csv.
# F360-10 (Contoured Plastic Bottle) is image-only with no dimensions -> None.
VOLUMES_MM3: dict[str, float | None] = {
    "3D-01": 844.2699081698746,
    "3D-02": 115.84256918549211,
    "3D-03": 81991.88753158985,
    "3D-04": 365964.38524248864,
    "3D-05": 114.06637061436471,
    "3D-06": 98837.42286517848,
    "3D-07": 7407.722099769937,
    "3D-08": 165790.48266232663,
    "3D-09": 26096.046546580845,
    "3D-10": 634384.2035604592,
    "3D-11": 1890500.7943344247,
    "3D-12": 1798.6488753761248,
    "3D-13": 127635.51970633803,
    "3D-14": 5.366861488059992,
    "3D-15": 4026046.9303788785,
    "3D-16": 2075.058760857363,
    "3D-17": 347809.4912435609,
    "3D-18": 4378.786385154519,
    "3D-19": 144.75638330539536,
    "3D-20": 2372.570014966309,
    "3D-21": 2995.636000901871,
    "3D-22": 64.28044152417266,
    "3D-23": 1381.531429501531,
    "3D-24": 130.496037443133,
    "3D-25": 410.6790366191742,
    "3D-26": 36.915672616273284,
    "3D-27": 217620.9171140995,
    "3D-28": 1285163.7661710908,
    "3D-29": 5022.898436325017,
    "F360-01": 43707.57791233345,
    "F360-02": 7335.3918052886465,
    "F360-03": 37289.70140639072,
    "F360-04": 23311.851713245083,
    "F360-05": 33365.535704342416,
    "F360-06": 318501.14802995615,
    "F360-07": 176685.92263049693,
    "F360-08": 93517.83343537271,
    "F360-09": 55.62594740695769,
    "F360-10": None
}

CALIBRATE_SCRIPT_TS = r"""/**
 * Calibrates `target_mass_g` and `calibrated = true` in Neon Postgres for all
 * drawings in `data/drawings-manifest.json` (or an optional `--csv Volumes.csv`).
 *
 * Uses `@neondatabase/serverless` over HTTPS (port 443) to avoid TCP 5432 blocks.
 *
 * Usage:
 *   npm run calibrate:drawings -- --dry-run
 *   npm run calibrate:drawings
 *   npm run calibrate:drawings -- --csv ./Volumes.csv
 */
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import { challengesTable } from "../db/schema";

config({ path: ".env.local" });
config();

type ManifestEntry = {
  drawingNumber: string;
  slug: string;
  title: string;
  mode: string;
  material: string;
  densityGCm3: number;
  volumeMm3?: number | null;
  targetMassG?: number | null;
  calibrated?: boolean;
};

/** Minimal RFC 4180 CSV parser supporting quoted fields with commas. */
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function loadCsvVolumes(csvPath: string): Map<string, number> {
  const raw = readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error(`CSV file ${csvPath} has no data rows.`);
  }
  const headers = parseCsvLine(lines[0]);
  const idIdx = headers.findIndex((h) => h.toLowerCase() === "id");
  const fcIdx = headers.findIndex((h) =>
    h.toLowerCase().startsWith("freecad step"),
  );
  const cqIdx = headers.findIndex((h) =>
    h.toLowerCase().startsWith("cadquery"),
  );
  if (idIdx < 0 || (fcIdx < 0 && cqIdx < 0)) {
    throw new Error(
      `Could not find ID and volume columns in ${csvPath}. Headers: ${headers.join(", ")}`,
    );
  }

  const map = new Map<string, number>();
  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line);
    const id = cols[idIdx] ?? "";
    const volStr =
      (fcIdx >= 0 ? cols[fcIdx] : "") || (cqIdx >= 0 ? cols[cqIdx] : "");
    const vol = Number.parseFloat(volStr);
    if (!id || !Number.isFinite(vol) || vol <= 0) continue;

    let drawingNumber = id;
    if (/^P\d+$/.test(id)) {
      drawingNumber = `3D-${id.slice(1)}`;
    } else if (/^F\d+$/.test(id)) {
      drawingNumber = `F360-${id.slice(1)}`;
    }
    map.set(drawingNumber, vol);
  }
  return map;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const csvIdx = args.indexOf("--csv");
  const csvPath =
    csvIdx >= 0 && args[csvIdx + 1] ? resolve(args[csvIdx + 1]) : null;

  const manifestPath = join(process.cwd(), "data", "drawings-manifest.json");
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as ManifestEntry[];

  const csvOverrides = csvPath ? loadCsvVolumes(csvPath) : null;
  if (csvPath && csvOverrides) {
    console.log(`Loaded ${csvOverrides.size} volumes from ${csvPath}`);
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing in .env.local or environment.");
  }

  const db = drizzle({ client: neon(process.env.DATABASE_URL) });

  let updated = 0;
  let skippedNoVolume = 0;
  let missingInDb = 0;

  for (const entry of manifest) {
    const volumeMm3 = csvOverrides
      ? (csvOverrides.get(entry.drawingNumber) ?? null)
      : (entry.volumeMm3 ?? null);

    if (volumeMm3 === null || !Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      skippedNoVolume += 1;
      console.log(
        `[SKIP] ${entry.drawingNumber.padEnd(7)} ${entry.slug} — no volume (remains uncalibrated)`,
      );
      continue;
    }

    const [row] = await db
      .select({
        id: challengesTable.id,
        densityGCm3: challengesTable.densityGCm3,
        targetMassG: challengesTable.targetMassG,
        calibrated: challengesTable.calibrated,
      })
      .from(challengesTable)
      .where(eq(challengesTable.slug, entry.slug))
      .limit(1);

    if (!row) {
      missingInDb += 1;
      console.log(
        `[MISS] ${entry.drawingNumber.padEnd(7)} ${entry.slug} — not found in modelling_challenges (run import:drawings first)`,
      );
      continue;
    }

    const density = Number(row.densityGCm3) || entry.densityGCm3;
    const targetMassG = ((volumeMm3 / 1000) * density).toFixed(3);

    if (dryRun) {
      console.log(
        `[DRY ] ${entry.drawingNumber.padEnd(7)} ${entry.slug.padEnd(36)} vol=${volumeMm3.toFixed(3)} mm3 × ${density} g/cm3 -> ${targetMassG} g (was ${row.targetMassG} g, calibrated=${row.calibrated})`,
      );
    } else {
      await db
        .update(challengesTable)
        .set({
          targetMassG,
          calibrated: true,
        })
        .where(eq(challengesTable.id, row.id));
      console.log(
        `[OK  ] ${entry.drawingNumber.padEnd(7)} ${entry.slug.padEnd(36)} -> ${targetMassG} g (calibrated=true)`,
      );
    }
    updated += 1;
  }

  console.log(
    `\nSummary (${dryRun ? "DRY RUN" : "APPLIED"}): ${updated} calibrated, ${skippedNoVolume} skipped (no volume), ${missingInDb} missing in DB.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
"""


def update_manifest() -> None:
    manifest_path = ROOT / "data/drawings-manifest.json"
    if not manifest_path.exists():
        print(f"Error: {manifest_path} not found.", file=sys.stderr)
        sys.exit(1)

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    calibrated_count = 0
    uncalibrated_count = 0

    for entry in manifest:
        dn = entry.get("drawingNumber", "")
        if dn not in VOLUMES_MM3:
            print(f"Warning: {dn} not found in VOLUMES_MM3 map; leaving untouched.")
            continue
        vol = VOLUMES_MM3[dn]
        if vol is None:
            entry["volumeMm3"] = None
            entry["targetMassG"] = None
            entry["calibrated"] = False
            uncalibrated_count += 1
        else:
            density = float(entry.get("densityGCm3", 2.7))
            mass_g = round((vol / 1000.0) * density, 3)
            entry["volumeMm3"] = round(vol, 6)
            entry["targetMassG"] = mass_g
            entry["calibrated"] = True
            calibrated_count += 1

    manifest_path.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        f"Updated data/drawings-manifest.json ({calibrated_count} calibrated, {uncalibrated_count} uncalibrated)."
    )


def update_import_script() -> None:
    target = ROOT / "scripts/import-drawings.ts"
    if not target.exists():
        print("Note: scripts/import-drawings.ts not found; skipping.")
        return

    src = target.read_text(encoding="utf-8")
    changed = False

    old_type = """  material: string;
  densityGCm3: number;
  tolerancePct: number;
};"""
    new_type = """  material: string;
  densityGCm3: number;
  tolerancePct: number;
  volumeMm3?: number | null;
  targetMassG?: number | null;
  calibrated?: boolean;
};"""
    if old_type in src:
        src = src.replace(old_type, new_type, 1)
        changed = True

    old_insert = """        // Placeholder 0.000 until calibrated from a reference STL (Journey uses flexible validation).
        targetMassG: "0.000",
        calibrated: false,"""
    new_insert = """        targetMassG:
          typeof entry.targetMassG === "number" && entry.targetMassG > 0
            ? entry.targetMassG.toFixed(3)
            : "0.000",
        calibrated: Boolean(
          entry.calibrated &&
            typeof entry.targetMassG === "number" &&
            entry.targetMassG > 0,
        ),"""
    if old_insert in src:
        src = src.replace(old_insert, new_insert, 1)
        changed = True

    if changed:
        target.write_text(src, encoding="utf-8")
        print("Updated scripts/import-drawings.ts to seed targetMassG/calibrated from manifest.")
    else:
        print("Already up to date: scripts/import-drawings.ts")


def write_calibrate_script() -> None:
    dest = ROOT / "scripts/calibrate-drawings-from-csv.ts"
    dest.parent.mkdir(parents=True, exist_ok=True)
    existed = dest.exists()
    dest.write_text(CALIBRATE_SCRIPT_TS, encoding="utf-8")
    print(f"{'Updated' if existed else 'Created'} scripts/calibrate-drawings-from-csv.ts")


def update_package_json() -> None:
    pkg_path = ROOT / "package.json"
    if not pkg_path.exists():
        print("Note: package.json not found; skipping script registration.")
        return
    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
    scripts = pkg.setdefault("scripts", {})
    cmd = "tsx scripts/calibrate-drawings-from-csv.ts"
    if scripts.get("calibrate:drawings") == cmd:
        print("Already up to date: package.json (calibrate:drawings)")
        return
    scripts["calibrate:drawings"] = cmd
    pkg_path.write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
    print("Updated package.json (added `calibrate:drawings` script)")


def main() -> None:
    if not (ROOT / "data/drawings-manifest.json").exists():
        print(
            "Error: run this script from the root of your `axion_labs` repository.",
            file=sys.stderr,
        )
        sys.exit(1)

    update_manifest()
    update_import_script()
    write_calibrate_script()
    update_package_json()

    print("\nDone! Next steps:")
    print("  1. Preview DB updates:  npm run calibrate:drawings -- --dry-run")
    print("  2. Apply to Neon DB:    npm run calibrate:drawings")
    print("  3. Verify build:        npm run lint && npm run build")


if __name__ == "__main__":
    main()
