// Pure progression level and achievement badge logic for Axion Labs.
// No I/O or framework imports so it can be unit-tested and reused on server & client.

export type LevelId =
  | "origin-point"
  | "sketch-novice"
  | "fully-constrained"
  | "revolve-builder"
  | "loft-artisan"
  | "assembly-architect"
  | "parametric-master"
  | "extrude-legend";

export type LevelTone =
  | "slate"
  | "sky"
  | "emerald"
  | "teal"
  | "indigo"
  | "violet"
  | "orange"
  | "legend";

export type BuilderLevel = {
  level: number;
  id: LevelId;
  title: string;
  minPoints: number;
  tagline: string;
  tone: LevelTone;
};

/** Eight community ranks, ordered by minimum points. */

export const BUILDER_LEVELS: readonly BuilderLevel[] = [
  {
    level: 1,
    id: "origin-point",
    title: "New Arrival",
    minPoints: 0,
    tagline: "New member stepping into the Axion workspace.",
    tone: "slate",
  },
  {
    level: 2,
    id: "sketch-novice",
    title: "Spark Starter",
    minPoints: 25,
    tagline: "First published design or verified CAD sprint.",
    tone: "sky",
  },
  {
    level: 3,
    id: "fully-constrained",
    title: "Forge Builder",
    minPoints: 100,
    tagline: "Consistent builder making regular marks on the board.",
    tone: "emerald",
  },
  {
    level: 4,
    id: "revolve-builder",
    title: "Iron Maker",
    minPoints: 250,
    tagline: "Multi-challenge and multi-theme contributor.",
    tone: "teal",
  },
  {
    level: 5,
    id: "loft-artisan",
    title: "Steel Artisan",
    minPoints: 500,
    tagline: "High-craft designer active across challenges and gallery.",
    tone: "indigo",
  },
  {
    level: 6,
    id: "assembly-architect",
    title: "Foundry Master",
    minPoints: 1500,
    tagline: "Veteran community builder with a deep track record.",
    tone: "violet",
  },
  {
    level: 7,
    id: "parametric-master",
    title: "Reactor Elite",
    minPoints: 3500,
    tagline: "Elite CAD specialist standing right beneath the crown.",
    tone: "orange",
  },
  {
    level: 8,
    id: "extrude-legend",
    title: "Extrude Legend",
    minPoints: 7500,
    tagline: "The pinnacle rank of Axion Engineering Labs.",
    tone: "legend",
  },
] as const;

export type BadgeCategory =
  | "challenge"
  | "gallery"
  | "community"
  | "store"
  | "prestige";

export type BadgeDefinition = {
  id: string;
  name: string;
  description: string;
  category: BadgeCategory;
  rarity: "common" | "rare" | "epic" | "legendary";
};

export type EvaluatedBadge = BadgeDefinition & {
  unlocked: boolean;
  detail?: string;
};

export type BuilderBadgeMetrics = {
  points: number;
  globalRank: number | null;
  // Modelling challenges
  verifiedChallengesCount: number;
  cleanVerifiedChallengesCount: number;
  firstPlaceCount: number;
  podiumCount: number;
  bestMassErrorPct: number | null;
  hasApprovedVideo: boolean;
  hasRandomisedChallenge: boolean;
  hasAdvancedChallenge: boolean;
  // Community gallery
  publishedSubmissionsCount: number;
  publishedDesignsCount?: number;
  qualifyingThemeCount?: number;
  legendVerified?: boolean;
  featuredSubmissionsCount: number;
  interactiveModelCount: number;
  consecutiveThemeMonths: number;
  totalLikesReceived: number;
  distinctToolsCount: number;
  // Community engagement
  commentsPostedCount: number;
  repliesPostedCount: number;
  // Store & physical making
  paidOrdersCount: number;
  quoteRequestsCount: number;
  // Cross-corpus
  hasDualThreatMonth: boolean;
};

export type BuilderBadgeProfile = {
  points: number;
  level: BuilderLevel;
  nextLevel: BuilderLevel | null;
  pointsToNextLevel: number;
  progressPct: number;
  nextRequirements: string[];
  unlockedViaPrestige: boolean;
  unlockedBadges: EvaluatedBadge[];
  lockedBadges: EvaluatedBadge[];
};

export const RANK_REQUIREMENTS = [
  "Join Axion Labs.",
  "Make your first meaningful contribution.",
  "Develop consistent community participation.",
  "Consistently create and share work.",
  "Demonstrate craftsmanship and creativity.",
  "10 published designs, 3 distinct themes or challenges, and 5 approved gallery contributions.",
  "25 published designs, 3 verified podium finishes, and 10 approved gallery contributions.",
  "50 published designs, 5 verified podium finishes, 20 featured gallery contributions, 2 verified first places, and admin verification.",
] as const;

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  // Prestige
  {
    id: "extrude-legend-crest",
    name: "Extrude Legend",
    description:
      "Reach 7,500 points, publish 50 designs, earn 5 podiums and 2 first places, feature 20 gallery designs and receive admin verification.",
    category: "prestige",
    rarity: "legendary",
  },
  {
    id: "top-10-builder",
    name: "Top 10 Builder",
    description: "Currently ranked in the Global Top 10 overall standings.",
    category: "prestige",
    rarity: "epic",
  },
  {
    id: "dual-threat",
    name: "Dual Threat",
    description:
      "Earn points in both Modelling Challenges and the Community Gallery in the same calendar month.",
    category: "prestige",
    rarity: "rare",
  },

  // Modelling Challenges
  {
    id: "speed-modeler",
    name: "Speed Modeler",
    description: "Claim #1 on any active modelling challenge leaderboard.",
    category: "challenge",
    rarity: "epic",
  },
  {
    id: "podium-regular",
    name: "Podium Regular",
    description: "Finish in the Top 3 on at least 3 different challenges.",
    category: "challenge",
    rarity: "rare",
  },
  {
    id: "tolerance-sniper",
    name: "Tolerance Sniper",
    description: "Complete a verified challenge within 0.25% of target mass.",
    category: "challenge",
    rarity: "rare",
  },
  {
    id: "tape-verified",
    name: "Tape Verified",
    description:
      "Have a challenge screen recording approved by a moderator with zero integrity flags.",
    category: "challenge",
    rarity: "common",
  },
  {
    id: "dynamic-solver",
    name: "Dynamic Solver",
    description: "Complete a challenge with a randomised target mass.",
    category: "challenge",
    rarity: "rare",
  },
  {
    id: "heavy-metal",
    name: "Heavy Metal",
    description: "Complete a verified challenge rated Advanced difficulty.",
    category: "challenge",
    rarity: "epic",
  },
  {
    id: "clean-run",
    name: "Clean Run",
    description: "Complete 5+ verified challenges with zero integrity flags.",
    category: "challenge",
    rarity: "rare",
  },

  // Community Gallery
  {
    id: "3d-maker",
    name: "3D Maker",
    description:
      "Publish a gallery submission with an interactive .STL or .GLB 3D model.",
    category: "gallery",
    rarity: "common",
  },
  {
    id: "curators-pick",
    name: "Curator's Pick",
    description: "Have a published gallery submission featured by AXE Labs.",
    category: "gallery",
    rarity: "rare",
  },
  {
    id: "monthly-streak",
    name: "Monthly Streak",
    description: "Publish designs across 3+ consecutive monthly gallery themes.",
    category: "gallery",
    rarity: "epic",
  },
  {
    id: "crowd-favorite",
    name: "Crowd Favorite",
    description: "Earn 10+ total likes across your published gallery designs.",
    category: "gallery",
    rarity: "rare",
  },
  {
    id: "multi-tool-polymath",
    name: "Multi-Tool Polymath",
    description: "Publish designs built with 3+ different CAD or 3D tools.",
    category: "gallery",
    rarity: "rare",
  },

  // Community & Critique
  {
    id: "design-reviewer",
    name: "Design Reviewer",
    description: "Post 10+ comments across community gallery submissions.",
    category: "community",
    rarity: "common",
  },
  {
    id: "thread-helper",
    name: "Thread Helper",
    description: "Post 5+ threaded replies discussing builds with other makers.",
    category: "community",
    rarity: "common",
  },

  // Store & Physical Making
  {
    id: "off-the-bed",
    name: "Off the Bed",
    description: "Complete a paid 3D-printed order through the Axion Store.",
    category: "store",
    rarity: "common",
  },
  {
    id: "custom-spec",
    name: "Custom Spec",
    description: "Submit a custom engineering or print quote request.",
    category: "store",
    rarity: "common",
  },
] as const;

/** Evaluate each rank against its own requirements. */
export type RankMetrics = Pick<BuilderBadgeMetrics,
  "points" | "publishedDesignsCount" | "qualifyingThemeCount" | "publishedSubmissionsCount" |
  "podiumCount" | "featuredSubmissionsCount" | "firstPlaceCount" | "legendVerified">;

export function evaluateRank(metrics: RankMetrics): BuilderLevel {
  const points = Number.isFinite(metrics.points) ? Math.max(0, metrics.points) : 0;
  const eligible = [
    true, true, true, true, true,
    (metrics.publishedDesignsCount ?? 0) >= 10 && (metrics.qualifyingThemeCount ?? 0) >= 3 && metrics.publishedSubmissionsCount >= 5,
    (metrics.publishedDesignsCount ?? 0) >= 25 && metrics.podiumCount >= 3 && metrics.publishedSubmissionsCount >= 10,
    (metrics.publishedDesignsCount ?? 0) >= 50 && metrics.podiumCount >= 5 && metrics.featuredSubmissionsCount >= 20 && metrics.firstPlaceCount >= 2 && metrics.legendVerified === true,
  ];
  return [...BUILDER_LEVELS].reverse().find((level) =>
    points >= level.minPoints && eligible[level.level - 1],
  ) ?? BUILDER_LEVELS[0];
}

/** Longest streak of consecutive "YYYY-MM" month keys. */
export function computeConsecutiveMonthStreak(monthKeys: Iterable<string>): number {
  const monthIndices = new Set<number>();
  for (const key of monthKeys) {
    const match = /^(\d{4})-(\d{2})$/.exec(key.trim());
    if (!match) continue;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) continue;
    monthIndices.add(year * 12 + (month - 1));
  }
  if (monthIndices.size === 0) return 0;

  const sorted = [...monthIndices].sort((a, b) => a - b);
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }
  return longest;
}

/** Split comma/slash/semicolon-separated tool strings into normalized unique tool names. */
export function countDistinctTools(toolStrings: Iterable<string>): number {
  const seen = new Set<string>();
  for (const raw of toolStrings) {
    for (const token of raw.split(/[,;/|+]+/)) {
      const normalized = token.trim().toLowerCase().replace(/\s+/g, " ");
      if (normalized.length >= 2) seen.add(normalized);
    }
  }
  return seen.size;
}

export function evaluateBuilderProfile(
  metrics: BuilderBadgeMetrics,
): BuilderBadgeProfile {
  const safePoints = Math.max(0, Number.isFinite(metrics.points) ? metrics.points : 0);
  const level = evaluateRank(metrics);
  const isExtrudeLegend = level.level === 8;
  const levelIndex = BUILDER_LEVELS.findIndex((item) => item.id === level.id);
  const nextLevel =
    levelIndex >= 0 && levelIndex < BUILDER_LEVELS.length - 1
      ? BUILDER_LEVELS[levelIndex + 1]
      : null;

  let progressPct = 100;
  let pointsToNextLevel = 0;
  if (nextLevel) {
    const span = Math.max(1, nextLevel.minPoints - level.minPoints);
    const gained = Math.max(0, safePoints - level.minPoints);
    progressPct = Math.min(100, Math.round((gained / span) * 100));
    pointsToNextLevel = Math.max(0, nextLevel.minPoints - safePoints);
  }

  const evaluations: Record<string, { unlocked: boolean; detail?: string }> = {
    "extrude-legend-crest": {
      unlocked: isExtrudeLegend,
      detail: isExtrudeLegend
          ? `${safePoints} pts`
          : undefined,
    },
    "top-10-builder": {
      unlocked: metrics.globalRank !== null && metrics.globalRank <= 10,
      detail:
        metrics.globalRank !== null && metrics.globalRank <= 10
          ? `Rank #${metrics.globalRank}`
          : undefined,
    },
    "dual-threat": {
      unlocked: metrics.hasDualThreatMonth,
    },
    "speed-modeler": {
      unlocked: metrics.firstPlaceCount >= 1,
      detail:
        metrics.firstPlaceCount > 1
          ? `${metrics.firstPlaceCount}x #1 finishes`
          : undefined,
    },
    "podium-regular": {
      unlocked: metrics.podiumCount >= 3,
      detail:
        metrics.podiumCount >= 3 ? `${metrics.podiumCount} podiums` : undefined,
    },
    "tolerance-sniper": {
      unlocked:
        metrics.bestMassErrorPct !== null && metrics.bestMassErrorPct <= 0.25,
      detail:
        metrics.bestMassErrorPct !== null && metrics.bestMassErrorPct <= 0.25
          ? `${metrics.bestMassErrorPct.toFixed(2)}% error`
          : undefined,
    },
    "tape-verified": {
      unlocked: metrics.hasApprovedVideo,
    },
    "dynamic-solver": {
      unlocked: metrics.hasRandomisedChallenge,
    },
    "heavy-metal": {
      unlocked: metrics.hasAdvancedChallenge,
    },
    "clean-run": {
      unlocked: metrics.cleanVerifiedChallengesCount >= 5,
      detail:
        metrics.cleanVerifiedChallengesCount >= 5
          ? `${metrics.cleanVerifiedChallengesCount} clean runs`
          : undefined,
    },
    "3d-maker": {
      unlocked: metrics.interactiveModelCount >= 1,
      detail:
        metrics.interactiveModelCount > 1
          ? `${metrics.interactiveModelCount} 3D models`
          : undefined,
    },
    "curators-pick": {
      unlocked: metrics.featuredSubmissionsCount >= 1,
      detail:
        metrics.featuredSubmissionsCount > 1
          ? `${metrics.featuredSubmissionsCount}x featured`
          : undefined,
    },
    "monthly-streak": {
      unlocked: metrics.consecutiveThemeMonths >= 3,
      detail:
        metrics.consecutiveThemeMonths >= 3
          ? `${metrics.consecutiveThemeMonths}-month streak`
          : undefined,
    },
    "crowd-favorite": {
      unlocked: metrics.totalLikesReceived >= 10,
      detail:
        metrics.totalLikesReceived >= 10
          ? `${metrics.totalLikesReceived} likes`
          : undefined,
    },
    "multi-tool-polymath": {
      unlocked: metrics.distinctToolsCount >= 3,
      detail:
        metrics.distinctToolsCount >= 3
          ? `${metrics.distinctToolsCount} tools`
          : undefined,
    },
    "design-reviewer": {
      unlocked: metrics.commentsPostedCount >= 10,
      detail:
        metrics.commentsPostedCount >= 10
          ? `${metrics.commentsPostedCount} comments`
          : undefined,
    },
    "thread-helper": {
      unlocked: metrics.repliesPostedCount >= 5,
      detail:
        metrics.repliesPostedCount >= 5
          ? `${metrics.repliesPostedCount} replies`
          : undefined,
    },
    "off-the-bed": {
      unlocked: metrics.paidOrdersCount >= 1,
      detail:
        metrics.paidOrdersCount > 1
          ? `${metrics.paidOrdersCount} orders`
          : undefined,
    },
    "custom-spec": {
      unlocked: metrics.quoteRequestsCount >= 1,
    },
  };

  const evaluated: EvaluatedBadge[] = BADGE_DEFINITIONS.map((def) => {
    const result = evaluations[def.id] ?? { unlocked: false };
    return {
      ...def,
      unlocked: result.unlocked,
      detail: result.detail,
    };
  });

  return {
    points: safePoints,
    level,
    nextLevel,
    pointsToNextLevel,
    progressPct,
    nextRequirements: nextLevel ? [
      ...(pointsToNextLevel > 0 ? [`${pointsToNextLevel} more points`] : []),
      ...(nextLevel.level >= 6 ? rankAchievementRequirements(nextLevel.level, metrics) : []),
    ] : [],
    unlockedViaPrestige: false,
    unlockedBadges: evaluated.filter((b) => b.unlocked),
    lockedBadges: evaluated.filter((b) => !b.unlocked),
  };
}

function rankAchievementRequirements(level: number, metrics: BuilderBadgeMetrics): string[] {
  const remaining: string[] = [];
  const need = (count: number, target: number, label: string) => {
    if (count < target) remaining.push(`${target - count} more ${label}`);
  };
  need(metrics.publishedDesignsCount ?? 0, level === 6 ? 10 : level === 7 ? 25 : 50, "published designs");
  if (level === 6) {
    need(metrics.qualifyingThemeCount ?? 0, 3, "distinct themes or challenges");
    need(metrics.publishedSubmissionsCount, 5, "approved contributions");
  } else if (level === 7) {
    need(metrics.podiumCount, 3, "verified podium finishes");
    need(metrics.publishedSubmissionsCount, 10, "approved contributions");
  } else {
    need(metrics.podiumCount, 5, "verified podium finishes");
    need(metrics.featuredSubmissionsCount, 20, "featured contributions");
    need(metrics.firstPlaceCount, 2, "verified first places");
    if (!metrics.legendVerified) remaining.push("Admin verification");
  }
  return remaining;
}
