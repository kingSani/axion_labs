export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES = 6;

export const MODEL_TYPES: Record<string, string> = {
  stl: "model/stl",
  glb: "model/gltf-binary",
};
export const MAX_MODEL_BYTES = 30 * 1024 * 1024;

/** Pending + published entries a member may hold per theme. */
export const MAX_SUBMISSIONS_PER_THEME = 10;

export const SUBMISSION_STATUSES = ["pending", "published", "rejected"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];
