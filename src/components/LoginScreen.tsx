"use client";

import { ShieldAlert } from "lucide-react";
import { useCallback, useState } from "react";
import { useApp } from "@/lib/store";
import { GoogleButton } from "./GoogleButton";
import { Button } from "./ui";

export function ForbiddenScreen({ email, message, onBack }: { email: string | null; message: string; onBack(): void }) {
  return (
    <div className="w-full max-w-sm rounded-xl border border-line bg-panel p-6">
      <div className="flex items-center gap-2 text-danger">
        <ShieldAlert className="h-5 w-5" />
        <h1 className="text-base font-semibold">Kein Zugriff (403)</h1>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-dim">{message}</p>
      {email && <p className="mt-2 break-all text-sm text-fg">{email}</p>}
      <p className="mt-3 text-sm text-dim">Dieses Panel ist nur für den freigeschalteten Admin-Account.</p>
      <Button className="mt-5 w-full" onClick={onBack}>
        Mit anderem Account anmelden
      </Button>
    </div>
  );
}

export function LoginScreen() {
  const { config } = useApp();
  const [forbidden, setForbidden] = useState<{ email: string | null; message: string } | null>(null);
  const onForbidden = useCallback((email: string | null, message: string) => setForbidden({ email, message }), []);
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      {forbidden ? (
        <ForbiddenScreen {...forbidden} onBack={() => setForbidden(null)} />
      ) : (
        <div className="w-full max-w-sm rounded-xl border border-line bg-panel p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${base}/icon.svg`} alt="" className="h-10 w-10 rounded-lg" />
          <h1 className="mt-4 text-lg font-semibold">Anmelden</h1>
          <p className="mt-1 text-sm text-dim">Network Admin-Panel. Zugriff nur mit dem freigeschalteten Google-Account.</p>
          <div className="mt-6 flex justify-center">
            <GoogleButton onForbidden={onForbidden} />
          </div>
          <p className="mt-6 border-t border-line pt-3 text-xs text-dim">
            {config?.publicUrl} · v{config?.version}
          </p>
        </div>
      )}
    </main>
  );
}
