"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth/client";
import { formatElapsed } from "@/lib/challenges/leaderboard";
import { InfoPopover } from "./ChallengeExplainer";

type Phase = "idle" | "starting" | "recording" | "submitting" | "finishing" | "done";

type Result = {
  status: "verified" | "rejected";
  massG?: number;
  targetMassG?: number;
  errorPct?: number;
  tolerancePct?: number;
  error?: string;
};

type Props = {
  slug: string;
  material: string;
  targetMassG: number;
  tolerancePct: number;
  randomiseTarget: boolean;
};

const CHUNK_MS = 5000;
const MAX_STL_BYTES = 25 * 1024 * 1024;
const MIME_CANDIDATES = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4",
];

const subscribeNoop = () => () => {};
const canRecordScreen = () =>
  !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== "undefined";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const postJson = (url: string, body: unknown) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default function ChallengeAttempt({
  slug,
  material,
  targetMassG,
  tolerancePct,
  randomiseTarget,
}: Props) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [sessionCode, setSessionCode] = useState("");
  const [target, setTarget] = useState(targetMassG);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [uploadedChunks, setUploadedChunks] = useState(0);
  const [uploadIssue, setUploadIssue] = useState(false);
  const [shareEnded, setShareEnded] = useState(false);
  const [finalElapsedMs, setFinalElapsedMs] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const supported = useSyncExternalStore(subscribeNoop, canRecordScreen, () => true);

  const attemptRef = useRef<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const contentTypeRef = useRef("video/webm");
  const queueRef = useRef<{ index: number; blob: Blob }[]>([]);
  const nextIndexRef = useRef(0);
  const pumpingRef = useRef(false);
  const readyRef = useRef(false);
  const stoppedRef = useRef(false);
  const submittedRef = useRef(false);
  const offsetRef = useRef(0);
  const startedAtRef = useRef(0);
  const hiddenCountRef = useRef(0);
  const claimedRef = useRef(false);

  // Move any legacy guest attempts from this browser onto the signed-in account.
  useEffect(() => {
    if (!session || claimedRef.current) return;
    claimedRef.current = true;
    fetch("/api/challenges/claim-guest", { method: "POST" })
      .then((res) => res.json())
      .then((data) => data.claimed > 0 && router.refresh())
      .catch(() => {});
  }, [session, router]);

  const postFlag = useCallback((type: string, detail?: string) => {
    const id = attemptRef.current;
    if (id) postJson(`/api/attempts/${id}/flag`, { type, detail }).catch(() => {});
  }, []);

  // ---- chunk upload queue (presign -> PUT to R2 -> ack), with retry ----------
  const uploadChunk = useCallback(async (index: number, blob: Blob) => {
    const id = attemptRef.current;
    if (!id) return false;
    const contentType = contentTypeRef.current;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const presign = await postJson(`/api/attempts/${id}/chunk`, { action: "presign", index, contentType });
        if (!presign.ok) throw new Error("presign");
        const { url } = await presign.json();
        const put = await fetch(url, { method: "PUT", headers: { "Content-Type": contentType }, body: blob });
        if (!put.ok) throw new Error("put");
        const ack = await postJson(`/api/attempts/${id}/chunk`, { action: "ack", index, contentType });
        if (!ack.ok) throw new Error("ack");
        return true;
      } catch {
        await sleep(1000 * 2 ** attempt);
      }
    }
    return false;
  }, []);

  const pump = useCallback(async () => {
    if (pumpingRef.current || !readyRef.current) return;
    pumpingRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const item = queueRef.current[0];
        if (!(await uploadChunk(item.index, item.blob))) {
          setUploadIssue(true);
          return;
        }
        queueRef.current.shift();
        setUploadIssue(false);
        setUploadedChunks((n) => n + 1);
      }
    } finally {
      pumpingRef.current = false;
    }
  }, [uploadChunk]);

  const drainChunks = useCallback(
    async (maxMs: number) => {
      const end = Date.now() + maxMs;
      while (Date.now() < end) {
        if (stoppedRef.current && queueRef.current.length === 0 && !pumpingRef.current) return;
        await pump();
        await sleep(300);
      }
    },
    [pump],
  );

  const stopCapture = useCallback(() => {
    submittedRef.current = true;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    else stoppedRef.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  // ---- live server-synced timer ---------------------------------------------
  useEffect(() => {
    if (phase !== "recording") return;
    const tick = () => setElapsedMs(Date.now() + offsetRef.current - startedAtRef.current);
    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [phase]);

  // ---- integrity signals while recording --------------------------------------
  useEffect(() => {
    if (phase !== "recording") return;
    const onVisibility = () => {
      if (document.hidden && hiddenCountRef.current < 20) {
        hiddenCountRef.current += 1;
        postFlag("tab_hidden");
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [phase, postFlag]);

  const surfaceOf = (stream: MediaStream) =>
    (stream.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined)
      ?.displaySurface;

  // ---- start ------------------------------------------------------------------
  async function begin() {
    setError(null);
    setPhase("starting");
    attemptRef.current = null;
    streamRef.current = null;
    recorderRef.current = null;
    queueRef.current = [];
    nextIndexRef.current = 0;
    pumpingRef.current = false;
    readyRef.current = false;
    stoppedRef.current = false;
    submittedRef.current = false;
    offsetRef.current = 0;
    startedAtRef.current = 0;
    hiddenCountRef.current = 0;
    setUploadedChunks(0);
    setUploadIssue(false);
    setShareEnded(false);
    let stream: MediaStream | null = null;

    try {
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 10 },
          audio: false,
        });
      } catch {
        throw new Error("Screen sharing was blocked or cancelled. Allow it to start the challenge.");
      }
      const surface = surfaceOf(stream);
      if (surface && surface !== "monitor") {
        throw new Error("Please share your entire screen (choose “Entire screen”), not a window or tab.");
      }

      const startRes = await postJson(`/api/challenges/${slug}/start`, {});
      const start = await startRes.json();
      if (!startRes.ok) throw new Error(start.error ?? "Could not start the challenge.");
      attemptRef.current = start.attemptId;
      setSessionCode(start.sessionCode);
      setTarget(start.targetMassG);

      const mimeType = MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 500_000,
      });
      contentTypeRef.current = recorder.mimeType || mimeType || "video/webm";
      recorder.ondataavailable = (event) => {
        if (event.data.size === 0) return;
        queueRef.current.push({ index: nextIndexRef.current++, blob: event.data });
        const currentSurface = surfaceOf(stream as MediaStream);
        if (!submittedRef.current && currentSurface && currentSurface !== "monitor") {
          postFlag("surface_changed");
        }
        void pump();
      };
      recorder.onstop = () => {
        stoppedRef.current = true;
      };
      recorder.onerror = () => postFlag("recorder_error");
      recorderRef.current = recorder;
      streamRef.current = stream;
      recorder.start(CHUNK_MS);

      const confirmRes = await postJson(`/api/attempts/${start.attemptId}/confirm`, {
        ...(surface ? { displaySurface: surface } : {}),
      });
      const confirm = await confirmRes.json();
      if (!confirmRes.ok) throw new Error(confirm.error ?? "Could not start the timer.");

      offsetRef.current = Date.parse(confirm.serverNow) - Date.now();
      startedAtRef.current = Date.parse(confirm.startedAt);
      readyRef.current = true;
      stream.getVideoTracks()[0].addEventListener("ended", () => {
        if (submittedRef.current) return;
        postFlag("share_ended");
        setShareEnded(true);
      });
      setPhase("recording");
      void pump();
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      readyRef.current = false;
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPhase("idle");
    }
  }

  async function onFile(next: File | null) {
    setFile(null);
    setFileHash(null);
    if (!next) return;
    if (next.size > MAX_STL_BYTES) {
      setError("That file is over 25 MB. Export a smaller STL.");
      return;
    }
    setError(null);
    setFile(next);
    setFileHash(await sha256Hex(next));
  }

  async function submit() {
    const id = attemptRef.current;
    if (!id || !file || !fileHash) return;
    setError(null);
    setPhase("submitting");

    let submitData: { elapsedMs?: number; error?: string };
    try {
      const res = await postJson(`/api/attempts/${id}/submit`, { modelHash: fileHash });
      submitData = await res.json();
      if (!res.ok) {
        setError(submitData.error ?? "Could not submit.");
        setPhase(res.status === 409 || res.status === 410 ? "done" : "recording");
        if (res.status === 409 || res.status === 410) {
          setResult({ status: "rejected", error: submitData.error });
        }
        return;
      }
    } catch {
      setError("Network problem while submitting. Your timer is still running. Try again.");
      setPhase("recording");
      return;
    }

    setFinalElapsedMs(submitData.elapsedMs ?? null);
    setPhase("finishing");
    stopCapture();

    const uploadModel = async (): Promise<Result> => {
      const form = new FormData();
      form.append("file", file);
      try {
        const res = await fetch(`/api/attempts/${id}/model`, { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok && !data.status) return { status: "rejected", error: data.error ?? "Upload failed." };
        return data;
      } catch {
        return { status: "rejected", error: "Upload failed. Check your connection." };
      }
    };

    await drainChunks(55_000);
    const outcome = await uploadModel();
    setResult(outcome);
    setPhase("done");
    router.refresh();
  }

  function reset() {
    attemptRef.current = null;
    queueRef.current = [];
    nextIndexRef.current = 0;
    readyRef.current = false;
    stoppedRef.current = false;
    submittedRef.current = false;
    hiddenCountRef.current = 0;
    setFile(null);
    setFileHash(null);
    setUploadedChunks(0);
    setUploadIssue(false);
    setShareEnded(false);
    setFinalElapsedMs(null);
    setResult(null);
    setError(null);
    setElapsedMs(0);
    setPhase("idle");
    router.refresh();
  }

  const card = "rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900";
  const primary =
    "rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50";

  if (!supported) {
    return (
      <section className={card}>
        <h2 className="font-semibold tracking-tight">Browser not supported</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Challenges need screen recording. Use a recent desktop version of Chrome, Edge, Firefox or Safari.
        </p>
      </section>
    );
  }

  if (phase === "idle" || phase === "starting") {
    return (
      <section className={card}>
        <h2 className="font-semibold tracking-tight">Ready to compete?</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
          <li>
            You will be asked to share your <b>entire screen</b>. The attempt is recorded for verification.{" "}
            <InfoPopover
              label="Explain screen recording"
              title="Why entire screen?"
              body="We capture 5-second video chunks so moderators can verify original CAD modelling. Recordings stay private—close sensitive tabs before starting."
            />
          </li>
          <li>The timer starts once recording is confirmed and stops when you press Submit.</li>
          <li>
            Model a {material} part of about{" "}
            <b>{randomiseTarget ? "a random target" : `${targetMassG} g`}</b> (±{tolerancePct}%), export it as an
            STL, select the file, then submit.
          </li>
        </ul>

        {!session && !sessionPending ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-sm font-semibold">Sign in required</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Only signed-in members can compete in modelling challenges and rank on the leaderboard.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href={`/auth/signin?next=${encodeURIComponent(`/challenges/${slug}`)}`} className={primary}>
                Sign in to start
              </Link>
              <Link
                href={`/auth/signup?next=${encodeURIComponent(`/challenges/${slug}`)}`}
                className="rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
              >
                Create account
              </Link>
            </div>
          </div>
        ) : (
          <>
            {error && <p role="alert" className="mt-4 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
            <button
              type="button"
              onClick={begin}
              disabled={phase === "starting" || sessionPending}
              className={`${primary} mt-6`}
            >
              {sessionPending ? "Checking account…" : phase === "starting" ? "Starting…" : "Start challenge"}
            </button>
          </>
        )}
      </section>
    );
  }

  if (phase === "recording") {
    return (
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Elapsed</p>
            <p className="font-mono text-5xl font-bold tabular-nums text-orange-500">{formatElapsed(elapsedMs)}</p>
          </div>
          <div className="text-right">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Session code
              <InfoPopover
                label="Explain session code"
                title="Live attempt proof"
                body="This unique code ties your screen recording to this server-timed run. Keep this window visible in your recording."
                align="right"
              />
            </p>
            <p className="font-mono text-2xl font-bold tracking-widest">{sessionCode}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Keep this page visible in your recording.</p>
          </div>
        </div>

        <p className="mt-5 text-sm">
          Target: <b>{target} g</b> ±{tolerancePct}% ({material})
        </p>

        {shareEnded && (
          <p role="alert" className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
            Screen sharing stopped. This run can no longer rank automatically and will need manual review.
          </p>
        )}
        {uploadIssue && (
          <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
            Having trouble uploading your recording. It keeps retrying in the background.
          </p>
        )}
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="mt-6">
          <div className="flex items-center gap-1.5">
            <label htmlFor="stl" className="text-sm font-semibold">When you are done, export an STL and select it</label>
            <InfoPopover
              label="Explain STL hash lock"
              title="Instant clock stop + SHA-256 lock"
              body="When you select your STL we hash it locally. Pressing Submit immediately stops the server clock and verifies your upload matches that exact file."
            />
          </div>
          <input
            id="stl"
            type="file"
            accept=".stl"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="mt-2 block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-semibold dark:file:bg-slate-800"
          />
          {file && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{file.name} ({(file.size / 1024).toFixed(0)} KB){!fileHash && " · preparing…"}</p>}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" onClick={submit} disabled={!file || !fileHash} className={primary}>
            Submit and stop timer
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">{uploadedChunks} recording segments saved</span>
        </div>
      </section>
    );
  }

  if (phase === "submitting" || phase === "finishing") {
    return (
      <section className={card}>
        <h2 className="font-semibold tracking-tight">{phase === "submitting" ? "Stopping the timer…" : "Verifying your model…"}</h2>
        {finalElapsedMs !== null && (
          <p className="mt-2 font-mono text-3xl font-bold text-orange-500">{formatElapsed(finalElapsedMs)}</p>
        )}
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Checking the mass and finishing your recording upload. Please keep this tab open.
        </p>
      </section>
    );
  }

  const verified = result?.status === "verified";
  return (
    <section className={card}>
      <h2 className="font-semibold tracking-tight">{verified ? "Challenge complete" : "Not verified"}</h2>
      {finalElapsedMs !== null && (
        <p className="mt-2 font-mono text-4xl font-bold tabular-nums text-orange-500">{formatElapsed(finalElapsedMs)}</p>
      )}
      {result?.massG !== undefined && (
        <p className="mt-2 text-sm">
          Your model: <b>{result.massG} g</b> vs target <b>{result.targetMassG} g</b> ({result.errorPct}% off, allowed ±{result.tolerancePct}%).
        </p>
      )}
      {!verified && result?.error && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{result.error}</p>}
      {!verified && !result?.error && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">The mass was outside the allowed range, so this run is not ranked.</p>}
      {verified && shareEnded && (
        <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">Screen sharing stopped during this run, so it appears on the board only after review.</p>
      )}
      <button type="button" onClick={reset} className={`${primary} mt-6`}>Try again</button>
    </section>
  );
}
