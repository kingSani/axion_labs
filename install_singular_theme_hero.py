#!/usr/bin/env python3
"""
Axion Labs — Convert the Landing Page Monthly Design Themes section into a
single unified showcase container with a CSS ambient blurred-thumbnail backdrop
that automatically adapts its background color to the active theme's thumbnail.

Run from the root of your `axion_labs` repository:
    python3 install_singular_theme_hero.py
"""

from pathlib import Path
import sys

ROOT = Path.cwd()
TARGET = ROOT / "app/components/CommunitySection.tsx"

START_MARKER = "{/* 4. FULL-SECTION MONTHLY GALLERY THEMES"
NEW_SECTION = r'''{/* 4. SINGULAR MONTHLY DESIGN THEME SHOWCASE (ambient thumbnail-matched backdrop) */}
      {(() => {
        const featuredTheme =
          themes.find((t) => t.submissionsOpen) ?? themes[0] ?? null;
        if (!featuredTheme) return null;
        const pastThemes = themes
          .filter((t) => t.id !== featuredTheme.id)
          .slice(0, 3);

        return (
          <section
            id="themes"
            className="bg-white px-6 py-24 dark:bg-slate-900/40"
          >
            <div className="mx-auto max-w-7xl">
              <div className="relative overflow-hidden rounded-[2rem] border-2 border-slate-900/15 bg-slate-950 p-7 text-white shadow-2xl sm:p-10 lg:p-12 dark:border-white/10">
                {/* Ambient background color wash derived from the theme thumbnail */}
                {featuredTheme.thumbnailUrl ? (
                  <>
                    <Image
                      src={featuredTheme.thumbnailUrl}
                      alt=""
                      aria-hidden="true"
                      fill
                      unoptimized
                      sizes="100vw"
                      className="pointer-events-none scale-125 object-cover opacity-85 blur-3xl saturate-150"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/80 via-slate-950/60 to-slate-950/85"
                    />
                  </>
                ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500"
                  />
                )}

                <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                  {/* Left: Unified Header + Active Theme Details */}
                  <div className="lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-white backdrop-blur">
                        Monthly design theme
                      </span>
                      <span className="rounded-full bg-slate-950/60 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white/90 backdrop-blur">
                        {featuredTheme.monthLabel}
                      </span>
                      {featuredTheme.submissionsOpen && (
                        <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white shadow">
                          Open
                        </span>
                      )}
                    </div>

                    <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                      {featuredTheme.title}
                    </h2>
                    <p className="mt-3 max-w-xl text-sm leading-7 text-white/85 sm:text-base">
                      {featuredTheme.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-bold text-white/80">
                      <span>
                        {featuredTheme.count} published{" "}
                        {featuredTheme.count === 1 ? "design" : "designs"}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Heart
                          size={13}
                          aria-hidden="true"
                          className={
                            featuredTheme.likeCount > 0
                              ? "fill-orange-400 text-orange-400"
                              : "text-white/60"
                          }
                        />
                        {featuredTheme.likeCount}
                      </span>
                    </div>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      {featuredTheme.submissionsOpen && (
                        <Link
                          href="/gallery/submit"
                          className="inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
                        >
                          Submit your design →
                        </Link>
                      )}
                      <Link
                        href={`/gallery/${featuredTheme.slug}`}
                        className="inline-flex rounded-2xl border-2 border-white/30 bg-white/10 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white backdrop-blur transition hover:bg-white/20"
                      >
                        View theme
                      </Link>
                      <Link
                        href="/gallery"
                        className="inline-flex rounded-2xl px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white/85 transition hover:text-white"
                      >
                        All themes ↗
                      </Link>
                    </div>
                  </div>

                  {/* Right: Framed Thumbnail Preview */}
                  <div className="lg:col-span-5">
                    <Link
                      href={`/gallery/${featuredTheme.slug}`}
                      className="group relative block aspect-[16/10] w-full overflow-hidden rounded-3xl border-2 border-white/25 bg-slate-900/60 shadow-2xl transition hover:-translate-y-1 hover:border-white/50"
                    >
                      {featuredTheme.thumbnailUrl ? (
                        <Image
                          src={featuredTheme.thumbnailUrl}
                          alt={featuredTheme.title}
                          fill
                          unoptimized
                          sizes="(min-width: 1024px) 40vw, 100vw"
                          className="object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-xs font-extrabold uppercase tracking-widest text-white/70">
                          {featuredTheme.monthLabel}
                        </div>
                      )}
                    </Link>
                  </div>
                </div>

                {/* Compact archive strip for earlier themes */}
                {pastThemes.length > 0 && (
                  <div className="relative z-10 mt-8 flex flex-wrap items-center gap-2 border-t border-white/15 pt-5 text-xs">
                    <span className="font-bold text-white/70">Past themes:</span>
                    {pastThemes.map((past) => (
                      <Link
                        key={past.id}
                        href={`/gallery/${past.slug}`}
                        className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-semibold text-white/90 backdrop-blur transition hover:bg-white/20"
                      >
                        {past.monthLabel}: {past.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}
    </>
  );
}
'''


def main() -> None:
    if not TARGET.exists():
        print(f"Error: {TARGET} not found. Run from the root of axion_labs.", file=sys.stderr)
        sys.exit(1)

    src = TARGET.read_text(encoding="utf-8")
    idx = src.find(START_MARKER)
    if idx < 0:
        # Also support re-running if already converted once
        idx = src.find("{/* 4. SINGULAR MONTHLY DESIGN THEME SHOWCASE")
    if idx < 0:
        print("Error: could not locate section 4 in CommunitySection.tsx.", file=sys.stderr)
        sys.exit(1)

    updated = src[:idx] + NEW_SECTION
    TARGET.write_text(updated, encoding="utf-8")
    print(f"Updated {TARGET.relative_to(ROOT)} with the singular ambient-color theme showcase!")
    print("Next: run `npm run lint && npm run build` to verify.")


if __name__ == "__main__":
    main()
