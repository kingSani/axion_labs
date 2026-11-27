import { config } from "dotenv";

config({ path: ".env.local" });

type CloudinaryAsset = {
  public_id: string;
  secure_url: string;
  format: string;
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

const DEFAULT_VOLUME_CM3 = Number(process.env.SEED_DEFAULT_VOLUME_CM3 || 135);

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

  if (!Number.isFinite(DEFAULT_VOLUME_CM3) || DEFAULT_VOLUME_CM3 <= 0) {
    throw new Error("SEED_DEFAULT_VOLUME_CM3 must be a positive number.");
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

  const expression = `asset_folder="${folder}" AND format=glb`;

  const assets: CloudinaryAsset[] = [];
  let nextCursor: string | undefined;

  do {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        expression,
        sort_by: [{ public_id: "asc" }],
        max_results: 500,
        ...(nextCursor ? { next_cursor: nextCursor } : {}),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Cloudinary API error (${response.status}): ${error}`);
    }

    const data = (await response.json()) as CloudinarySearchResponse;

    assets.push(
      ...data.resources.filter(
        (asset) => asset.format.toLowerCase() === "glb" && asset.secure_url,
      ),
    );

    nextCursor = data.next_cursor;

    console.log(`Retrieved ${assets.length} GLB models...`);
  } while (nextCursor);

  return assets;
}

async function seed() {
  validateEnvironment();

  // Import after dotenv has loaded .env.local.
  const [{ db }, { productsTable }] = await Promise.all([
    import("../db"),
    import("../db/schema"),
  ]);

  console.log(`Fetching models from Cloudinary folder: ${MODEL_FOLDER}`);

  const assets = await fetchCloudinaryModels();

  if (!assets.length) {
    console.log("No GLB models found in the specified Cloudinary folder.");
    return;
  }

  console.log(`Found ${assets.length} GLB models. Starting database seed...`);

  let inserted = 0;

  for (const asset of assets) {
    const title = getProductTitle(asset);

    // Include the full public_id to avoid collisions between
    // files with the same filename in different subfolders.
    const slug = `axion-${slugify(asset.public_id)}`;

    const product = {
      slug,
      title,
      description: `${title} from the Axion Labs 3D model collection. Explore the interactive model, configure your preferred print options, and request a physical 3D print.`,
      category: "3D models",
      modelUrl: asset.secure_url,
      volumeCm3: DEFAULT_VOLUME_CM3.toFixed(3),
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

    inserted++;

    console.log(`✓ Seeded: ${title}`);
  }

  console.log("\n--------------------------------");
  console.log("Axion Labs store seeding complete");
  console.log(`Models processed: ${inserted}`);
  console.log("--------------------------------");
}

seed().catch((error) => {
  console.error("Store seeding failed:", error);
  process.exitCode = 1;
});
