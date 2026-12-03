import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  title: string;
  detail?: string;
  tone: ToastTone;
}

interface NotifyOptions {
  detail?: string;
  tone?: ToastTone;
  /** false turns the phone vibration off for this message */
  vibrate?: boolean;
}

interface ToastContextValue {
  toasts: ToastItem[];
  notify: (title: string, options?: NotifyOptions) => void;
  dismiss: (id: number) => void;
  reducedMotion: boolean;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const LIFETIME = 3600;
const MAX_VISIBLE = 3;

/** A different pulse per message type, so a phone can tell success from failure. */
const PATTERNS: Record<ToastTone, number | number[]> = {
  success: 20,
  error: [28, 70, 28, 70, 28],
  info: 10,
};

function buzz(pattern: number | number[]) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // some devices refuse vibration; it is only a nicety
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);

  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, options?: NotifyOptions) => {
      const text = (title ?? "").toString().trim();
      if (!text) return;
      seq.current += 1;
      const id = seq.current;
      const tone = options?.tone ?? "success";
      const item: ToastItem = {
        id,
        title: text,
        detail: options?.detail?.toString().trim() || undefined,
        tone,
      };
      setToasts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.title === item.title && last.detail === item.detail && last.tone === item.tone) {
          return prev;
        }
        return [...prev, item].slice(-MAX_VISIBLE);
      });
      if (options?.vibrate !== false) buzz(PATTERNS[tone]);
      const handle = window.setTimeout(() => dismiss(id), LIFETIME);
      timers.current.push(handle);
    },
    [dismiss],
  );

  useEffect(() => {
    return () => {
      timers.current.forEach((h) => window.clearTimeout(h));
      timers.current = [];
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, notify, dismiss, reducedMotion }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
