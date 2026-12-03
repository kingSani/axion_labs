// Pure helpers (no server-only import) so they can be unit tested.
import { IMAGE_TYPES, MODEL_TYPES } from "./constants";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID_RE.test(value);

export const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** "2026-11" -> "November 2026" */
export function monthLabel(monthKey: string): string {
  if (!MONTH_KEY_RE.test(monthKey)) return monthKey;
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export const galleryKey = (userId: string, id: string, ext: string) =>
  `gallery/${userId}/${id}.${ext}`;

const extOf = (key: string) => key.split(".").pop()?.toLowerCase() ?? "";

/** A key is acceptable only if it sits under the caller's own folder. */
export function ownsKey(userId: string, key: string): boolean {
  return (
    key.startsWith(`gallery/${userId}/`) &&
    !key.includes("..") &&
    !key.slice(`gallery/${userId}/`.length).includes("/")
  );
}

export const isImageKey = (key: string) =>
  Object.values(IMAGE_TYPES).includes(extOf(key));
export const isModelKey = (key: string) => extOf(key) in MODEL_TYPES;
export const modelFormatOf = (key: string): "stl" | "glb" | null => {
  const ext = extOf(key);
  return ext === "stl" || ext === "glb" ? ext : null;
};

export function publicUrl(key: string): string {
  const base = process.env.R2_PUBLIC_URL;
  if (!base) throw new Error("R2_PUBLIC_URL is missing. Add it to .env.local.");
  return `${base.replace(/\/$/, "")}/${key}`;
}
