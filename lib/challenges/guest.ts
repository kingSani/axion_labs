import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "axion_guest";
const MAX_AGE = 60 * 60 * 24 * 365;

function secret(): string {
  const value = process.env.GUEST_COOKIE_SECRET ?? process.env.NEON_AUTH_COOKIE_SECRET;
  if (!value) throw new Error("Set GUEST_COOKIE_SECRET (or NEON_AUTH_COOKIE_SECRET).");
  return value;
}

const sign = (id: string) => createHmac("sha256", secret()).update(id).digest("base64url");

function verify(raw: string | undefined): string | null {
  if (!raw) return null;
  const [id, mac] = raw.split(".");
  if (!id || !mac) return null;
  const expected = Buffer.from(sign(id));
  const actual = Buffer.from(mac);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return id;
}

/** The verified guest id from the signed httpOnly cookie, or null. */
export async function getGuestToken(): Promise<string | null> {
  return verify((await cookies()).get(COOKIE_NAME)?.value);
}

/** Returns the existing guest id, or mints one and sets the cookie. Route handlers only. */
export async function ensureGuestToken(): Promise<string> {
  const existing = await getGuestToken();
  if (existing) return existing;
  const id = randomBytes(16).toString("hex");
  (await cookies()).set(COOKIE_NAME, `${id}.${sign(id)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
  return id;
}

export async function clearGuestToken(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
