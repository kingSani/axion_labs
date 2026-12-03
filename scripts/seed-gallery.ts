import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { galleryThemesTable } from "../db/schema";

config({ path: ".env.local" });

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Add it to .env.local.");
const db = drizzle({ client: neon(process.env.DATABASE_URL) });

// PLACEHOLDER themes: replace titles/descriptions with the real monthly themes before running.
const themes = [
  {
    slug: "2026-11-november",
    monthKey: "2026-11",
    title: "November theme",
    description: "Replace with the November brief.",
    submissionsOpen: false,
  },
  {
    slug: "2026-12-december",
    monthKey: "2026-12",
    title: "December theme",
    description: "Replace with the December brief.",
    submissionsOpen: true,
  },
];

async function main() {
  for (const theme of themes) {
    await db.insert(galleryThemesTable).values(theme).onConflictDoNothing({ target: galleryThemesTable.slug });
  }
  console.log(`Seeded ${themes.length} gallery themes.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
