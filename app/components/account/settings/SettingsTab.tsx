"use client";

import type { AccountUser } from "../types";
import ProfileSettings from "./ProfileSettings";
import SecuritySettings from "./SecuritySettings";
import AppearanceSettings from "./AppearanceSettings";
import DeleteAccount from "./DeleteAccount";

export default function SettingsTab({ user }: { user: AccountUser }) {
  return (
    <div className="space-y-5 sm:space-y-6">
      <ProfileSettings user={user} />
      <SecuritySettings />
      <AppearanceSettings />
      <DeleteAccount />
    </div>
  );
}
