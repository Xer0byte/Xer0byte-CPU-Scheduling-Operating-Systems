import { Triangle, Check, Info, X } from "lucide-react";
import { useToast } from "../../contexts/ToastContext";

const TONE = {
  success: {
    icon: Check,
    ring: "border-primary/35",
    badge: "bg-primary text-primary-foreground",
    rail: "bg-primary",
  },
  error: {
    icon: Triangle,
    ring: "border-destructive/45",
    badge: "bg-destructive text-destructive-foreground",
    rail: "bg-destructive",
  },
  info: {
    icon: Info,
    ring: "border-border",
    badge: "bg-secondary text-secondary-foreground",
    rail: "bg-muted-foreground",
  },
} as const;

export default function Toaster() {
  const { toasts, dismiss, reducedMotion } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end sm:px-0"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const tone = TONE[toast.tone];
        const Icon = tone.icon;
        return (
          <div
            key={toast.id}
            style={
              reducedMotion
                ? undefined
                : { animation: "xer0-toast-in 260ms cubic-bezier(0.22, 1, 0.36, 1) both" }
            }
            className={`pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-lg border bg-card p-3 pl-4 shadow-lg ${tone.ring}`}
          >
            <span className={`absolute inset-y-0 left-0 w-1 ${tone.rail}`} aria-hidden />
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${tone.badge}`}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug">{toast.title}</p>
              {toast.detail && (
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss message"
              className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
