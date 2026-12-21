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
    <article className="group overflow-hidden rounded-3xl bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900">
      <Link href={`/gallery/${themeSlug}/${id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
          {/* unoptimized: images are pre-resized in the browser and served from R2, so we skip paid image optimisation */}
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
              <span className="rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-bold text-white">
                Featured
              </span>
            )}
            {hasModel && (
              <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur">
                3D
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="p-4">
        <Link
          href={`/gallery/${themeSlug}/${id}`}
          className="block truncate font-semibold tracking-tight group-hover:text-orange-500"
        >
          {title}
        </Link>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="min-w-0 truncate">
            by{" "}
            {creatorId ? (
              <Link href={`/creators/${creatorId}`} className="hover:text-orange-500">
                {creatorName}
              </Link>
            ) : (
              creatorName
            )}
          </p>
          <span
            className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-slate-600 dark:text-slate-300"
            aria-label={`${likeCount} ${likeCount === 1 ? "like" : "likes"}`}
          >
            <Heart
              size={13}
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
