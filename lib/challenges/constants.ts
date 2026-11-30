/** Time allowed after Submit for the last recording chunk to arrive. */
export const CHUNK_GRACE_MS = 60_000;
/** Time allowed after Submit to upload the STL committed by hash at Submit. */
export const MODEL_UPLOAD_GRACE_MS = 120_000;
/** A pending attempt (screen not yet shared) expires after this long. */
export const PENDING_TTL_MS = 10 * 60_000;
export const MAX_ACTIVE_MS = 3 * 60 * 60_000;

export const USER_ATTEMPTS_PER_HOUR = 10;
export const GUEST_ATTEMPTS_PER_HOUR = 3;

export const FLAG_TYPES = [
  "share_ended",
  "surface_changed",
  "tab_hidden",
  "recorder_error",
] as const;
export type FlagType = (typeof FLAG_TYPES)[number];

/** Flags that keep a run off the leaderboard until a reviewer approves it. */
export const INVALIDATING_FLAGS: string[] = ["share_ended", "surface_changed"];
