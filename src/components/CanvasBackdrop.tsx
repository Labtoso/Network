"use client";

import { createThreadlines, type ThemeId, type ThreadlinesHandle } from "@canvas/index";
import { useEffect, useRef } from "react";

/** Optionaler animierter Hintergrund. Nur aktiv, wenn er in den Settings eingeschaltet ist. */
export function CanvasBackdrop({ theme, intensity }: { theme: ThemeId; intensity: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<ThreadlinesHandle | null>(null);
  const enabled = intensity > 0;

  useEffect(() => {
    if (!enabled || !ref.current) return;
    handle.current = createThreadlines(ref.current, theme, intensity);
    return () => {
      handle.current?.destroy();
      handle.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  useEffect(() => handle.current?.setTheme(theme), [theme]);
  useEffect(() => handle.current?.setIntensity(intensity), [intensity]);

  if (!enabled) return null;
  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 opacity-40" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-bg/80" />
    </>
  );
}
