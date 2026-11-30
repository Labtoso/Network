"use client";

import { LayoutDashboard, ListFilter, Paintbrush, Settings as SettingsIcon, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import { Dashboard } from "./Dashboard";
import { Devices } from "./Devices";
import { Rules } from "./Rules";
import { SettingsView } from "./Settings";
import { SetupWizard } from "./SetupWizard";
import { Studio } from "./Studio";
import { cx } from "./ui";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "devices", label: "Geräte", icon: Smartphone },
  { id: "rules", label: "Regeln", icon: ListFilter },
  { id: "studio", label: "Studio", icon: Paintbrush },
  { id: "settings", label: "Settings", icon: SettingsIcon },
] as const;

type TabId = (typeof TABS)[number]["id"];

function readHash(): TabId {
  const hash = typeof window === "undefined" ? "" : window.location.hash.replace("#", "");
  return (TABS.find((tab) => tab.id === hash)?.id ?? "dashboard") as TabId;
}

export function Shell() {
  const { session } = useApp();
  const [tab, setTab] = useState<TabId>("dashboard");
  const [wizard, setWizard] = useState(false);

  useEffect(() => {
    setTab(readHash());
    const onHash = () => setTab(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = (id: TabId) => {
    window.history.replaceState(null, "", `#${id}`);
    setTab(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (wizard) return <SetupWizard onDone={() => setWizard(false)} />;

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-panel md:flex">
        <div className="flex h-14 items-center gap-2 border-b border-line px-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icon.svg`} alt="" className="h-6 w-6 rounded-md" />
          <span className="text-sm font-semibold">Network</span>
        </div>
        <nav className="flex-1 space-y-0.5 p-2" aria-label="Hauptnavigation">
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                aria-current={active ? "page" : undefined}
                className={cx("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors", active ? "bg-fg/10 text-fg" : "text-dim hover:bg-fg/5 hover:text-fg")}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
        {session && <p className="truncate border-t border-line px-4 py-3 text-xs text-dim">{session.email}</p>}
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/95 pt-[env(safe-area-inset-top)] md:hidden">
          <div className="flex h-12 items-center gap-2 px-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icon.svg`} alt="" className="h-6 w-6 rounded-md" />
            <span className="text-sm font-semibold">Network</span>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-[calc(env(safe-area-inset-bottom)+84px)] pt-5 md:px-8 md:pb-10 md:pt-8">
          {tab === "dashboard" && <Dashboard onNavigate={go} />}
          {tab === "devices" && <Devices />}
          {tab === "rules" && <Rules />}
          {tab === "studio" && <Studio />}
          {tab === "settings" && <SettingsView onOpenWizard={() => setWizard(true)} />}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Hauptnavigation">
        <div className="flex">
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                aria-current={active ? "page" : undefined}
                className={cx("flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] transition-colors", active ? "text-accent" : "text-dim")}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
