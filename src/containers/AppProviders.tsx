import type { ReactNode } from "react";
import { ToastProvider } from "../contexts/ToastContext";
import { SimProvider } from "../contexts/SimContext";

/** Mounts every global provider in one place so the router never sits inside two roots. */
export default function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <SimProvider>{children}</SimProvider>
    </ToastProvider>
  );
}
