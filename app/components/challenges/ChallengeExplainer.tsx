"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { HelpCircle, Info, Sparkles, X } from "lucide-react";

type InfoPopoverProps = {
  label: string;
  title: string;
  body: string;
  align?: "left" | "right" | "center";
  triggerText?: string;
};

export function InfoPopover({
  label,
  title,
  body,
  align = "left",
  triggerText,
}: InfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setPinned(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPinned(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const positionClass =
    align === "right"
      ? "right-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "left-0";

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setPinned(false);
        }
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={popoverId}
        onFocus={() => setOpen(true)}
        onClick={() => {
          setPinned((prev) => {
            const next = !prev;
            setOpen(next);
            return next;
          });
        }}
        className={
          triggerText
            ? "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-orange-400 hover:text-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-orange-400"
            : "inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-orange-500/10 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 dark:text-slate-500 dark:hover:text-orange-400"
        }
      >
        <Info size={triggerText ? 13 : 14} aria-hidden="true" />
        {triggerText && <span>{triggerText}</span>}
      </button>

      {open && (
        <span
          id={popoverId}
          role="tooltip"
          className={`absolute top-full z-50 mt-2 block w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xl sm:w-72 dark:border-slate-700 dark:bg-slate-900 ${positionClass}`}
        >
          <span className="block text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </span>
          <span className="mt-1 block text-xs font-normal leading-5 text-slate-600 dark:text-slate-300">
            {body}
          </span>
        </span>
      )}
    </span>
  );
}

const GUIDE_STORAGE_KEY = "axion-challenges-guide-v1";
const subscribeNoop = () => () => {};
const isGuideDismissedInStorage = () => {
  try {
    return window.localStorage.getItem(GUIDE_STORAGE_KEY) === "dismissed";
  } catch {
    return true;
  }
};

export function ChallengesWelcomePopup() {
  const dismissedInStorage = useSyncExternalStore(
    subscribeNoop,
    isGuideDismissedInStorage,
    () => true,
  );
  const [override, setOverride] = useState<boolean | null>(null);
  const visible = override ?? !dismissedInStorage;

  function dismiss() {
    setOverride(false);
    try {
      window.localStorage.setItem(GUIDE_STORAGE_KEY, "dismissed");
    } catch {
      // Ignore storage errors.
    }
  }

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOverride(!visible)}
          aria-expanded={visible}
          className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1.5 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/20"
        >
          <HelpCircle size={14} aria-hidden="true" />
          {visible ? "Hide quick guide" : "How challenges work"}
        </button>

        <InfoPopover
          label="Explain target mass and tolerance"
          triggerText="Target mass & ±%"
          title="How mass verification works"
          body="Axion measures the closed volume of your uploaded STL and multiplies it by the challenge material's density. Land within the ± tolerance to get verified."
        />

        <InfoPopover
          label="Explain screen recording and timing"
          triggerText="Recording & timer"
          title="Fair server-side timing"
          body="Your timer starts on our server once entire-screen sharing is confirmed and stops the moment you submit your STL. Recordings stay private to moderators."
        />

        <InfoPopover
          label="Explain global points"
          triggerText="How points add up"
          title="Challenges + Gallery points"
          body="Verified challenges award 100 pts for 1st, 80 for 2nd, 65 for 3rd, down to 5 pts. Published gallery designs also earn +25 pts (+15 bonus if featured). Submissions from 1 January 2027 earn 10% of these values."
          align="right"
        />
      </div>

      {visible && (
        <div
          role="region"
          aria-label="How modelling challenges work"
          className="mt-4 rounded-3xl border border-orange-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-orange-500/25 dark:bg-slate-900"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
              <Sparkles size={14} aria-hidden="true" />
              <span>Quick start · 3 steps</span>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss quick guide"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="font-mono text-xs font-bold text-orange-500">
                01 · Start &amp; record
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Open a challenge, review the drawing, and share your{" "}
                <b>entire screen</b> to start the server timer.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="font-mono text-xs font-bold text-orange-500">
                02 · Model &amp; export STL
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Build the part in mm to hit the target mass within the ±
                tolerance, then export a watertight STL.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="font-mono text-xs font-bold text-orange-500">
                03 · Rank &amp; earn points
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Press Submit to lock your SHA-256 hash and stop the clock.
                Combine challenge runs with gallery posts to climb the board.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
