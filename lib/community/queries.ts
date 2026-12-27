import "server-only";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable, challengesTable, gallerySubmissionsTable, galleryThemesTable } from "@/db/schema";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { monthLabel, publicUrl } from "@/lib/gallery/keys";
import { listThemesWithPreview } from "@/lib/gallery/queries";
import { getLeaderboardRankLevels } from "@/lib/badges/queries";
import type { BuilderLevel } from "@/lib/badges";

export type LandingCommunityData = {
  leaders: {
    rank: number;
    displayName: string;
    points: number;
    challengesCompleted: number;
    gallerySubmissions: number;
    userId: string | null;
    level: BuilderLevel | null;
  }[];
  challenges: {
    id: string;
    slug: string;
    title: string;
    description: string;
    difficulty: string;
    material: string;
    targetMassG: string;
    drawingUrl: string | null;
  }[];
  themes: {
    id: string;
    slug: string;
    title: string;
    description: string;
    monthLabel: string;
    submissionsOpen: boolean;
    count: number;
    likeCount: number;
    thumbnailUrl: string | null;
    covers: string[];
  }[];
  events: {
    id: string;
    type: "theme" | "challenge" | "activity";
    badge: string;
    title: string;
    subtitle: string;
    href: string;
  }[];
};

export async function getLandingCommunityData(): Promise<LandingCommunityData> {
  const [themes, standings, activeChallenges, recentVerified] = await Promise.all([
    listThemesWithPreview(),
    getGlobalLeaderboard("all"),
    db
      .select()
      .from(challengesTable)
      .where(
        and(
          eq(challengesTable.isActive, true),
          eq(challengesTable.calibrated, true),
          ne(challengesTable.mode, "journey"),
        ),
      )
      .orderBy(desc(challengesTable.createdAt))
      .limit(6),
    db
      .select({
        id: attemptsTable.id,
        displayName: attemptsTable.displayName,
        challengeTitle: challengesTable.title,
        challengeSlug: challengesTable.slug,
      })
      .from(attemptsTable)
      .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(and(eq(attemptsTable.status, "verified"), eq(attemptsTable.massValid, true)))
      .orderBy(desc(attemptsTable.submittedAt))
      .limit(3),
  ]);
  const levels = await getLeaderboardRankLevels(standings.slice(0, 8));
  const formattedThemes = themes.slice(0, 6).map((t) => ({
    id: t.id,
    slug: t.slug,
    title: t.title,
    description: t.description,
    monthLabel: monthLabel(t.monthKey),
    submissionsOpen: t.submissionsOpen,
    count: t.count,
    likeCount: t.likeCount,
    thumbnailUrl: t.thumbnailUrl ?? t.covers[0] ?? null,
    covers: t.covers,
  }));
  const formattedChallenges = activeChallenges.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    description: c.description,
    difficulty: c.difficulty,
    material: c.material,
    targetMassG: c.targetMassG,
    drawingUrl: c.drawingSvgKey ? publicUrl(c.drawingSvgKey) : null,
  }));
  const events: LandingCommunityData["events"] = [
    ...formattedThemes
      .filter((t) => t.submissionsOpen)
      .slice(0, 2)
      .map((t) => ({
        id: `theme-${t.id}`,
        type: "theme" as const,
        badge: "Submissions Open",
        title: `${t.monthLabel}: ${t.title}`,
        subtitle: `${t.count} published ${t.count === 1 ? "entry" : "entries"} · Share your render or 3D model`,
        href: `/gallery/${t.slug}`,
      })),
    ...formattedChallenges.slice(0, 2).map((c) => ({
      id: `challenge-${c.id}`,
      type: "challenge" as const,
      badge: "Live CAD Sprint",
      title: c.title,
      subtitle: `${c.difficulty} · ${c.material} · Target ${Number(c.targetMassG).toFixed(0)} g`,
      href: `/challenges/${c.slug}`,
    })),
    ...recentVerified.map((run) => ({
      id: `run-${run.id}`,
      type: "activity" as const,
      badge: "Verified Run",
      title: `${run.displayName} completed ${run.challengeTitle}`,
      subtitle: "Verified mass & screen recording",
      href: `/challenges/${run.challengeSlug}`,
    })),
  ];
  return {
    leaders: standings.slice(0, 8).map((entry) => ({
      rank: entry.rank,
      displayName: entry.displayName,
      points: entry.points,
      challengesCompleted: entry.challengesCompleted,
      gallerySubmissions: entry.gallerySubmissions,
      userId: entry.participantKey.startsWith("u:") ? entry.participantKey.slice(2) : null,
      level: levels.get(entry.participantKey) ?? null,
    })),
    challenges: formattedChallenges,
    themes: formattedThemes,
    events,
  };
}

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
