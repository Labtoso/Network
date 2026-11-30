"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Github, Globe, Palette, Server, ShieldCheck, UserCheck, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, getApiBase, setApiBase } from "@/lib/api";
import { relative } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { SettingsResponse } from "@/lib/types";
import { AdGuardForm } from "./AdGuardForm";
import { GoogleButton } from "./GoogleButton";
import { ForbiddenScreen } from "./LoginScreen";
import { ThemePicker } from "./ThemePicker";
import { Button, Input, Toggle, cx } from "./ui";

const STEPS = [
  { id: "theme", label: "Theme", icon: Palette },
  { id: "backend", label: "Backend", icon: Server },
  { id: "login", label: "Login", icon: ShieldCheck },
  { id: "adguard", label: "AdGuard", icon: Globe },
  { id: "admin", label: "Admin", icon: UserCheck },
  { id: "pages", label: "Pages", icon: Github },
] as const;

export function SetupWizard({ onDone }: { onDone?(): void }) {
  const { theme, setTheme, intensity, setIntensity, config, configError, reloadConfig, session, run } = useApp();
  const [step, setStep] = useState(0);
  const [apiInput, setApiInput] = useState("");
  const [testing, setTesting] = useState(false);
  const [adguardSaved, setAdguardSaved] = useState(false);
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [forbidden, setForbidden] = useState<{ email: string | null; message: string } | null>(null);
  const onForbidden = useCallback((email: string | null, message: string) => setForbidden({ email, message }), []);

  useEffect(() => setApiInput(getApiBase() || (typeof window !== "undefined" ? window.location.origin : "")), []);
  useEffect(() => {
    if (session && step >= 3) api<SettingsResponse>("/api/settings").then(setSettings).catch(() => undefined);
  }, [session, step]);
  useEffect(() => {
    if (settings?.adguard.url) setAdguardSaved(true);
  }, [settings]);

  const canNext = [true, Boolean(config), Boolean(session), adguardSaved, true, true][step];
  const pagesOrigin = typeof window !== "undefined" ? window.location.origin : "";

  if (forbidden) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <ForbiddenScreen {...forbidden} onBack={() => setForbidden(null)} />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-10 pt-[calc(env(safe-area-inset-top)+24px)]">
      <h1 className="text-xl font-semibold">Einrichtung</h1>
      <p className="mt-1 text-sm text-dim">Schritt {step + 1} von {STEPS.length}: {STEPS[step].label}</p>

      <ol className="mt-5 grid grid-cols-6 gap-1.5" aria-label="Fortschritt">
        {STEPS.map((s, i) => (
          <li key={s.id} title={s.label} className={cx("h-1 rounded-full", i <= step ? "bg-accent" : "bg-line")} />
        ))}
      </ol>

      <div className="mt-6 rounded-xl border border-line bg-panel p-5 sm:p-6">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-semibold">Farbe</h2>
                  <p className="mt-1 text-sm text-dim">Akzentfarbe des Panels. Lässt sich später unter Settings ändern.</p>
                </div>
                <ThemePicker value={theme} onChange={(id) => setTheme(id)} />
                <Toggle label="Animierter Hintergrund" description="Standardmäßig aus." checked={intensity > 0} onChange={(on) => setIntensity(on ? 0.5 : 0)} />
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-semibold">Backend &amp; DuckDNS</h2>
                  <p className="mt-1 text-sm text-dim">
                    Das Panel ist eine statische Seite. Alle Daten kommen vom Backend auf deinem Proxmox-LXC, erreichbar über deine DuckDNS-Domain mit HTTPS von Caddy.
                  </p>
                </div>
                <Input label="Backend-URL" value={apiInput} onChange={(e) => setApiInput(e.target.value)} placeholder="https://labtoso.duckdns.org" inputMode="url" hint="Leer lassen, wenn das Panel direkt vom Backend ausgeliefert wird." />
                <Button
                  variant="primary"
                  loading={testing}
                  onClick={async () => {
                    setTesting(true);
                    setApiBase(apiInput === window.location.origin ? "" : apiInput);
                    await reloadConfig();
                    setTesting(false);
                  }}
                >
                  Verbindung testen
                </Button>
                <div className="space-y-2 rounded-xl border border-line bg-bg p-3 text-sm">
                  {config ? (
                    <>
                      <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-ok" /> Backend v{config.version} erreichbar unter <span className="font-mono text-fg">{config.publicUrl}</span></p>
                      <p className="flex items-center gap-2">
                        {config.duckdns.ok ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <XCircle className="h-4 w-4 text-warn" />}
                        DuckDNS {config.duckdns.domain ?? "nicht konfiguriert"}: {config.duckdns.ok ? `synchron (${relative(config.duckdns.checkedAt)})` : "noch kein erfolgreiches Update"}
                      </p>
                    </>
                  ) : (
                    <p className="flex items-start gap-2 text-danger"><XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {configError ?? "Noch nicht getestet."}</p>
                  )}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5 text-center">
                <div className="text-left">
                  <h2 className="text-base font-semibold">Anmeldung</h2>
                  <p className="mt-1 text-sm text-dim">Ab hier braucht jede Einstellung den Admin-Login. Das Backend prüft das Google-Token kryptografisch.</p>
                </div>
                {session ? (
                  <p className="flex items-center justify-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-ok" /> Angemeldet als <span className="font-mono text-fg">{session.email}</span></p>
                ) : (
                  <GoogleButton onForbidden={onForbidden} onSuccess={() => setStep(3)} />
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-semibold">AdGuard Home verbinden</h2>
                  <p className="mt-1 text-sm text-dim">Lokale Adresse deiner AdGuard-Instanz. Für den Roaming-Schutz muss AdGuard unverschlüsseltes DoH annehmen (der Test zeigt es an).</p>
                </div>
                <AdGuardForm onSaved={() => setAdguardSaved(true)} />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-semibold">Admin-Whitelist</h2>
                  <p className="mt-1 text-sm text-dim">Nur diese Google-Accounts kommen ins Panel. Jeder andere Account bekommt 403 Forbidden.</p>
                </div>
                <ul className="space-y-2">
                  {(settings?.allowedEmails ?? []).map((email) => (
                    <li key={email} className="flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2.5 font-mono text-sm">
                      <UserCheck className="h-4 w-4 text-dim" /> {email}
                    </li>
                  ))}
                </ul>
                <p className="text-xs leading-relaxed text-dim">
                  Die Liste steht bewusst nur in der Server-Konfiguration (<code className="text-fg">ALLOWED_EMAIL</code> in <code className="text-fg">/opt/network/.env</code>), damit sie sich nicht über das Web ändern lässt. Aendern mit <code className="text-fg">./manage.sh setup</code>.
                </p>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4 text-sm leading-relaxed">
                <h2 className="text-base font-semibold">So hängen GitHub Pages und Backend zusammen</h2>
                <ol className="list-decimal space-y-2 pl-5 text-dim">
                  <li><span className="text-fg">GitHub Pages</span> liefert nur die statischen Dateien aus <code>out/</code> (HTML, JS, CSS). Dort liegen keine Daten und keine Geheimnisse.</li>
                  <li>Der Browser ruft die API auf <span className="font-mono text-fg">{config?.publicUrl}</span> auf. Caddy terminiert HTTPS (Let&apos;s Encrypt per DuckDNS DNS-01) und leitet an das Node-Backend weiter.</li>
                  <li>Das Backend erlaubt per CORS nur diese Herkünfte: <span className="font-mono text-fg">{settings?.corsOrigins.join(", ")}</span>. Aktuelle Seite: <span className="font-mono text-fg">{pagesOrigin}</span>.</li>
                  <li>Login: Google-Button → ID-Token → Backend prüft Signatur + E-Mail → eigenes JWT als Bearer-Token. Keine Cross-Site-Cookies, damit es auch in Safari funktioniert.</li>
                  <li>In der Google Cloud Console müssen beide Herkünfte als &quot;Autorisierte JavaScript-Quellen&quot; eingetragen sein.</li>
                  <li>Fällt DuckDNS aus, ist das Panel über Tailscale erreichbar: <span className="font-mono text-fg">http://&lt;tailscale-ip&gt;</span>.</li>
                </ol>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          Zurück
        </Button>
        {step < STEPS.length - 1 ? (
          <Button variant="primary" disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
            Weiter <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={async () => {
              const ok = await run(() => api("/api/setup/complete", { body: {} }), "Einrichtung abgeschlossen");
              if (ok) {
                setTheme(theme, true);
                await reloadConfig();
                onDone?.();
              }
            }}
          >
            Fertig <CheckCircle2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    </main>
  );
}
