import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import { publicUrl } from "@/lib/gallery/keys";

const MIME_BY_EXT: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
};

const EXT_BY_MIME: Record<string, string> = {
  "image/svg+xml": "svg",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const [challenge] = await db
    .select({
      slug: challengesTable.slug,
      drawingSvgKey: challengesTable.drawingSvgKey,
    })
    .from(challengesTable)
    .where(
      and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)),
    )
    .limit(1);

  if (!challenge?.drawingSvgKey) {
    return NextResponse.json({ error: "Drawing not found." }, { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(publicUrl(challenge.drawingSvgKey));
  } catch {
    return NextResponse.json(
      { error: "Could not retrieve the challenge drawing right now." },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    return NextResponse.json(
      { error: "Could not retrieve the challenge drawing." },
      { status: 502 },
    );
  }

  const keyExt = challenge.drawingSvgKey.split(".").pop()?.toLowerCase() ?? "";
  const upstreamType =
    upstream.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ??
    "";
  const ext =
    keyExt in MIME_BY_EXT
      ? keyExt
      : EXT_BY_MIME[upstreamType] ?? "png";
  const contentType =
    upstreamType || MIME_BY_EXT[ext] || "application/octet-stream";

  const safeSlug = challenge.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const filename = `${safeSlug}-drawing.${ext}`;

  const buffer = await upstream.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
