"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/app/components/ThemeProvider";
import Panel from "../shared/Panel";

const options = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
] as const;

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  return (
    <Panel
      title="Appearance"
      description="Choose how Axion Labs looks on this device."
    >
      <div className="grid max-w-xl gap-3 sm:grid-cols-3">
        {options.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            className={`flex min-h-12 items-center gap-3 rounded-2xl border p-4 text-sm font-semibold transition ${
              theme === id
                ? "border-orange-500 bg-orange-500/5 text-orange-600 dark:text-orange-400"
                : "border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            <Icon size={18} />
            {label}
            {theme === id && (
              <span className="ml-auto text-[10px]">Selected</span>
            )}
          </button>
        ))}
      </div>
    </Panel>
  );
}
