import { AlertTriangle } from "lucide-react";
import Panel from "../shared/Panel";

export default function DeleteAccount() {
  return <Panel title="Delete account" description="Account deletion permanently removes access to your account.">
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/20"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 shrink-0 text-rose-500" size={19} /><div><p className="text-sm font-semibold text-rose-700 dark:text-rose-300">Deletion is not enabled yet</p><p className="mt-2 text-sm leading-6 text-rose-700/80 dark:text-rose-300/80">Axion orders and quote requests currently reference the account with restrictive foreign keys. A safe deletion flow needs an explicit data-retention policy and a verified Neon Auth user-deletion operation. This section is intentionally disabled rather than pretending to delete your account.</p></div></div></div>
  </Panel>;
}
