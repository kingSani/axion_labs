import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  gallerySubmissionsTable,
  galleryThemesTable,
  ordersTable,
  productsTable,
} from "@/db/schema";
import { getAuth } from "@/lib/auth/server";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { getUserBadgeProfile } from "@/lib/badges/queries";
import { publicUrl } from "@/lib/gallery/keys";
import AccountDashboard from "@/app/components/account/AccountDashboard";
import AccountSkeleton from "../components/account/AccountSkeleton";

async function AccountContent() {
  await connection();
  const { data } = await getAuth().getSession();
  const user = data?.user;
  const userId = data?.session?.userId;

  if (!user || !userId) redirect("/auth/signin?next=/account");

  const [orderRows, attemptRows, submissionRows, globalBoard, badgeProfile] =
    await Promise.all([
      db
        .select({
          id: ordersTable.id,
          productTitle: productsTable.title,
          quantity: ordersTable.quantity,
          material: ordersTable.material,
          color: ordersTable.color,
          scalePercent: ordersTable.scalePercent,
          estimatedWeightGrams: ordersTable.estimatedWeightGrams,
          totalKobo: ordersTable.totalKobo,
          status: ordersTable.status,
          paystackReference: ordersTable.paystackReference,
          paymentChannel: ordersTable.paymentChannel,
          paidAt: ordersTable.paidAt,
          createdAt: ordersTable.createdAt,
        })
        .from(ordersTable)
        .innerJoin(productsTable, eq(ordersTable.productId, productsTable.id))
        .where(eq(ordersTable.userId, userId))
        .orderBy(desc(ordersTable.createdAt)),
      db
        .select({
          id: attemptsTable.id,
          challengeTitle: challengesTable.title,
          challengeSlug: challengesTable.slug,
          status: attemptsTable.status,
          reviewStatus: attemptsTable.reviewStatus,
          elapsedMs: attemptsTable.elapsedMs,
          submittedMassG: attemptsTable.submittedMassG,
          targetMassG: attemptsTable.targetMassG,
          massErrorPct: attemptsTable.massErrorPct,
          createdAt: attemptsTable.createdAt,
        })
        .from(attemptsTable)
        .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
        .where(eq(attemptsTable.userId, userId))
        .orderBy(desc(attemptsTable.createdAt))
        .limit(50),
      db
        .select({
          id: gallerySubmissionsTable.id,
          title: gallerySubmissionsTable.title,
          themeTitle: galleryThemesTable.title,
          themeSlug: galleryThemesTable.slug,
          imageKeys: gallerySubmissionsTable.imageKeys,
          modelKey: gallerySubmissionsTable.modelKey,
          status: gallerySubmissionsTable.status,
          featured: gallerySubmissionsTable.featured,
          createdAt: gallerySubmissionsTable.createdAt,
          publishedAt: gallerySubmissionsTable.publishedAt,
        })
        .from(gallerySubmissionsTable)
        .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
        .where(eq(gallerySubmissionsTable.userId, userId))
        .orderBy(desc(gallerySubmissionsTable.createdAt)),
      getGlobalLeaderboard("all"),
      getUserBadgeProfile(userId),
    ]);

  const standing = globalBoard.find(
    (entry) => entry.participantKey === `u:${userId}`,
  );
  const orders = orderRows.map((order) => ({
    ...order,
    estimatedWeightGrams: String(order.estimatedWeightGrams),
    paidAt: order.paidAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
  }));

  const attempts = attemptRows.map((attempt) => ({
    ...attempt,
    submittedMassG:
      attempt.submittedMassG === null ? null : String(attempt.submittedMassG),
    targetMassG: String(attempt.targetMassG),
    massErrorPct:
      attempt.massErrorPct === null ? null : String(attempt.massErrorPct),
    createdAt: attempt.createdAt.toISOString(),
  }));

  const submissions = submissionRows.map((submission) => ({
    id: submission.id,
    title: submission.title,
    themeTitle: submission.themeTitle,
    themeSlug: submission.themeSlug,
    coverUrl: publicUrl(submission.imageKeys[0]),
    status: submission.status,
    featured: submission.featured,
    hasModel: Boolean(submission.modelKey),
    createdAt: submission.createdAt.toISOString(),
    publishedAt: submission.publishedAt?.toISOString() ?? null,
  }));

  const communityStats = {
    globalRank: standing?.rank ?? null,
    points: standing?.points ?? 0,
    challengesCompleted: standing?.challengesCompleted ?? 0,
    publishedSubmissions: submissions.filter((s) => s.status === "published")
      .length,
    badgeProfile,
  };

  return (
    <AccountDashboard
      user={{ name: user.name ?? "", email: user.email ?? "" }}
      orders={orders}
      attempts={attempts}
      submissions={submissions}
      communityStats={communityStats}
    />
  );
}

export default async function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <AccountContent />
    </Suspense>
  );
}
