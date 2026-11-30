"use client";

import { THEMES, type ThemeId } from "@canvas/index";
import { Check } from "lucide-react";
import { cx } from "./ui";

export function ThemePicker({ value, onChange }: { value: ThemeId; onChange(id: ThemeId): void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Akzentfarbe">
      {THEMES.map((theme) => {
        const active = value === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(theme.id)}
            className={cx("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors", active ? "border-fg/40 bg-fg/5 text-fg" : "border-line text-dim hover:text-fg")}
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full" style={{ background: theme.colors.accent }}>
              {active && <Check className="h-3 w-3 text-white" />}
            </span>
            {theme.name}
          </button>
        );
      })}
    </div>
  );
}
