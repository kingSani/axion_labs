// Pure leaderboard logic for modelling challenges, weekly rollups, and community gallery points.
// No I/O, no framework imports, so it can be unit tested and reused on the server and in the UI.

export type AttemptStatus =
  | "pending"
  | "active"
  | "submitted"
  | "verified"
  | "rejected"
  | "flagged";

export type ReviewStatus = "none" | "approved" | "rejected";

export type AttemptRecord = {
  id: string;
  challengeId: string;
  /** "u:<userId>" for signed-in users, "g:<guestToken>" for guests. */
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  status: AttemptStatus;
  massValid: boolean;
  /** Server-computed: submitted_at - started_at. */
  elapsedMs: number | null;
  submittedAt: Date | string | null;
  /** |mass - target| / target * 100 */
  massErrorPct: number | null;
  /** True when automated checks raised an integrity flag (share ended, etc.). */
  flagged: boolean;
  reviewStatus: ReviewStatus;
};

export type GallerySubmissionRecord = {
  id: string;
  userId: string;
  creatorName: string;
  featured: boolean;
  publishedAt: Date | string | null;
  createdAt: Date | string;
};

/**
 * Snapshot of weekly leaderboard points released to the Global Leaderboard
 * at the end of a completed month.
 */
export type ReleasedWeeklyAwardRecord = {
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  points: number;
  elapsedMs: number;
  releasedAt: Date | string | null;
};

export type LeaderboardPeriod = "all" | "month";

export type LeaderboardEntry = {
  rank: number;
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  attemptId: string;
  elapsedMs: number;
  formattedTime: string;
  massErrorPct: number;
  reviewed: boolean;
  submittedAt: Date | string | null;
};

export type GlobalEntry = {
  rank: number;
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  points: number;
  challengePoints: number;
  galleryPoints: number;
  challengesCompleted: number;
  gallerySubmissions: number;
  totalElapsedMs: number;
};

/** Submissions made from this moment on earn 10% of the earlier points. */
export const POINTS_CUTOFF = new Date("2027-01-01T00:13:08Z");

export function scaledPoints(full: number, submittedAt: Date | string | null): number {
  if (submittedAt !== null && new Date(submittedAt) < POINTS_CUTOFF) return full;
  return full > 0 ? Math.max(1, Math.round(full / 10)) : 0;
}

/** Points awarded per published gallery submission (retroactively applied to all published entries). */
export const GALLERY_SUBMISSION_POINTS = 25;
/** Bonus points awarded when a published gallery submission is featured. */
export const GALLERY_FEATURED_BONUS_POINTS = 15;

export function pointsForGallerySubmission(featured: boolean): number {
  return GALLERY_SUBMISSION_POINTS + (featured ? GALLERY_FEATURED_BONUS_POINTS : 0);
}

const toMs = (value: Date | string | null): number =>
  value === null ? Number.POSITIVE_INFINITY : new Date(value).getTime();

/** mm:ss.s (tenths, truncated). 83_450 -> "01:23.4" */
export function formatElapsed(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  const t = tenths % 10;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${t}`;
}

/**
 * An attempt counts only if it was verified, hit the target mass, has a real
 * time, and was not rejected by a reviewer. An integrity flag excludes it
 * unless a reviewer explicitly approved it.
 */
export function isEligible(a: AttemptRecord): boolean {
  if (a.status !== "verified") return false;
  if (!a.massValid) return false;
  if (a.elapsedMs === null || !Number.isFinite(a.elapsedMs) || a.elapsedMs <= 0) {
    return false;
  }
  if (a.reviewStatus === "rejected") return false;
  if (a.flagged && a.reviewStatus !== "approved") return false;
  return true;
}

/** Faster is better; ties fall back to earlier submission, then smaller mass error. */
function compareAttempts(a: AttemptRecord, b: AttemptRecord): number {
  const byTime = (a.elapsedMs as number) - (b.elapsedMs as number);
  if (byTime !== 0) return byTime;
  const bySubmitted = toMs(a.submittedAt) - toMs(b.submittedAt);
  if (bySubmitted !== 0) return bySubmitted;
  return (a.massErrorPct ?? Infinity) - (b.massErrorPct ?? Infinity);
}

export function startOfMonthUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function inPeriod(
  timestamp: Date | string | null,
  period: LeaderboardPeriod,
  now: Date,
): boolean {
  if (period === "all") return true;
  return toMs(timestamp) >= startOfMonthUtc(now).getTime();
}

/** Keep only each participant's single best eligible attempt. */
export function bestAttemptPerParticipant(
  attempts: AttemptRecord[],
): AttemptRecord[] {
  const best = new Map<string, AttemptRecord>();
  for (const a of attempts) {
    const current = best.get(a.participantKey);
    if (!current || compareAttempts(a, current) < 0) best.set(a.participantKey, a);
  }
  return [...best.values()];
}

/**
 * Leaderboard for ONE challenge.
 * Ordering uses the full tie-break chain, but equal elapsedMs share a rank
 * (competition ranking: 1, 2, 2, 4).
 */
export function buildLeaderboard(
  attempts: AttemptRecord[],
  options: { period?: LeaderboardPeriod; now?: Date } = {},
): LeaderboardEntry[] {
  const { period = "all", now = new Date() } = options;

  const eligible = attempts.filter(
    (a) => isEligible(a) && inPeriod(a.submittedAt, period, now),
  );
  const ordered = bestAttemptPerParticipant(eligible).sort(compareAttempts);

  const entries: LeaderboardEntry[] = [];
  ordered.forEach((a, index) => {
    const elapsedMs = a.elapsedMs as number;
    const previous = entries[index - 1];
    const rank =
      previous && previous.elapsedMs === elapsedMs ? previous.rank : index + 1;

    entries.push({
      rank,
      participantKey: a.participantKey,
      displayName: a.displayName,
      isGuest: a.isGuest,
      attemptId: a.id,
      elapsedMs,
      formattedTime: formatElapsed(elapsedMs),
      massErrorPct: a.massErrorPct ?? 0,
      reviewed: a.reviewStatus === "approved",
      submittedAt: a.submittedAt,
    });
  });

  return entries;
}

/** 1st=100, 2nd=80, 3rd=65, 4th=55, 5th=45, then tapering to a floor of 5. */
const POINTS_TABLE = [100, 80, 65, 55, 45, 40, 35, 30, 25, 20];

export function pointsForRank(rank: number): number {
  if (rank < 1) return 0;
  if (rank <= POINTS_TABLE.length) return POINTS_TABLE[rank - 1];
  return Math.max(5, 20 - (rank - POINTS_TABLE.length) * 5);
}

/**
 * Global leaderboard: sum of points from standalone challenges, released
 * end-of-month weekly challenge awards, AND published gallery submissions.
 * Tie tests: more points, then more challenges completed, then more gallery
 * submissions, then lower total challenge time.
 */
export function buildGlobalLeaderboard(
  attempts: AttemptRecord[],
  options: {
    period?: LeaderboardPeriod;
    now?: Date;
    gallerySubmissions?: GallerySubmissionRecord[];
    releasedWeeklyAwards?: ReleasedWeeklyAwardRecord[];
  } = {},
): GlobalEntry[] {
  const {
    period = "all",
    now = new Date(),
    gallerySubmissions = [],
    releasedWeeklyAwards = [],
  } = options;

  const byChallenge = new Map<string, AttemptRecord[]>();
  for (const a of attempts) {
    const list = byChallenge.get(a.challengeId) ?? [];
    list.push(a);
    byChallenge.set(a.challengeId, list);
  }

  const totals = new Map<string, Omit<GlobalEntry, "rank">>();
  const ensure = (
    participantKey: string,
    displayName: string,
    isGuest: boolean,
  ) => {
    let current = totals.get(participantKey);
    if (!current) {
      current = {
        participantKey,
        displayName,
        isGuest,
        points: 0,
        challengePoints: 0,
        galleryPoints: 0,
        challengesCompleted: 0,
        gallerySubmissions: 0,
        totalElapsedMs: 0,
      };
      totals.set(participantKey, current);
    }
    return current;
  };

  for (const list of byChallenge.values()) {
    // Standing from earlier submissions only: these points are locked in.
    const before = list.filter((a) => a.submittedAt !== null && new Date(a.submittedAt) < POINTS_CUTOFF);
    const locked = new Map(
      buildLeaderboard(before, { period, now }).map((e) => [e.participantKey, pointsForRank(e.rank)]),
    );
    for (const entry of buildLeaderboard(list, { period, now })) {
      const current = ensure(
        entry.participantKey,
        entry.displayName,
        entry.isGuest,
      );
      const kept = locked.get(entry.participantKey) ?? 0;
      const gain = Math.max(0, pointsForRank(entry.rank) - kept);
      // Anything gained after the cutoff counts at 10%.
      const earned = kept + scaledPoints(gain, null);
      current.points += earned;
      current.challengePoints += earned;
      current.challengesCompleted += 1;
      current.totalElapsedMs += entry.elapsedMs;
    }
  }

  for (const award of releasedWeeklyAwards) {
    if (!inPeriod(award.releasedAt, period, now)) continue;
    const current = ensure(
      award.participantKey,
      award.displayName,
      award.isGuest,
    );
    current.points += award.points;
    current.challengePoints += award.points;
    current.challengesCompleted += 1;
    current.totalElapsedMs += award.elapsedMs;
  }

  for (const submission of gallerySubmissions) {
    if (!submission.userId) continue;
    const timestamp = submission.publishedAt ?? submission.createdAt;
    if (!inPeriod(timestamp, period, now)) continue;

    const participantKey = `u:${submission.userId}`;
    const current = ensure(participantKey, submission.creatorName, false);
    const earned = scaledPoints(pointsForGallerySubmission(submission.featured), submission.createdAt);
    current.points += earned;
    current.galleryPoints += earned;
    current.gallerySubmissions += 1;
  }

  const ordered = [...totals.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.challengesCompleted - a.challengesCompleted ||
      b.gallerySubmissions - a.gallerySubmissions ||
      a.totalElapsedMs - b.totalElapsedMs,
  );

  const result: GlobalEntry[] = [];
  ordered.forEach((row, index) => {
    const previous = result[index - 1];
    const sameAsPrevious =
      previous &&
      previous.points === row.points &&
      previous.challengesCompleted === row.challengesCompleted &&
      previous.gallerySubmissions === row.gallerySubmissions &&
      previous.totalElapsedMs === row.totalElapsedMs;
    result.push({ ...row, rank: sameAsPrevious ? previous.rank : index + 1 });
  });
  return result;
}
