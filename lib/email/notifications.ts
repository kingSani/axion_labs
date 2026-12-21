import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  challengesTable,
  galleryThemesTable,
  userInNeonAuth,
} from "@/db/schema";
import { sendEmail } from "./ses";
import {
  adminNewSubmissionEmail,
  challengeApprovedEmail,
  challengeAutoRejectedEmail,
  challengeRejectedEmail,
  challengeSubmittedEmail,
  galleryApprovedEmail,
  galleryRejectedEmail,
  gallerySubmittedEmail,
} from "./templates";

async function getUserContact(
  userId: string | null | undefined,
): Promise<{ email: string; name: string } | null> {
  if (!userId) return null;
  const [user] = await db
    .select({ email: userInNeonAuth.email, name: userInNeonAuth.name })
    .from(userInNeonAuth)
    .where(eq(userInNeonAuth.id, userId))
    .limit(1);
  if (!user?.email) return null;
  return { email: user.email, name: user.name?.trim() || "Member" };
}

function getAdminNotifyEmails(): string[] {
  const raw = process.env.SES_ADMIN_NOTIFY_EMAILS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}

export async function notifyGallerySubmitted(params: {
  userId: string;
  creatorName: string;
  submissionTitle: string;
  themeTitle: string;
  themeSlug: string;
}): Promise<void> {
  const [contact, adminEmails] = await Promise.all([
    getUserContact(params.userId),
    Promise.resolve(getAdminNotifyEmails()),
  ]);

  const tasks: Promise<unknown>[] = [];

  if (contact) {
    const email = gallerySubmittedEmail({
      recipientName: params.creatorName || contact.name,
      submissionTitle: params.submissionTitle,
      themeTitle: params.themeTitle,
      themeSlug: params.themeSlug,
    });
    tasks.push(sendEmail({ to: contact.email, ...email }));
  }

  if (adminEmails.length > 0) {
    const adminEmail = adminNewSubmissionEmail({
      kind: "gallery",
      title: params.submissionTitle,
      authorName: params.creatorName,
      detail: `Theme: ${params.themeTitle}`,
    });
    tasks.push(sendEmail({ to: adminEmails, ...adminEmail }));
  }

  await Promise.allSettled(tasks);
}

export async function notifyGalleryModerated(params: {
  userId: string | null;
  creatorName: string;
  submissionTitle: string;
  themeId: string;
  status: "published" | "rejected";
}): Promise<void> {
  const [contact, themeRows] = await Promise.all([
    getUserContact(params.userId),
    db
      .select({
        title: galleryThemesTable.title,
        slug: galleryThemesTable.slug,
      })
      .from(galleryThemesTable)
      .where(eq(galleryThemesTable.id, params.themeId))
      .limit(1),
  ]);

  if (!contact) return;

  const theme = themeRows[0] ?? { title: "Community Gallery", slug: "" };
  const template =
    params.status === "published"
      ? galleryApprovedEmail({
          recipientName: params.creatorName || contact.name,
          submissionTitle: params.submissionTitle,
          themeTitle: theme.title,
          themeSlug: theme.slug,
        })
      : galleryRejectedEmail({
          recipientName: params.creatorName || contact.name,
          submissionTitle: params.submissionTitle,
          themeTitle: theme.title,
          themeSlug: theme.slug,
        });

  await sendEmail({ to: contact.email, ...template });
}

export async function notifyChallengeSubmitted(params: {
  userId: string | null;
  displayName: string;
  challengeId: string;
  challengeTitle?: string;
  challengeSlug?: string;
  status: "verified" | "rejected";
  elapsedMs?: number | null;
  submittedMassG?: string | null;
  targetMassG?: string | null;
  errorPct?: string | null;
  rejectReason?: string;
}): Promise<void> {
  const [contact, challengeRow] = await Promise.all([
    getUserContact(params.userId),
    params.challengeTitle && params.challengeSlug
      ? Promise.resolve({
          title: params.challengeTitle,
          slug: params.challengeSlug,
        })
      : db
          .select({
            title: challengesTable.title,
            slug: challengesTable.slug,
          })
          .from(challengesTable)
          .where(eq(challengesTable.id, params.challengeId))
          .limit(1)
          .then((rows) => rows[0] ?? null),
  ]);

  if (!challengeRow) return;

  const tasks: Promise<unknown>[] = [];

  if (contact) {
    const template =
      params.status === "verified"
        ? challengeSubmittedEmail({
            recipientName: params.displayName || contact.name,
            challengeTitle: challengeRow.title,
            challengeSlug: challengeRow.slug,
            elapsedMs: params.elapsedMs,
            submittedMassG: params.submittedMassG,
            targetMassG: params.targetMassG,
            errorPct: params.errorPct,
          })
        : challengeAutoRejectedEmail({
            recipientName: params.displayName || contact.name,
            challengeTitle: challengeRow.title,
            challengeSlug: challengeRow.slug,
            reason:
              params.rejectReason ??
              "The submitted STL mass was outside the allowed tolerance.",
          });

    tasks.push(sendEmail({ to: contact.email, ...template }));
  }

  const adminEmails = getAdminNotifyEmails();
  if (params.status === "verified" && adminEmails.length > 0) {
    const adminEmail = adminNewSubmissionEmail({
      kind: "challenge",
      title: challengeRow.title,
      authorName: params.displayName,
      detail: `Verified STL submitted${params.submittedMassG ? ` (${params.submittedMassG} g)` : ""} — ready for video review.`,
    });
    tasks.push(sendEmail({ to: adminEmails, ...adminEmail }));
  }

  await Promise.allSettled(tasks);
}

export async function notifyChallengeReviewed(params: {
  userId: string | null;
  displayName: string;
  challengeId: string;
  elapsedMs?: number | null;
  reviewStatus: "approved" | "rejected";
}): Promise<void> {
  const [contact, challengeRows] = await Promise.all([
    getUserContact(params.userId),
    db
      .select({
        title: challengesTable.title,
        slug: challengesTable.slug,
      })
      .from(challengesTable)
      .where(eq(challengesTable.id, params.challengeId))
      .limit(1),
  ]);

  if (!contact || !challengeRows[0]) return;

  const challenge = challengeRows[0];
  const template =
    params.reviewStatus === "approved"
      ? challengeApprovedEmail({
          recipientName: params.displayName || contact.name,
          challengeTitle: challenge.title,
          challengeSlug: challenge.slug,
          elapsedMs: params.elapsedMs,
        })
      : challengeRejectedEmail({
          recipientName: params.displayName || contact.name,
          challengeTitle: challenge.title,
          challengeSlug: challenge.slug,
        });

  await sendEmail({ to: contact.email, ...template });
}
