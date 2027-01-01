import { BUILDER_LEVELS, RANK_REQUIREMENTS, type BuilderBadgeProfile } from "@/lib/badges";
import { GALLERY_FEATURED_BONUS_POINTS, GALLERY_SUBMISSION_POINTS } from "@/lib/challenges/leaderboard";
import { BadgeGrid, LevelProgressCard } from "@/app/components/badges/BadgeShowcase";
import Panel from "../shared/Panel";

export default function HelpTab({ profile }: { profile?: BuilderBadgeProfile }) {
  return (
    <div className="space-y-6">
      {profile && <LevelProgressCard profile={profile} />}
      {profile && profile.nextRequirements.length > 0 && (
        <Panel title="Next rank requirements">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {profile.nextRequirements.map((requirement) => <li key={requirement}>{requirement}</li>)}
          </ul>
        </Panel>
      )}
      <Panel title="Community ranks" description="Ranks 6–8 require the listed achievements alongside the minimum points.">
        <ol className="divide-y divide-slate-100 dark:divide-slate-800">
          {BUILDER_LEVELS.map((level, index) => (
            <li key={level.id} className="py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-semibold">{level.level}. {level.title} · {level.minPoints.toLocaleString()} pts</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{RANK_REQUIREMENTS[index]}</p>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title="How points are earned">
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
          Verified challenge placements earn 100, 80, 65, 55 and 45 points for the first five places,
          then taper to a minimum of 5 points. Each published gallery design earns {GALLERY_SUBMISSION_POINTS} points,
          with {GALLERY_FEATURED_BONUS_POINTS} additional points when featured. Submissions from 1 January 2027 earn 10% of these values.
        </p>
      </Panel>
      {profile && (
        <Panel title="Badge reference" description="Explore what each badge means and how to earn it.">
          <BadgeGrid unlockedBadges={profile.unlockedBadges} lockedBadges={profile.lockedBadges} showLocked />
        </Panel>
      )}
    </div>
  );
}
