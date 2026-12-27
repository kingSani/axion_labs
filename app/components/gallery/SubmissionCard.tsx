import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export type CardProps = {
  id: string;
  themeSlug: string;
  title: string;
  creatorName: string;
  creatorId: string | null;
  coverUrl: string;
  hasModel: boolean;
  featured: boolean;
  likeCount?: number;
};

export default function SubmissionCard({
  id,
  themeSlug,
  title,
  creatorName,
  creatorId,
  coverUrl,
  hasModel,
  featured,
  likeCount = 0,
}: CardProps) {
  return (
    <article
      className={`group overflow-hidden rounded-[1.75rem] border-2 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 ${
        featured
          ? "border-orange-400/80 dark:border-orange-500/60"
          : "border-slate-200/80 hover:border-orange-400 dark:border-slate-800"
      }`}
    >
      <Link href={`/gallery/${themeSlug}/${id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
          {/* unoptimized: images are pre-resized in the browser and served from R2 */}
          <Image
            src={coverUrl}
            alt={title}
            fill
            unoptimized
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3 flex gap-2">
            {featured && (
              <span className="rounded-full bg-orange-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                ⭐ Featured
              </span>
            )}
            {hasModel && (
              <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                🧊 3D
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="p-4">
        <Link
          href={`/gallery/${themeSlug}/${id}`}
          className="block truncate text-base font-extrabold tracking-tight group-hover:text-orange-500"
        >
          {title}
        </Link>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="min-w-0 truncate font-medium">
            by{" "}
            {creatorId ? (
              <Link href={`/creators/${creatorId}`} className="font-bold hover:text-orange-500">
                {creatorName}
              </Link>
            ) : (
              <span className="font-bold">{creatorName}</span>
            )}
          </p>
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label={`${likeCount} ${likeCount === 1 ? "like" : "likes"}`}
          >
            <Heart
              size={12}
              aria-hidden="true"
              className={likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
            />
            {likeCount}
          </span>
        </div>
      </div>
    </article>
  );
}
