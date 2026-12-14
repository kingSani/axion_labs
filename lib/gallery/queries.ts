import "server-only";
import { and, asc, count, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  galleryCommentsTable,
  galleryLikesTable,
  galleryThemesTable,
  gallerySubmissionsTable,
} from "@/db/schema";
import { modelFormatOf, publicUrl } from "./keys";

type SubmissionRow = typeof gallerySubmissionsTable.$inferSelect;

export type SubmissionCardData = {
  id: string;
  title: string;
  creatorName: string;
  creatorId: string | null;
  coverUrl: string;
  hasModel: boolean;
  featured: boolean;
};

export const toCard = (row: SubmissionRow): SubmissionCardData => ({
  id: row.id,
  title: row.title,
  creatorName: row.creatorName,
  creatorId: row.userId,
  coverUrl: publicUrl(row.imageKeys[0]),
  hasModel: !!row.modelKey,
  featured: row.featured,
});

const published = eq(gallerySubmissionsTable.status, "published");

/** Newest month first. Includes per-theme counts and up to four cover images. */
export async function listThemesWithPreview() {
  const [themes, subs] = await Promise.all([
    db.select().from(galleryThemesTable).orderBy(desc(galleryThemesTable.monthKey)),
    db
      .select({
        themeId: gallerySubmissionsTable.themeId,
        imageKeys: gallerySubmissionsTable.imageKeys,
      })
      .from(gallerySubmissionsTable)
      .where(published)
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt)),
  ]);

  return themes.map((theme) => {
    const mine = subs.filter((s) => s.themeId === theme.id);
    return {
      ...theme,
      count: mine.length,
      thumbnailUrl: theme.thumbnailKey ? publicUrl(theme.thumbnailKey) : null,
      covers: mine.slice(0, 4).map((s) => publicUrl(s.imageKeys[0])),
    };
  });
}

export async function getThemeBySlug(slug: string) {
  const [theme] = await db
    .select()
    .from(galleryThemesTable)
    .where(eq(galleryThemesTable.slug, slug))
    .limit(1);
  return theme ?? null;
}

/** Previous (older) and next (newer) month relative to the given theme. */
export async function getAdjacentThemes(monthKey: string) {
  const all = await db
    .select({
      slug: galleryThemesTable.slug,
      title: galleryThemesTable.title,
      monthKey: galleryThemesTable.monthKey,
    })
    .from(galleryThemesTable)
    .orderBy(asc(galleryThemesTable.monthKey));
  const i = all.findIndex((t) => t.monthKey === monthKey);
  return { older: i > 0 ? all[i - 1] : null, newer: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}

export async function listThemeSubmissions(themeId: string) {
  const rows = await db
    .select()
    .from(gallerySubmissionsTable)
    .where(and(eq(gallerySubmissionsTable.themeId, themeId), published))
    .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt));
  return rows.map(toCard);
}

export async function getPublishedSubmission(id: string) {
  const [row] = await db
    .select({ submission: gallerySubmissionsTable, theme: galleryThemesTable })
    .from(gallerySubmissionsTable)
    .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
    .where(and(eq(gallerySubmissionsTable.id, id), published))
    .limit(1);
  if (!row) return null;
  const { submission: s, theme } = row;
  return {
    theme,
    submission: {
      id: s.id,
      userId: s.userId,
      title: s.title,
      description: s.description,
      tools: s.tools,
      tags: s.tags,
      creatorName: s.creatorName,
      featured: s.featured,
      publishedAt: s.publishedAt,
      imageUrls: s.imageKeys.map(publicUrl),
      modelUrl: s.modelKey ? publicUrl(s.modelKey) : null,
      modelFormat: s.modelKey ? modelFormatOf(s.modelKey) : null,
    },
  };
}

/** Other published work by the same member, across all months. */
export async function listMoreByCreator(userId: string, excludeId: string) {
  const rows = await db
    .select({ submission: gallerySubmissionsTable, themeSlug: galleryThemesTable.slug })
    .from(gallerySubmissionsTable)
    .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
    .where(and(eq(gallerySubmissionsTable.userId, userId), published, ne(gallerySubmissionsTable.id, excludeId)))
    .orderBy(desc(gallerySubmissionsTable.publishedAt))
    .limit(4);
  return rows.map((r) => ({ ...toCard(r.submission), themeSlug: r.themeSlug }));
}

export async function listOpenThemes() {
  return db
    .select()
    .from(galleryThemesTable)
    .where(eq(galleryThemesTable.submissionsOpen, true))
    .orderBy(desc(galleryThemesTable.monthKey));
}

export async function getSubmissionEngagement(
  submissionId: string,
  viewerUserId: string | null,
) {
  const [[{ likeCount }], viewerLike, comments] = await Promise.all([
    db
      .select({ likeCount: count() })
      .from(galleryLikesTable)
      .where(eq(galleryLikesTable.submissionId, submissionId)),
    viewerUserId
      ? db
          .select({ submissionId: galleryLikesTable.submissionId })
          .from(galleryLikesTable)
          .where(
            and(
              eq(galleryLikesTable.submissionId, submissionId),
              eq(galleryLikesTable.userId, viewerUserId),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(galleryCommentsTable)
      .where(eq(galleryCommentsTable.submissionId, submissionId))
      .orderBy(asc(galleryCommentsTable.createdAt)),
  ]);

  return {
    likeCount,
    likedByViewer: viewerLike.length > 0,
    comments: comments.map((comment) => ({
      id: comment.id,
      userId: comment.userId,
      authorName: comment.authorName,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
    })),
  };
}
