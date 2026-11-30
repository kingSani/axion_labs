import type { ReactNode } from "react";

export default function Panel({ title, description, children, action }: {
  title: string; description?: string; children: ReactNode; action?: ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold tracking-tight">{title}</h2>{description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}
