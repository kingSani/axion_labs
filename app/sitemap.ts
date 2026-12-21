import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable, galleryThemesTable } from "@/db/schema";
import { siteUrl } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  const [challenges, themes] = await Promise.all([
    db
      .select({ slug: challengesTable.slug })
      .from(challengesTable)
      .where(eq(challengesTable.isActive, true)),
    db.select({ slug: galleryThemesTable.slug }).from(galleryThemesTable),
  ]);

  return [
    { url: siteUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/store`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/gallery`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/challenges`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/privacy`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/terms`, changeFrequency: "monthly", priority: 0.4 },
    ...themes.map(({ slug }) => ({
      url: `${siteUrl}/gallery/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...challenges.map(({ slug }) => ({
      url: `${siteUrl}/challenges/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
