import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local" });
config();

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in .env.local or environment.");
  }

  const sqlPath = join(
    process.cwd(),
    "db",
    "migrations",
    "20261227120000_journey_and_weekly_challenges",
    "migration.sql",
  );
  const raw = readFileSync(sqlPath, "utf8");

  // Strip single-line SQL comments and split into individual statements
  // so they can run over Neon's HTTPS endpoint (port 443, avoiding blocked TCP 5432).
  const statements = raw
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  const sql = neon(connectionString);
  for (const stmt of statements) {
    await sql.query(stmt);
  }

  console.log(
    `Applied journey_and_weekly_challenges migration successfully (${statements.length} statements via Neon HTTPS).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
