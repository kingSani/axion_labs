import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { challengesTable } from "../db/schema";

config({ path: ".env.local" });

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Add it to .env.local.");
const db = drizzle({ client: neon(process.env.DATABASE_URL) });

const challenges = [
  {
    slug: "calibration-block",
    title: "Calibration Block",
    description:
      "Model a solid rectangular block that weighs 135 g in 6061 aluminium. Any proportions you like, as long as it is a single closed solid.",
    difficulty: "beginner",
    material: "Aluminium 6061",
    densityGCm3: "2.7000",
    targetMassG: "135.000",
    tolerancePct: "2.00",
    randomiseTarget: false,
    randomisePct: 10,
  },
  {
    slug: "mounting-bracket",
    title: "Mounting Bracket",
    description:
      "Design an L-shaped mounting bracket with at least two holes. Your target mass is randomised around 120 g so a pre-made model will not fit.",
    difficulty: "intermediate",
    material: "ABS",
    densityGCm3: "1.0400",
    targetMassG: "120.000",
    tolerancePct: "1.50",
    randomiseTarget: true,
    randomisePct: 10,
  },
  {
    slug: "flanged-hub",
    title: "Flanged Hub",
    description:
      "Model a round flanged hub with a centre bore and four bolt holes in 1018 steel. Target mass is randomised around 450 g and the tolerance is tight.",
    difficulty: "advanced",
    material: "Steel 1018",
    densityGCm3: "7.8700",
    targetMassG: "450.000",
    tolerancePct: "0.50",
    randomiseTarget: true,
    randomisePct: 10,
  },
];

async function main() {
  await db.insert(challengesTable).values(challenges).onConflictDoNothing({ target: challengesTable.slug });
  console.log(`Seeded ${challenges.length} challenges.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
