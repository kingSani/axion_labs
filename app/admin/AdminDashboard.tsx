"use client";

import ChallengeSchedulePanel from "./ChallengeSchedulePanel";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import type { AdminActor } from "@/lib/admin/access";
import SubmissionViewer from "@/app/components/gallery/SubmissionViewer";

type Resource = "orders" | "transactions" | "quotes" | "products" | "challenges" | "themes" | "gallery" | "attempts" | "team";
type Row = Record<string, unknown>;
type Field = { key: string; label: string; type?: "text" | "number" | "textarea" | "checkbox" | "select"; options?: string[]; defaultValue?: string | boolean; createOnly?: boolean };

const resources: { id: Resource; label: string; group: string; description: string; roles: AdminActor["role"][] }[] = [
  { id: "orders", label: "Orders", group: "Operations", description: "Payment state and fulfillment progress for customer orders.", roles: ["admin", "operations"] },
  { id: "transactions", label: "Transactions", group: "Operations", description: "Paystack payment records attached to orders.", roles: ["admin", "operations"] },
  { id: "quotes", label: "Quote requests", group: "Operations", description: "Customer requests for custom work.", roles: ["admin", "operations"] },
  { id: "products", label: "Store products", group: "Content", description: "Create, update, publish, and archive store products.", roles: ["admin", "content"] },
  { id: "challenges", label: "Challenges", group: "Content", description: "Challenge briefs, targets, difficulty, and availability.", roles: ["admin", "content"] },
  { id: "themes", label: "Gallery themes", group: "Content", description: "Monthly prompts and submission windows.", roles: ["admin", "content"] },
  { id: "gallery", label: "Gallery submissions", group: "Content", description: "Inspect images & 3D models, then publish, feature, reject, or remove community submissions.", roles: ["admin", "content"] },
  { id: "attempts", label: "Challenge video review", group: "Content", description: "Watch verified attempts and record a review decision.", roles: ["admin", "content"] },
  { id: "team", label: "Sub-admins", group: "Admin", description: "Grant or revoke the two scoped sub-admin roles.", roles: ["admin"] },
];

const fields: Partial<Record<Resource, Field[]>> = {
  products: [
    { key: "slug", label: "Slug" }, { key: "title", label: "Title" },
    { key: "description", label: "Description", type: "textarea" }, { key: "category", label: "Category" },
    { key: "modelUrl", label: "Model URL" }, { key: "volumeCm3", label: "Volume (cm³)", type: "number" },
    { key: "serviceFeeKobo", label: "Service fee (kobo)", type: "number", defaultValue: "180000" },
    { key: "published", label: "Published", type: "checkbox", defaultValue: true },
  ],
  challenges: [
    { key: "slug", label: "Slug" }, { key: "title", label: "Title" },
    { key: "description", label: "Description", type: "textarea" },
    { key: "difficulty", label: "Difficulty", type: "select", options: ["beginner", "intermediate", "advanced"], defaultValue: "beginner" },
    { key: "material", label: "Material", defaultValue: "PLA" },
    { key: "densityGCm3", label: "Density (g/cm³)", type: "number" },
    { key: "targetMassG", label: "Target mass (g)", type: "number" },
    { key: "tolerancePct", label: "Tolerance (%)", type: "number", defaultValue: "2" },
    { key: "randomiseTarget", label: "Randomise target", type: "checkbox", defaultValue: false },
    { key: "randomisePct", label: "Randomisation (%)", type: "number", defaultValue: "10" },
    { key: "isActive", label: "Active", type: "checkbox", defaultValue: true },
  ],
  themes: [
    { key: "slug", label: "Slug" }, { key: "monthKey", label: "Month (YYYY-MM)" },
    { key: "title", label: "Title" }, { key: "description", label: "Description", type: "textarea" },
    { key: "submissionsOpen", label: "Submissions open", type: "checkbox", defaultValue: true },
  ],
  orders: [
    { key: "fulfillmentStatus", label: "Fulfillment status", type: "select", options: ["unfulfilled", "processing", "shipped", "completed", "cancelled"] },
    { key: "modificationNotes", label: "Fulfillment notes", type: "textarea" },
  ],
  quotes: [{ key: "status", label: "Status", type: "select", options: ["pending", "contacted", "quoted", "accepted", "completed", "cancelled"] }],
  gallery: [
    { key: "status", label: "Moderation status", type: "select", options: ["pending", "published", "rejected"] },
    { key: "featured", label: "Featured", type: "checkbox" },
    { key: "title", label: "Title" },
    { key: "description", label: "Description", type: "textarea" },
    { key: "tools", label: "Tools" },
    { key: "tags", label: "Tags (comma separated)" },
  ],
  team: [
    { key: "email", label: "Account email", createOnly: true },
    { key: "role", label: "Sub-admin role", type: "select", options: ["operations", "content"], defaultValue: "operations" },
  ],
};

const columns: Record<Resource, string[]> = {
  orders: ["customerEmail", "productTitle", "quantity", "totalKobo", "status", "fulfillmentStatus", "createdAt"],
  transactions: ["customerEmail", "productTitle", "totalKobo", "paystackReference", "paymentChannel", "paidAt", "status"],
  quotes: ["customerEmail", "productTitle", "quantity", "request", "status", "createdAt"],
  products: ["title", "slug", "category", "published", "updatedAt"],
  challenges: ["title", "mode", "difficulty", "material", "targetMassG", "calibrated", "isActive"],
  themes: ["title", "monthKey", "slug", "submissionsOpen"],
  gallery: ["title", "creatorName", "themeTitle", "status", "featured", "createdAt"],
  attempts: ["challengeTitle", "displayName", "status", "reviewStatus", "chunkCount", "elapsedMs"],
  team: ["name", "email", "role", "createdAt"],
};

const pretty = (key: string) => key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).replace(/^./, (letter) => letter.toUpperCase());
const formatValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value instanceof Date) return value.toLocaleString();
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};
const formatDate = (value: unknown) =>
  typeof value === "string" && value
    ? new Date(value).toLocaleString("en-GB", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short",
      })
    : "—";
const rowId = (row: Row) => String(row.id ?? row.userId ?? "");

export default function AdminDashboard({ actor }: { actor: AdminActor }) {
  const visible = useMemo(() => resources.filter((item) => item.roles.includes(actor.role)), [actor.role]);
  const [resource, setResource] = useState<Resource>(visible[0]?.id ?? "orders");
  const [rows, setRows] = useState<Row[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [inspecting, setInspecting] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [themeThumbnailFile, setThemeThumbnailFile] = useState<File | null>(null);
  const [challengeDrawingFile, setChallengeDrawingFile] = useState<File | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [calibratingId, setCalibratingId] = useState<string | null>(null);
  const [rotatingWeekly, setRotatingWeekly] = useState(false);

  async function calibrateChallengeStl(row: Row, file: File) {
    const id = rowId(row);
    setCalibratingId(id);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`/api/admin/challenges/${id}/calibrate`, {
        method: "POST",
        body: formData,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Could not calibrate from reference STL.");
      setNotice(`Calibrated "${String(row.title)}" → ${payload.targetMassG} g (${payload.volumeCm3} cm³).`);
      setReloadCount((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not calibrate from reference STL.");
    } finally {
      setCalibratingId(null);
    }
  }

  async function rotateWeeklyNow() {
    setRotatingWeekly(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/cron/rotate-weekly-challenges", { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Could not rotate weekly challenges.");
      setNotice(
        `Weekly rotation (${payload.weekKey}): Standard=${payload.scheduled?.standard ?? "none (calibrate pool)"}, Difficult=${payload.scheduled?.difficult ?? "none (calibrate pool)"}, released ${payload.releasedMonthlyAwards ?? 0} monthly awards.`,
      );
      setReloadCount((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rotate weekly challenges.");
    } finally {
      setRotatingWeekly(false);
    }
  }

  const current = resources.find((item) => item.id === resource)!;
  const editableFields = (fields[resource] ?? []).filter((field) => !field.createOnly || !editing);
  const canCreate = ["products", "challenges", "themes", "team"].includes(resource);
  const canDelete = ["products", "challenges", "themes", "gallery", "orders", "quotes", "team"].includes(resource);
  const createLabel = resource === "team" ? "Add sub-admin" : `Create ${current.label.replace(/s$/, "")}`;

  const requestKey = `${resource}:${page}:${reloadCount}`;
  const paginated = resource === "gallery" || resource === "attempts";
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch(`/api/admin/${resource}?page=${page}`, { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Could not load this section.");
        if (active) {
          setRows(payload as Row[]);
          const count = Number(response.headers.get("X-Total-Count") ?? 0);
          const size = Number(response.headers.get("X-Page-Size") ?? 20);
          setTotal(count);
          setPageSize(size);
          // Deleting the last row of the last page moves back one page.
          const last = Math.max(1, Math.ceil(count / size));
          if (page > last) setPage(last);
          setError("");
        }
      } catch (err) {
        if (active) {
          setRows([]);
          setTotal(0);
          setError(err instanceof Error ? err.message : "Could not load this section.");
        }
      } finally {
        if (active) setLoadedKey(requestKey);
      }
    })();
    return () => {
      active = false;
    };
  }, [resource, page, requestKey]);

  function startCreate() {
    const initial: Record<string, string | boolean> = {};
    for (const field of fields[resource] ?? []) initial[field.key] = field.defaultValue ?? "";
    if (resource === "themes") initial.monthKey = new Date().toISOString().slice(0, 7);
    setEditing(null);
    setForm(initial);
    setThemeThumbnailFile(null);
    setChallengeDrawingFile(null);
    setError("");
  }

  function startEdit(row: Row) {
    const values: Record<string, string | boolean> = {};
    for (const field of fields[resource] ?? []) {
      if (field.createOnly) continue;
      const value = row[field.key];
      values[field.key] = typeof value === "boolean"
        ? value
        : Array.isArray(value)
          ? value.join(", ")
          : value == null
            ? ""
            : String(value);
    }
    setEditing(row);
    setForm(values);
    setThemeThumbnailFile(null);
    setChallengeDrawingFile(null);
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const id = editing ? rowId(editing) : "";
      let requestBody: Record<string, unknown> = resource === "gallery" && typeof form.tags === "string"
        ? { ...form, tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean) }
        : form;
      if (resource === "challenges") {
        if (!editing && !challengeDrawingFile) {
          throw new Error("Choose an orthographic SVG for this challenge.");
        }
        if (challengeDrawingFile) {
          const uploadRequest = await fetch("/api/admin/challenge-drawing", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileName: challengeDrawingFile.name,
              size: challengeDrawingFile.size,
            }),
          });
          const upload = await uploadRequest.json().catch(() => ({}));
          if (!uploadRequest.ok) {
            throw new Error(upload.error ?? "Could not prepare the SVG upload.");
          }
          const svgUpload = await fetch(upload.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": upload.contentType },
            body: challengeDrawingFile,
          });
          if (!svgUpload.ok) throw new Error("Could not upload the challenge SVG.");
          requestBody = { ...requestBody, drawingSvgKey: upload.key };
        }
      }
      if (resource === "themes") {
        if (!editing && !themeThumbnailFile) {
          throw new Error("Choose a thumbnail image for the theme.");
        }
        if (themeThumbnailFile) {
          const uploadRequest = await fetch("/api/admin/theme-thumbnail", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contentType: themeThumbnailFile.type,
              size: themeThumbnailFile.size,
            }),
          });
          const upload = await uploadRequest.json().catch(() => ({}));
          if (!uploadRequest.ok) {
            throw new Error(upload.error ?? "Could not prepare the theme thumbnail upload.");
          }
          const imageUpload = await fetch(upload.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": upload.contentType },
            body: themeThumbnailFile,
          });
          if (!imageUpload.ok) throw new Error("Could not upload the theme thumbnail.");
          requestBody = { ...requestBody, thumbnailKey: upload.key };
        }
      }
      const response = await fetch(`/api/admin/${resource}${id ? `/${id}` : ""}`, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not save this record.");
      setEditing(null);
      setNotice(`${current.label} saved.`);
      setReloadCount((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this record.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: Row) {
    const confirmation = resource === "themes"
      ? `Permanently delete “${String(row.title ?? "this theme")}" and all of its gallery submissions? Uploaded images and models will also be removed.`
      : resource === "challenges"
        ? `Permanently delete “${String(row.title ?? "this challenge")}" and its attempt history, including recorded videos?`
        : resource === "gallery"
          ? `Permanently delete “${String(row.title ?? "this submission")}" and its uploaded files?`
          : `Delete or archive this ${current.label.toLowerCase()} record?`;
    if (!window.confirm(confirmation)) return;
    setError("");
    try {
      const response = await fetch(`/api/admin/${resource}/${rowId(row)}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Could not remove this record.");
      if (inspecting && rowId(inspecting) === rowId(row)) setInspecting(null);
      const notice = resource === "themes"
        ? "Theme and its submissions deleted."
        : resource === "challenges"
          ? "Challenge and its attempts deleted."
          : resource === "gallery"
            ? "Gallery submission deleted."
            : `${current.label} updated.`;
      setNotice(notice);
      setReloadCount((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove this record.");
    }
  }

  async function moderateGallery(row: Row, patch: { status?: "pending" | "published" | "rejected"; featured?: boolean }) {
    setError("");
    try {
      const response = await fetch(`/api/admin/gallery/${rowId(row)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Could not update submission.");
      if (inspecting && rowId(inspecting) === rowId(row)) {
        setInspecting((prev) => (prev ? { ...prev, ...patch } : null));
      }
      setNotice("Gallery submission updated.");
      setReloadCount((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update submission.");
    }
  }

  async function reviewAttempt(row: Row, reviewStatus: "none" | "approved" | "rejected") {
    setError("");
    try {
      const response = await fetch(`/api/admin/attempts/${rowId(row)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewStatus }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Could not save the review.");
      setNotice(`Video review ${reviewStatus}.`);
      setReloadCount((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the review.");
    }
  }

  function selectResource(id: Resource) {
    setResource(id);
    setPage(1);
    setEditing(null);
    setInspecting(null);
    setForm({});
    setError("");
    setNotice("");
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-500">Axion Labs</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Admin console</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-sm font-semibold">{actor.name}</span>
              <span className="text-xs capitalize text-slate-500 dark:text-slate-400">
                {actor.role === "admin" ? "Full admin" : `${actor.role} sub-admin`}
              </span>
            </span>
            <Link href="/" className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700">
              Back to site
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="h-fit rounded-3xl bg-white p-3 shadow-sm dark:bg-slate-900">
          {(["Operations", "Content", "Admin"] as const).map((group) => {
            const groupResources = visible.filter((item) => item.group === group);
            if (!groupResources.length) return null;
            return (
              <div key={group} className="mb-4 last:mb-0">
                <p className="px-3 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">{group}</p>
                <nav aria-label={`${group} sections`} className="space-y-1">
                  {groupResources.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => selectResource(item.id)}
                      className={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                        resource === item.id
                          ? "bg-orange-500 text-white"
                          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>
              </div>
            );
          })}
        </aside>

        <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-6 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-500">{current.group}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">{current.label}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{current.description}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setReloadCount((value) => value + 1)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700">
                Refresh
              </button>
              {resource === "challenges" && (
                <button
                  onClick={() => void rotateWeeklyNow()}
                  disabled={rotatingWeekly}
                  className="rounded-full border border-orange-300 px-4 py-2 text-xs font-semibold text-orange-600 hover:bg-orange-50 disabled:opacity-50 dark:border-orange-700 dark:text-orange-400 dark:hover:bg-orange-950/40"
                >
                  {rotatingWeekly ? "Checking…" : "Check / rotate schedule"}
                </button>
              )}
              {canCreate && (
                <button onClick={startCreate} className="rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600">
                  {createLabel}
                </button>
              )}
            </div>
          </div>

          {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">{notice}</p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">{error}</p>}
          {resource === "challenges" && (
            <ChallengeSchedulePanel onUpdated={() => setReloadCount((value) => value + 1)} />
          )}


          {(editing || (canCreate && form && !editing && Object.keys(form).length > 0)) && fields[resource] && (
            <form onSubmit={save} className="mt-5 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/10">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-semibold">{editing ? "Edit record" : "New record"}</h3>
                <button type="button" onClick={() => { setEditing(null); setForm({}); }} className="text-xs font-semibold text-slate-500">Close</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {editableFields.map((field) => (
                  <label key={field.key} className={`block ${field.type === "textarea" ? "sm:col-span-2" : ""}`}>
                    {field.type === "checkbox" ? (
                      <span className="flex min-h-10 items-center gap-2 text-sm font-medium">
                        <input type="checkbox" checked={Boolean(form[field.key])} onChange={(event) => setForm((value) => ({ ...value, [field.key]: event.target.checked }))} />
                        {field.label}
                      </span>
                    ) : (
                      <>
                        <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">{field.label}</span>
                        {field.type === "textarea" ? (
                          <textarea rows={3} value={String(form[field.key] ?? "")} onChange={(event) => setForm((value) => ({ ...value, [field.key]: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-orange-400 dark:border-slate-700 dark:bg-slate-950" />
                        ) : field.type === "select" ? (
                          <select value={String(form[field.key] ?? "")} onChange={(event) => setForm((value) => ({ ...value, [field.key]: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 dark:border-slate-700 dark:bg-slate-950">
                            {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        ) : (
                          <input type={field.type === "number" ? "number" : "text"} step={field.type === "number" ? "any" : undefined} value={String(form[field.key] ?? "")} onChange={(event) => setForm((value) => ({ ...value, [field.key]: event.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 dark:border-slate-700 dark:bg-slate-950" />
                        )}
                      </>
                    )}
                  </label>
                ))}
              </div>
              {resource === "themes" && (
                <label className="mt-4 block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Theme thumbnail {editing ? "(optional replacement)" : "(required)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required={!editing && !themeThumbnailFile}
                    onChange={(event) => setThemeThumbnailFile(event.target.files?.[0] ?? null)}
                    className="block w-full text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-500">
                    JPEG, PNG or WebP, up to 5 MB. Leave empty when editing to keep the current thumbnail.
                    {editing && editing.thumbnailKey ? " A thumbnail is already saved." : ""}
                  </span>
                </label>
              )}
              {resource === "challenges" && (
                <label className="mt-4 block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Orthographic drawing SVG {editing ? "(optional replacement)" : "(required)"}
                  </span>
                  <input
                    type="file"
                    accept=".svg,image/svg+xml"
                    required={!editing && !challengeDrawingFile}
                    onChange={(event) => setChallengeDrawingFile(event.target.files?.[0] ?? null)}
                    className="block w-full text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-500">
                    Upload the orthographic views for the model as an SVG (up to 2 MB).
                    Leave empty when editing to keep the current drawing.
                    {editing && editing.drawingSvgKey ? " A drawing is already saved." : ""}
                  </span>
                </label>
              )}
              <div className="mt-4 flex justify-end">
                <button disabled={saving} className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-orange-500">
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          )}

          {resource === "gallery" && inspecting && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold">{formatValue(inspecting.title)}</h3>
                  <p className="text-xs text-slate-500">
                    by {formatValue(inspecting.creatorName)} ({formatValue(inspecting.customerEmail)}) · {formatValue(inspecting.themeTitle)}
                  </p>
                </div>
                <button type="button" onClick={() => setInspecting(null)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                  Close preview
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                <SubmissionViewer
                  title={String(inspecting.title ?? "Submission")}
                  imageUrls={(inspecting.imageUrls as string[]) ?? []}
                  modelUrl={(inspecting.modelUrl as string | null) ?? null}
                  modelFormat={(inspecting.modelFormat as "stl" | "glb" | null) ?? null}
                />
                <div className="space-y-4 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <Badge value={inspecting.status} />
                    {Boolean(inspecting.featured) && (
                      <span className="rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-bold text-white">Featured</span>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-slate-600 dark:text-slate-300">{formatValue(inspecting.description)}</p>
                  <Detail label="Submitted" value={formatDate(inspecting.createdAt)} />
                  <Detail label="Tools" value={inspecting.tools} />
                  <Detail label="Tags" value={Array.isArray(inspecting.tags) ? inspecting.tags.join(", ") : inspecting.tags} />

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button onClick={() => void moderateGallery(inspecting, { status: "published" })} className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                      Approve &amp; Publish
                    </button>
                    <button onClick={() => void moderateGallery(inspecting, { status: "rejected" })} className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700">
                      Reject
                    </button>
                    <button onClick={() => void moderateGallery(inspecting, { featured: !Boolean(inspecting.featured) })} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700">
                      {Boolean(inspecting.featured) ? "Unfeature" : "Feature"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="mt-6 h-52 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
          ) : resource === "attempts" ? (
            <div className="mt-6 space-y-4">
              {rows.length === 0 && <Empty label="No verified attempts are waiting in the review list." />}
              {rows.map((row) => (
                <article key={rowId(row)} className="grid gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800 lg:grid-cols-[minmax(0,1fr)_minmax(260px,380px)]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{formatValue(row.challengeTitle)}</h3>
                      <Badge value={row.reviewStatus} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {formatValue(row.displayName)} · {formatValue(row.status)} · {formatValue(row.chunkCount)} video chunks
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Mass: {formatValue(row.submittedMassG)} g of {formatValue(row.targetMassG)} g · elapsed {formatValue(row.elapsedMs)} ms
                    </p>
                    <p className="mt-2 text-xs text-slate-500">Flags: {formatValue(row.flags)}</p>
                    {Number(row.chunkCount) > 0 && (
                      <video controls preload="none" src={`/api/admin/attempts/${rowId(row)}/video`} className="mt-4 aspect-video w-full max-w-2xl rounded-xl bg-black" />
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => void reviewAttempt(row, "approved")} className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Approve video</button>
                      <button onClick={() => void reviewAttempt(row, "rejected")} className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white">Reject video</button>
                      <button onClick={() => void reviewAttempt(row, "none")} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700">Clear review</button>
                    </div>
                  </div>
                  <div className="grid content-start gap-2 text-xs text-slate-500">
                    <Detail label="Attempt" value={rowId(row)} />
                    <Detail label="Challenge" value={row.challengeSlug} />
                    <Detail label="Started" value={formatDate(row.startedAt)} />
                    <Detail label="Submitted" value={formatDate(row.submittedAt)} />
                    <Detail label="Mass error" value={row.massErrorPct ? `${formatValue(row.massErrorPct)}%` : null} />
                    <Detail label="Reviewed" value={formatDate(row.reviewedAt)} />
                  </div>
                </article>
              ))}
            </div>
          ) : resource === "gallery" ? (
            <div className="mt-6 space-y-4">
              {rows.length === 0 && <Empty label="No gallery submissions yet." />}
              {rows.map((row) => {
                const imgs = (row.imageUrls as string[]) ?? [];
                return (
                  <article key={rowId(row)} className="flex flex-col gap-4 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center dark:border-slate-800">
                    <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800">
                      {imgs[0] && <Image src={imgs[0]} alt="" fill unoptimized sizes="128px" className="object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-semibold">{formatValue(row.title)}</h3>
                        <Badge value={row.status} />
                        {Boolean(row.featured) && <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">Featured</span>}
                        {Boolean(row.modelUrl) && <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white dark:bg-slate-700">3D</span>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        by {formatValue(row.creatorName)} · {formatValue(row.themeTitle)} · {imgs.length} image{imgs.length === 1 ? "" : "s"}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Submitted {formatDate(row.createdAt)}
                        {row.publishedAt ? ` · Published ${formatDate(row.publishedAt)}` : ""}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button onClick={() => setInspecting(row)} className="rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white dark:bg-orange-500">
                          Inspect
                        </button>
                        {row.status !== "published" && (
                          <button onClick={() => void moderateGallery(row, { status: "published" })} className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white">
                            Publish
                          </button>
                        )}
                        {row.status !== "rejected" && (
                          <button onClick={() => void moderateGallery(row, { status: "rejected" })} className="rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-600 dark:border-rose-900">
                            Reject
                          </button>
                        )}
                        <button onClick={() => startEdit(row)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">Edit</button>
                        <button onClick={() => void remove(row)} className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:border-rose-900">Delete</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              {rows.length === 0 ? (
                <Empty label="No records yet." />
              ) : (
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-950">
                      {columns[resource].map((key) => <th key={key} className="px-4 py-3 font-bold">{pretty(key)}</th>)}
                      <th className="px-4 py-3 font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={rowId(row)} className="border-t border-slate-100 align-top dark:border-slate-800">
                        {columns[resource].map((key) => (
                          <td key={key} className="max-w-64 px-4 py-3 text-slate-700 dark:text-slate-300">
                            <span className="block max-w-64 truncate" title={formatValue(row[key])}>{formatValue(row[key])}</span>
                          </td>
                        ))}
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            {resource === "challenges" && (
                              <label className="cursor-pointer rounded-full border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40">
                                {calibratingId === rowId(row) ? "Calibrating…" : "Calibrate STL"}
                                <input
                                  type="file"
                                  accept=".stl"
                                  className="hidden"
                                  disabled={calibratingId === rowId(row)}
                                  onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) void calibrateChallengeStl(row, file);
                                    event.target.value = "";
                                  }}
                                />
                              </label>
                            )}
                            {fields[resource] && <button onClick={() => startEdit(row)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">Edit</button>}
                            {canDelete && (
                              <button onClick={() => void remove(row)} className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:border-rose-900">
                                {resource === "products" ? "Archive" : resource === "orders" ? "Cancel" : "Delete"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
          {paginated && !loading && total > 0 && (
            <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-slate-500">Page {page} of {totalPages} · {total} total</p>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => { setPage(page - 1); setInspecting(null); }} className="rounded-full border border-slate-200 px-4 py-2 font-semibold disabled:opacity-40 dark:border-slate-700">Previous</button>
                <button type="button" disabled={page >= totalPages} onClick={() => { setPage(page + 1); setInspecting(null); }} className="rounded-full border border-slate-200 px-4 py-2 font-semibold disabled:opacity-40 dark:border-slate-700">Next</button>
              </div>
            </nav>
          )}
          {resource === "transactions" && (
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Payment records are kept read-only because the Paystack webhook is the source of truth. Update order fulfillment from the Orders section.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

function Empty({ label }: { label: string }) { return <p className="px-5 py-12 text-center text-sm text-slate-500">{label}</p>; }
function Badge({ value }: { value: unknown }) { return <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">{formatValue(value)}</span>; }
function Detail({ label, value }: { label: string; value: unknown }) { return <p><span className="font-semibold text-slate-700 dark:text-slate-300">{label}: </span>{formatValue(value)}</p>; }
