import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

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
    "20261221120000_gallery_comment_replies",
    "migration.sql",
  );
  const sql = readFileSync(sqlPath, "utf8");

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(sql);
    console.log("Applied gallery_comments parent_id migration successfully.");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
