#!/usr/bin/env python3
"""Install reusable ShareButton component on Axion Labs themes, challenges, and gallery submissions.

Usage:
  python3 install_share_buttons.py            # apply changes in current repo
  python3 install_share_buttons.py --dry-run  # preview without writing
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys

SHARE_BUTTON_TSX = """\"use client\";

import { Check, Share2 } from \"lucide-react\";
import { useEffect, useRef, useState } from \"react\";

type ShareButtonProps = {
  title: string;
  text?: string;
  path?: string;
  label?: string;
  className?: string;
};

async function copyToClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== \"undefined\" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to legacy textarea fallback below.
    }
  }

  if (typeof document === \"undefined\") return false;

  const textarea = document.createElement(\"textarea\");
  textarea.value = value;
  textarea.setAttribute(\"readonly\", \"\");
  textarea.style.position = \"fixed\";
  textarea.style.opacity = \"0\";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand(\"copy\");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export default function ShareButton({
  title,
  text,
  path,
  label = \"Share\",
  className = \"\",
}: ShareButtonProps) {
  const [status, setStatus] = useState<\"idle\" | \"copied\" | \"shared\">(\"idle\");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function flash(nextStatus: \"copied\" | \"shared\") {
    setStatus(nextStatus);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus(\"idle\");
      timerRef.current = null;
    }, 2200);
  }

  async function handleShare() {
    const shareUrl = path
      ? new URL(path, window.location.origin).toString()
      : window.location.href;

    if (typeof navigator !== \"undefined\" && typeof navigator.share === \"function\") {
      try {
        await navigator.share({
          title,
          text: text ?? title,
          url: shareUrl,
        });
        flash(\"shared\");
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === \"AbortError\") {
          return;
        }
        // Fall back to copying the link if Web Share fails.
      }
    }

    const copied = await copyToClipboard(shareUrl);
    if (copied) {
      flash(\"copied\");
    }
  }

  const active = status !== \"idle\";
  const displayLabel =
    status === \"copied\" ? \"Link copied\" : status === \"shared\" ? \"Shared\" : label;

  return (
    <button
      type=\"button\"
      onClick={() => void handleShare()}
      aria-label={`${label}: ${title}`}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
        active
          ? \"border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400\"
          : \"border-slate-200 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-orange-400\"
      } ${className}`.trim()}
    >
      {active ? (
        <Check size={16} aria-hidden=\"true\" />
      ) : (
        <Share2 size={16} aria-hidden=\"true\" />
      )}
      <span>{displayLabel}</span>
    </button>
  );
}
"""


def replace_once(content: str, old: str, new: str, label: str) -> str:
  if new in content:
    return content
  if old not in content:
    raise RuntimeError(f"Expected snippet not found for {label}")
  return content.replace(old, new, 1)


def patch_theme_page(content: str) -> str:
  content = replace_once(
      content,
      'import Headers from "@/app/components/Headers";\n',
      (
          'import Headers from "@/app/components/Headers";\n'
          'import ShareButton from "@/app/components/ShareButton";\n'
      ),
      "theme page import",
  )
  content = replace_once(
      content,
      """      {theme.submissionsOpen && (
        <Link
          href="/gallery/submit"
          className="mt-5 inline-flex rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          Submit to this theme
        </Link>
      )}""",
      """      <div className="mt-5 flex flex-wrap items-center gap-3">
        {theme.submissionsOpen && (
          <Link
            href="/gallery/submit"
            className="inline-flex rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Submit to this theme
          </Link>
        )}
        <ShareButton
          title={`${monthLabel(theme.monthKey)}: ${theme.title} — Axion Labs`}
          text={theme.description}
          path={`/gallery/${theme.slug}`}
          label="Share theme"
        />
      </div>""",
      "theme page action bar",
  )
  return content


def patch_challenge_page(content: str) -> str:
  content = replace_once(
      content,
      'import Headers from "@/app/components/Headers";\n',
      (
          'import Headers from "@/app/components/Headers";\n'
          'import ShareButton from "@/app/components/ShareButton";\n'
      ),
      "challenge page import",
  )
  content = replace_once(
      content,
      """      <ChallengeDrawing
        title={challenge.title}""",
      """      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ShareButton
          title={`${challenge.title} — Axion Labs CAD Challenge`}
          text={challenge.description}
          path={`/challenges/${challenge.slug}`}
          label="Share challenge"
        />
      </div>

      <ChallengeDrawing
        title={challenge.title}""",
      "challenge page share button",
  )
  return content


def patch_submission_page(content: str) -> str:
  content = replace_once(
      content,
      'import Headers from "@/app/components/Headers";\n',
      (
          'import Headers from "@/app/components/Headers";\n'
          'import ShareButton from "@/app/components/ShareButton";\n'
      ),
      "submission page import",
  )
  content = replace_once(
      content,
      """      <div className="mt-8">
        <LikeButton
          submissionId={s.id}
          initialCount={engagement.likeCount}
          initialLiked={engagement.likedByViewer}
          signedIn={Boolean(caller.userId)}
        />
      </div>""",
      """      <div className="mt-8 flex flex-wrap items-center gap-3">
        <LikeButton
          submissionId={s.id}
          initialCount={engagement.likeCount}
          initialLiked={engagement.likedByViewer}
          signedIn={Boolean(caller.userId)}
        />
        <ShareButton
          title={`${s.title} by ${s.creatorName} — Axion Labs Gallery`}
          text={s.description}
          path={`/gallery/${theme.slug}/${s.id}`}
          label="Share design"
        />
      </div>""",
      "submission page engagement bar",
  )
  return content


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument(
      "--repo",
      type=Path,
      default=Path.cwd(),
      help="Path to the axion_labs repository root (default: current directory).",
  )
  parser.add_argument(
      "--dry-run",
      action="store_true",
      help="Verify matches and print planned changes without modifying files.",
  )
  args = parser.parse_args()
  root: Path = args.repo.resolve()

  share_btn_path = root / "app/components/ShareButton.tsx"
  patches = [
      (root / "app/gallery/[themeSlug]/page.tsx", patch_theme_page),
      (root / "app/challenges/[slug]/page.tsx", patch_challenge_page),
      (root / "app/gallery/[themeSlug]/[id]/page.tsx", patch_submission_page),
  ]

  planned: list[tuple[Path, str]] = [(share_btn_path, SHARE_BUTTON_TSX)]
  for path, patch_fn in patches:
    if not path.exists():
      print(f"ERROR: Missing expected file: {path}", file=sys.stderr)
      return 1
    original = path.read_text(encoding="utf-8")
    updated = patch_fn(original)
    planned.append((path, updated))

  for path, content in planned:
    rel = path.relative_to(root)
    action = "WOULD WRITE" if args.dry_run else "WROTE"
    if not args.dry_run:
      path.parent.mkdir(parents=True, exist_ok=True)
      path.write_text(content, encoding="utf-8")
    print(f"[{action}] {rel}")

  return 0


if __name__ == "__main__":
  raise SystemExit(main())
