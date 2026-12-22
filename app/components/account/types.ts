import type { BuilderBadgeProfile } from "@/lib/badges";

export type AccountUser = { name: string; email: string };

export type AccountOrder = {
  id: string;
  productTitle: string;
  quantity: number;
  material: string;
  color: string;
  scalePercent: number;
  estimatedWeightGrams: string;
  totalKobo: number;
  status: string;
  paystackReference: string | null;
  paymentChannel: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type AccountAttempt = {
  id: string;
  challengeTitle: string;
  challengeSlug: string;
  status: string;
  reviewStatus: string;
  elapsedMs: number | null;
  submittedMassG: string | null;
  targetMassG: string;
  massErrorPct: string | null;
  createdAt: string;
};

export type AccountSubmission = {
  id: string;
  title: string;
  themeTitle: string;
  themeSlug: string;
  coverUrl: string;
  status: string;
  featured: boolean;
  hasModel: boolean;
  createdAt: string;
  publishedAt: string | null;
};

export type AccountCommunityStats = {
  globalRank: number | null;
  points: number;
  challengesCompleted: number;
  publishedSubmissions: number;
  badgeProfile?: BuilderBadgeProfile;
};

export type AccountTab =
  | "overview"
  | "challenges"
  | "gallery"
  | "help"
  | "orders"
  | "transactions"
  | "settings";
