import { useEffect, useState } from "react";
import { DEVELOPER_NAME, SOFTWARE_NAME } from "./BrandMark";

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/xer0byte-logo.png`;

const TICKS = [
  { at: 0, pct: 8, label: "Starting engine" },
  { at: 260, pct: 34, label: "Loading algorithms" },
  { at: 760, pct: 62, label: "Preparing the timeline" },
  { at: 1240, pct: 88, label: "Checking formulas" },
  { at: 1640, pct: 100, label: "Ready" },
];

const HOLD_MS = 1820;
const FADE_MS = 420;
const SEEN_KEY = "xer0byte-splash-seen";

/** The opening is shown once per browser session, not on every single reload. */
function alreadySeen(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // private mode can refuse storage; the opening simply plays again
  }
}

interface SplashProps {
  onDone?: () => void;
}

/**
 * Opening screen. The logo sits dead centre while a short, honest loading
 * sequence runs, then the whole layer fades away and the interface is revealed.
 */
export default function Splash({ onDone }: SplashProps) {
  const [skipped] = useState(() => alreadySeen());
  const [progress, setProgress] = useState(6);
  const [label, setLabel] = useState(TICKS[0].label);
  const [phase, setPhase] = useState<"hold" | "fade" | "gone">("hold");

  const finish = () => {
    markSeen();
    setPhase("gone");
    onDone?.();
  };

  useEffect(() => {
    if (skipped) {
      onDone?.();
      return;
    }
    const timers: number[] = [];
    TICKS.forEach((tick) => {
      timers.push(
        window.setTimeout(() => {
          setProgress(tick.pct);
          setLabel(tick.label);
        }, tick.at),
      );
    });
    timers.push(window.setTimeout(() => setPhase("fade"), HOLD_MS));
    timers.push(
      window.setTimeout(() => {
        markSeen();
        setPhase("gone");
        onDone?.();
      }, HOLD_MS + FADE_MS),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [onDone, skipped]);

  if (skipped || phase === "gone") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${SOFTWARE_NAME} is starting`}
      className={`fixed inset-0 z-[90] flex min-h-[100dvh] flex-col items-center justify-center bg-background px-6 transition-all duration-500 ease-out ${
        phase === "fade" ? "pointer-events-none scale-[1.02] opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <img
          src={LOGO_SRC}
          alt={`${SOFTWARE_NAME} logo`}
          className="xer0-splash-logo h-28 w-28 rounded-xl border border-border object-cover shadow-sm sm:h-36 sm:w-36"
          style={{ background: "#000000", animationDelay: "40ms" }}
        />

        <h1
          style={{ fontFamily: "var(--font-display)", animationDelay: "140ms" }}
          className="xer0-splash-rise mt-6 text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Xer<span className="text-primary">0</span>byte
        </h1>

        <p
          style={{ animationDelay: "220ms" }}
          className="xer0-splash-rise mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
        >
          CPU scheduling simulator
        </p>

        <div
          className="xer0-splash-rise mt-8 w-full max-w-[260px]"
          style={{ animationDelay: "300ms" }}
        >
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span key={label} className="xer0-fade-in truncate pr-2">
              {label}
            </span>
            <span className="font-semibold tabular-nums text-foreground">{progress}%</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={finish}
        className="xer0-press absolute inset-x-0 bottom-14 mx-auto w-fit rounded-md border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        Skip
      </button>

      <p className="absolute inset-x-0 bottom-6 text-center text-[11px] text-muted-foreground">
        by <span className="font-semibold text-foreground">{DEVELOPER_NAME}</span>
      </p>
    </div>
  );
}
