/**
 * Bulk-imports all 39 SVG drawings from the two ZIP archives (or a folder of SVGs)
 * straight into Cloudflare R2 and upserts them into Neon Postgres using
 * data/drawings-manifest.json — zero manual uploading.
 *
 * Usage:
 *   npx tsx scripts/import-drawings.ts --dir ./path/to/zips-or-svgs
 *   npx tsx scripts/import-drawings.ts --dir ./path/to/zips --dry-run
 *
 * Safe to re-run: preserves any existing calibrated targetMassG / material values.
 */
import { config } from "dotenv";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { inflateRawSync } from "node:zlib";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import { challengesTable, type ChallengeMode } from "../db/schema";

config({ path: ".env.local" });
config();

type ManifestEntry = {
  fileName: string;
  zipFile: string;
  sourcePack: string;
  drawingNumber: string;
  slug: string;
  title: string;
  description: string;
  skillFocus: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  mode: ChallengeMode;
  journeyLevel: number | null;
  material: string;
  densityGCm3: number;
  tolerancePct: number;
  volumeMm3?: number | null;
  targetMassG?: number | null;
  calibrated?: boolean;
};

/** Zero-dependency ZIP reader for standard STORE (0) and DEFLATE (8) entries. */
function readZipEntries(zipPath: string): Map<string, Buffer> {
  const buf = readFileSync(zipPath);
  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error(`Invalid ZIP archive (no EOCD): ${zipPath}`);
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries = new Map<string, Buffer>();

  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(cdOffset) !== 0x02014b50) {
      throw new Error(`Corrupt central directory in ${zipPath}`);
    }
    const method = buf.readUInt16LE(cdOffset + 10);
    const compressedSize = buf.readUInt32LE(cdOffset + 20);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);
    const name = buf
      .subarray(cdOffset + 46, cdOffset + 46 + nameLen)
      .toString("utf8");

    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith("/") || name.startsWith("__MACOSX")) continue;

    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compressedSize);

    let content: Buffer;
    if (method === 0) {
      content = Buffer.from(raw);
    } else if (method === 8) {
      content = inflateRawSync(raw);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
    }

    const baseName = name.split("/").pop() ?? name;
    entries.set(baseName, content);
  }

  return entries;
}

function loadSvgBuffer(
  entry: ManifestEntry,
  sourceDir: string,
  zipCache: Map<string, Map<string, Buffer>>,
): Buffer {
  const directPath = join(sourceDir, entry.fileName);
  if (existsSync(directPath)) {
    return readFileSync(directPath);
  }
  const zipPath = join(sourceDir, entry.zipFile);
  if (!existsSync(zipPath)) {
    throw new Error(
      `Could not find ${entry.fileName} or ${entry.zipFile} inside ${sourceDir}`,
    );
  }
  let archive = zipCache.get(zipPath);
  if (!archive) {
    archive = readZipEntries(zipPath);
    zipCache.set(zipPath, archive);
  }
  const svg = archive.get(entry.fileName);
  if (!svg) {
    throw new Error(`Entry ${entry.fileName} not found inside ${zipPath}`);
  }
  return svg;
}

function createR2Client() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } =
    process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    throw new Error(
      "Missing R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, or R2_BUCKET.",
    );
  }
  return {
    bucket: R2_BUCKET,
    client: new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    }),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const dirFlagIdx = args.indexOf("--dir");
  const sourceDir = resolve(
    dirFlagIdx >= 0 && args[dirFlagIdx + 1] ? args[dirFlagIdx + 1] : ".",
  );

  const manifestPath = join(process.cwd(), "data", "drawings-manifest.json");
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as ManifestEntry[];

  const zipCache = new Map<string, Map<string, Buffer>>();
  const prepared = manifest.map((entry) => ({
    entry,
    svg: loadSvgBuffer(entry, sourceDir, zipCache),
    r2Key: `challenge-drawings/${entry.slug}.svg`,
  }));

  console.log(
    `Verified ${prepared.length} SVG drawings from ${sourceDir} (${prepared.filter((p) => p.entry.mode === "journey").length} journey, ${prepared.filter((p) => p.entry.mode === "weekly_standard").length} weekly_standard, ${prepared.filter((p) => p.entry.mode === "weekly_difficult").length} weekly_difficult).`,
  );

  if (dryRun) {
    console.log("--dry-run specified: skipping R2 upload and DB upsert.");
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing in .env.local or environment.");
  }

  const db = drizzle({ client: neon(process.env.DATABASE_URL) });
  const { client: r2, bucket } = createR2Client();

  // Upload SVGs to R2 in batches of 6
  const BATCH_SIZE = 6;
  for (let i = 0; i < prepared.length; i += BATCH_SIZE) {
    const batch = prepared.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(({ svg, r2Key }) =>
        r2.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: r2Key,
            Body: svg,
            ContentType: "image/svg+xml",
            CacheControl: "public, max-age=31536000, immutable",
          }),
        ),
      ),
    );
    console.log(
      `Uploaded ${Math.min(i + BATCH_SIZE, prepared.length)}/${prepared.length} SVGs to R2...`,
    );
  }

  // Upsert into modelling_challenges without overwriting calibrated masses
  let inserted = 0;
  let updated = 0;
  for (const { entry, r2Key } of prepared) {
    const [existing] = await db
      .select({ id: challengesTable.id, calibrated: challengesTable.calibrated })
      .from(challengesTable)
      .where(eq(challengesTable.slug, entry.slug))
      .limit(1);

    if (existing) {
      await db
        .update(challengesTable)
        .set({
          title: entry.title,
          description: entry.description,
          drawingSvgKey: r2Key,
          difficulty: entry.difficulty,
          mode: entry.mode,
          journeyLevel: entry.journeyLevel,
          skillFocus: entry.skillFocus,
          drawingNumber: entry.drawingNumber,
          sourcePack: entry.sourcePack,
          // Keep journey levels active; weekly pool drawings stay inactive until picked by cron.
          ...(entry.mode === "journey" ? { isActive: true } : {}),
        })
        .where(eq(challengesTable.id, existing.id));
      updated += 1;
    } else {
      await db.insert(challengesTable).values({
        slug: entry.slug,
        title: entry.title,
        description: entry.description,
        drawingSvgKey: r2Key,
        difficulty: entry.difficulty,
        mode: entry.mode,
        journeyLevel: entry.journeyLevel,
        skillFocus: entry.skillFocus,
        drawingNumber: entry.drawingNumber,
        sourcePack: entry.sourcePack,
        material: entry.material,
        densityGCm3: entry.densityGCm3.toFixed(4),
        targetMassG:
          typeof entry.targetMassG === "number" && entry.targetMassG > 0
            ? entry.targetMassG.toFixed(3)
            : "0.000",
        calibrated: Boolean(
          entry.calibrated &&
            typeof entry.targetMassG === "number" &&
            entry.targetMassG > 0,
        ),
        tolerancePct: entry.tolerancePct.toFixed(2),
        randomiseTarget: false,
        randomisePct: 0,
        // Journey levels are immediately playable; weekly pool drawings activate via weekly cron.
        isActive: entry.mode === "journey",
      });
      inserted += 1;
    }
  }

  console.log(
    `Import complete: ${inserted} inserted, ${updated} updated. Journey levels (1-17) are live; calibrate weekly pool drawings in /admin with reference STLs to enable auto-scheduling.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
