import { config } from "dotenv";

config({ path: ".env.local" });

type CloudinaryAsset = {
  public_id: string;
  secure_url: string;
  format: string;
  resource_type?: string;
  asset_folder?: string;
  original_filename?: string;
  display_name?: string;
};

type CloudinarySearchResponse = {
  resources: CloudinaryAsset[];
  next_cursor?: string;
};

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const API_KEY = process.env.CLOUDINARY_API_KEY;
const API_SECRET = process.env.CLOUDINARY_API_SECRET;
const MODEL_FOLDER = process.env.CLOUDINARY_MODEL_FOLDER;

const SERVICE_FEE_KOBO = 180_000;

function validateEnvironment() {
  const missing = [
    ["CLOUDINARY_CLOUD_NAME", CLOUD_NAME],
    ["CLOUDINARY_API_KEY", API_KEY],
    ["CLOUDINARY_API_SECRET", API_SECRET],
    ["CLOUDINARY_MODEL_FOLDER", MODEL_FOLDER],
    ["DATABASE_URL", process.env.DATABASE_URL],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/\.glb$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getProductTitle(asset: CloudinaryAsset) {
  const filename =
    asset.display_name ||
    asset.original_filename ||
    asset.public_id.split("/").pop() ||
    "3D Model";

  return filename
    .replace(/\.glb$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function fetchCloudinaryModels() {
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/resources/search`;

  const auth = Buffer.from(`${API_KEY}:${API_SECRET}`).toString("base64");

  const folder = MODEL_FOLDER!.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  // Search the folder without assuming the resource type or format.
  const expression = `asset_folder="${folder}"`;

  const assets: CloudinaryAsset[] = [];
  let nextCursor: string | undefined;

  do {
    const params = new URLSearchParams({
      expression,
      max_results: "500",
    });

    if (nextCursor) {
      params.set("next_cursor", nextCursor);
    }

    const response = await fetch(`${endpoint}?${params.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Cloudinary API error: ${await response.text()}`);
    }

    const data = (await response.json()) as CloudinarySearchResponse;

    assets.push(...data.resources);

    nextCursor = data.next_cursor;

    console.log(`Retrieved ${assets.length} assets...`);
  } while (nextCursor);

  console.log("\nCloudinary asset inspection:");

  for (const asset of assets) {
    console.log({
      public_id: asset.public_id,
      resource_type: asset.resource_type,
      format: asset.format,
      asset_folder: asset.asset_folder,
    });
  }

  const models = assets.filter(
    (asset) =>
      asset.format?.toLowerCase() === "glb" ||
      asset.public_id.toLowerCase().endsWith(".glb"),
  );

  console.log(`\nFound ${models.length} GLB models.`);

  return models.filter((asset) => Boolean(asset.secure_url));
}

async function seed() {
  validateEnvironment();

  const [{ db }, { productsTable }, { calculateGlbVolumeCm3 }] =
    await Promise.all([
      import("../db"),
      import("../db/schema"),
      import("../lib/model-volume"),
    ]);

  console.log(`Fetching models from: ${MODEL_FOLDER}`);

  const assets = await fetchCloudinaryModels();

  if (!assets.length) {
    console.log("No GLB models found.");
    return;
  }

  let seeded = 0;
  let skipped = 0;

  for (const asset of assets) {
    const title = getProductTitle(asset);
    const slug = `axion-${slugify(asset.public_id)}`;

    let volumeCm3: number;

    try {
      volumeCm3 = await calculateGlbVolumeCm3(asset.secure_url);
      console.log(`Measured ${title}: ${volumeCm3} cm³`);
    } catch (error) {
      skipped++;

      console.warn(
        `Skipping ${asset.public_id}: ${
          error instanceof Error ? error.message : "Volume calculation failed"
        }`,
      );

      continue;
    }

    const product = {
      slug,
      title,
      description: `${title} from the Axion Labs 3D model collection. Explore the interactive model, configure your preferred print options, and request a physical 3D print.`,
      category: "3D models",
      modelUrl: asset.secure_url,
      volumeCm3: volumeCm3.toFixed(3),
      serviceFeeKobo: SERVICE_FEE_KOBO,
      published: true,
      updatedAt: new Date(),
    };

    await db
      .insert(productsTable)
      .values(product)
      .onConflictDoUpdate({
        target: productsTable.slug,
        set: {
          title: product.title,
          description: product.description,
          category: product.category,
          modelUrl: product.modelUrl,
          volumeCm3: product.volumeCm3,
          serviceFeeKobo: product.serviceFeeKobo,
          published: true,
          updatedAt: new Date(),
        },
      });

    seeded++;

    console.log(`✓ Seeded ${title}: ${volumeCm3} cm³`);
  }

  console.log("\n--------------------------------");
  console.log("Axion Labs store seeding complete");
  console.log(`Models seeded: ${seeded}`);
  console.log(`Models skipped: ${skipped}`);
  console.log("--------------------------------");
}

seed().catch((error) => {
  console.error("Store seeding failed:", error);
  process.exitCode = 1;
});
