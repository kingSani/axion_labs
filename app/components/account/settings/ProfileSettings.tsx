"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import type { AccountUser } from "../types";
import Panel from "../shared/Panel";

export default function ProfileSettings({ user }: { user: AccountUser }) {
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.updateUser({ name });
      if (result.error)
        throw new Error(result.error.message || "Profile update failed");
      setMessage("Profile updated.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Profile information"
      description="Update the name associated with your account."
    >
      <div className="max-w-xl">
        <label className="block text-xs font-semibold text-slate-500">
          Full name
        </label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-2 h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-orange-500 dark:border-slate-700 dark:bg-slate-950"
        />
        <label className="mt-5 block text-xs font-semibold text-slate-500">
          Email address
        </label>
        <input
          value={user.email}
          readOnly
          className="mt-2 h-12 w-full cursor-not-allowed rounded-2xl border border-slate-200 bg-slate-100 px-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800"
        />
        <p className="mt-2 text-xs text-slate-400">
          Email changes are not enabled here because they require a verified
          email-change flow.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={busy || !name.trim() || name === user.name}
            className="min-h-11 rounded-full bg-orange-500 px-5 py-3 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save changes"}
          </button>
          {message && (
            <p role="status" className="text-xs text-slate-500">
              {message}
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}
