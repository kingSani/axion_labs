import { PackageOpen } from "lucide-react";

export default function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-14 text-center dark:border-slate-700"><PackageOpen className="mx-auto text-slate-400" size={30} /><p className="mt-4 font-semibold">{title}</p><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p></div>;
}
