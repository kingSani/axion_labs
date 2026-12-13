import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { gallerySubmissionsTable, galleryThemesTable } from "@/db/schema";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { monthLabel, publicUrl } from "@/lib/gallery/keys";
import { listThemesWithPreview } from "@/lib/gallery/queries";

export type CommunitySummary = {
  leaders: { rank: number; displayName: string; points: number; userId: string | null }[];
  featured: {
    id: string;
    title: string;
    creatorName: string;
    userId: string | null;
    coverUrl: string;
    href: string;
  } | null;
  theme: {
    title: string;
    monthLabel: string;
    count: number;
    submissionsOpen: boolean;
    href: string;
  } | null;
};

export async function getCommunitySummary(): Promise<CommunitySummary> {
  const [themes, standings, featuredRows] = await Promise.all([
    listThemesWithPreview(),
    getGlobalLeaderboard("all"),
    db
      .select({
        id: gallerySubmissionsTable.id,
        title: gallerySubmissionsTable.title,
        creatorName: gallerySubmissionsTable.creatorName,
        userId: gallerySubmissionsTable.userId,
        imageKeys: gallerySubmissionsTable.imageKeys,
        themeSlug: galleryThemesTable.slug,
      })
      .from(gallerySubmissionsTable)
      .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
      .where(eq(gallerySubmissionsTable.status, "published"))
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt))
      .limit(1),
  ]);

  const activeTheme = themes.find((theme) => theme.submissionsOpen) ?? null;
  const featured = featuredRows[0] ?? null;

  return {
    leaders: standings.slice(0, 3).map((entry) => ({
      rank: entry.rank,
      displayName: entry.displayName,
      points: entry.points,
      userId: entry.participantKey.startsWith("u:")
        ? entry.participantKey.slice(2)
        : null,
    })),
    featured: featured
      ? {
          id: featured.id,
          title: featured.title,
          creatorName: featured.creatorName,
          userId: featured.userId,
          coverUrl: publicUrl(featured.imageKeys[0]),
          href: `/gallery/${featured.themeSlug}/${featured.id}`,
        }
      : null,
    theme: activeTheme
      ? {
          title: activeTheme.title,
          monthLabel: monthLabel(activeTheme.monthKey),
          count: activeTheme.count,
          submissionsOpen: activeTheme.submissionsOpen,
          href: `/gallery/${activeTheme.slug}`,
        }
      : null,
  };
}
