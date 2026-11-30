"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import Panel from "../shared/Panel";

export default function SecuritySettings() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePassword() {
    setMessage("");
    if (newPassword.length < 8)
      return setMessage("Use at least 8 characters for your new password.");
    if (newPassword !== confirmPassword)
      return setMessage("The new passwords do not match.");
    setBusy(true);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error)
        throw new Error(result.error.message || "Password update failed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Password changed successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to change password.",
      );
    } finally {
      setBusy(false);
    }
  }

  const fields = [
    {
      label: "Current password",
      value: currentPassword,
      set: setCurrentPassword,
      autoComplete: "current-password",
    },
    {
      label: "New password",
      value: newPassword,
      set: setNewPassword,
      autoComplete: "new-password",
    },
    {
      label: "Confirm new password",
      value: confirmPassword,
      set: setConfirmPassword,
      autoComplete: "new-password",
    },
  ] as const;

  return (
    <Panel
      title="Password & security"
      description="Change your password. Other active sessions will be revoked."
    >
      <div className="grid max-w-xl gap-4">
        {fields.map((field) => (
          <label
            key={field.label}
            className="text-xs font-semibold text-slate-500"
          >
            {field.label}
            <input
              type="password"
              autoComplete={field.autoComplete}
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
              className="mt-2 h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm font-normal text-slate-900 outline-none focus:border-orange-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={changePassword}
            disabled={
              busy || !currentPassword || !newPassword || !confirmPassword
            }
            className="min-h-11 w-fit rounded-full bg-orange-500 px-5 py-3 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            {busy ? "Updating..." : "Change password"}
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
