import { useEffect, useRef, type RefObject } from "react";

import { useSettings } from "@/lib/empire/settings";

/**
 * Starfield background for the Home page. Fills its positioned parent and sits behind the content.
 * three.js is loaded on demand so other pages never pay for it, and it is only ever created in the
 * browser. With reduced motion or the app's animations setting off it renders one still frame.
 */
export function Starfield({ scrollRef }: { scrollRef: RefObject<HTMLElement | null> }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { settings } = useSettings();

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const still =
      !settings.animations || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    void import("@/lib/starfield")
      .then((m) => {
        if (cancelled) return;
        dispose = m.createStarfield({ canvas, host, scrollEl: scrollRef.current, still });
      })
      .catch(() => {
        // WebGL unavailable: the plain dark background stays.
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [settings.animations, scrollRef]);

  return (
    <div ref={hostRef} aria-hidden className="pointer-events-none absolute inset-0 bg-background">
      <canvas ref={canvasRef} className="block size-full" />
    </div>
  );
}
