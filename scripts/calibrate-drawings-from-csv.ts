/**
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
