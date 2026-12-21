import type {
  BadgeCategory,
  BuilderBadgeProfile,
  BuilderLevel,
  EvaluatedBadge,
  LevelTone,
} from "@/lib/badges";
import { EXTRUDE_LEGEND_PRESTIGE_POINTS } from "@/lib/badges";

const LEVEL_TONE_STYLES: Record<LevelTone, string> = {
  slate:
    "bg-slate-100 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  sky: "bg-sky-500/10 text-sky-700 ring-1 ring-sky-500/20 dark:text-sky-300",
  emerald:
    "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-300",
  teal: "bg-teal-500/10 text-teal-700 ring-1 ring-teal-500/20 dark:text-teal-300",
  indigo:
    "bg-indigo-500/10 text-indigo-700 ring-1 ring-indigo-500/20 dark:text-indigo-300",
  violet:
    "bg-violet-500/10 text-violet-700 ring-1 ring-violet-500/20 dark:text-violet-300",
  orange:
    "bg-orange-500/15 text-orange-700 ring-1 ring-orange-500/30 dark:text-orange-300",
  legend:
    "bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-sm shadow-orange-500/25",
};

const RARITY_STYLES: Record<EvaluatedBadge["rarity"], string> = {
  common:
    "border-slate-200/90 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40",
  rare: "border-sky-200/80 bg-sky-500/5 dark:border-sky-500/25 dark:bg-sky-500/10",
  epic: "border-orange-200/90 bg-orange-500/5 dark:border-orange-500/30 dark:bg-orange-500/10",
  legendary:
    "border-amber-400/70 bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-rose-500/10 dark:border-amber-400/40",
};

const CATEGORY_LABELS: Record<BadgeCategory, string> = {
  prestige: "Prestige",
  challenge: "CAD Sprint",
  gallery: "Gallery",
  community: "Community",
  store: "Maker Store",
};

export function LevelPill({
  level,
  compact = false,
}: {
  level: BuilderLevel;
  compact?: boolean;
}) {
  return (
    <span
      title={`Level ${level.level}: ${level.title} — ${level.tagline}`}
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-xs"
      } ${LEVEL_TONE_STYLES[level.tone]}`}
    >
      <span className="font-mono opacity-80">Lv.{level.level}</span>
      <span>{level.title}</span>
    </span>
  );
}

export function LevelProgressCard({
  profile,
}: {
  profile: BuilderBadgeProfile;
}) {
  const { level, nextLevel, points, pointsToNextLevel, progressPct } = profile;
  const isLegend = level.id === "extrude-legend";

  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm sm:p-6 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-500">
            Builder rank
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <LevelPill level={level} />
            <span className="font-mono text-sm font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {points} pts
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {level.tagline}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {profile.unlockedBadges.length} /{" "}
            {profile.unlockedBadges.length + profile.lockedBadges.length} badges
          </p>
          {nextLevel ? (
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {pointsToNextLevel} pts to{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {nextLevel.title}
              </span>
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {profile.unlockedViaPrestige
                ? "Max rank · Prestige unlock"
                : "Max rank achieved"}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${
              isLegend
                ? "bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500"
                : "bg-orange-500"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {nextLevel?.id === "extrude-legend" && (
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Prestige shortcut: unlock{" "}
            <strong className="font-semibold text-slate-700 dark:text-slate-200">
              Extrude Legend
            </strong>{" "}
            early at {EXTRUDE_LEGEND_PRESTIGE_POINTS.toLocaleString()} pts with a
            #1 challenge finish and a featured gallery design.
          </p>
        )}
      </div>
    </div>
  );
}

export function BadgeGrid({
  unlockedBadges,
  lockedBadges = [],
  showLocked = false,
}: {
  unlockedBadges: EvaluatedBadge[];
  lockedBadges?: EvaluatedBadge[];
  showLocked?: boolean;
}) {
  return (
    <div className="space-y-6">
      {unlockedBadges.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No badges unlocked yet. Complete a timed modelling challenge or
          publish a design in the gallery to earn your first badge.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {unlockedBadges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 transition ${RARITY_STYLES[badge.rarity]}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  {badge.name}
                </p>
                <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                  {CATEGORY_LABELS[badge.category]}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                {badge.description}
              </p>
              {badge.detail && (
                <p className="mt-2 font-mono text-[11px] font-semibold text-orange-600 dark:text-orange-400">
                  {badge.detail}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {showLocked && lockedBadges.length > 0 && (
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
            Next badges to unlock ({lockedBadges.length})
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lockedBadges.map((badge) => (
              <div
                key={badge.id}
                className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 p-4 opacity-75 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold tracking-tight text-slate-600 dark:text-slate-300">
                    {badge.name}
                  </p>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {CATEGORY_LABELS[badge.category]}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {badge.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
