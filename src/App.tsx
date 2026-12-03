import { lazy, Suspense, useCallback, useState } from "react";
import type { ReactNode } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import "./design.css";
import { ToastProvider } from "./contexts/ToastContext";
import { SimProvider } from "./contexts/SimContext";
import AppShell from "./components/layout/AppShell";
import Splash from "./components/ui-kit/Splash";
import Toaster from "./components/ui-kit/Toaster";
import ReadyNotice from "./components/ReadyNotice";
import DashboardPage from "./pages/DashboardPage";

const ProcessesPage = lazy(() => import("./pages/ProcessesPage"));
const SimulatorPage = lazy(() => import("./pages/SimulatorPage"));
const GanttPage = lazy(() => import("./pages/GanttPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const FormulasPage = lazy(() => import("./pages/FormulasPage"));
const LearningPage = lazy(() => import("./pages/LearningPage"));
const HistoryPage = lazy(() => import("./pages/HistoryPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

const Router = HashRouter as unknown as (props: { children?: ReactNode }) => JSX.Element;
const RouterRoutes = Routes as unknown as (props: { children?: ReactNode }) => JSX.Element;
const RouterRoute = Route as unknown as (props: {
  path?: string;
  element?: ReactNode;
  children?: ReactNode;
}) => JSX.Element;

/**
 * Nothing is printed while a screen is prepared. The shell stays exactly where
 * it is and the new content fades in, so no "Opening" or "Loading" text flashes.
 */
function PageLoading() {
  return (
    <div className="xer0-fade-in space-y-4" aria-hidden>
      <div className="h-6 w-40 rounded-md bg-muted" />
      <div className="h-3 w-64 rounded bg-muted/70" />
      <div className="mt-6 h-32 rounded-lg bg-muted/50" />
    </div>
  );
}

export default function App() {
  const [booted, setBooted] = useState(false);
  const finishBoot = useCallback(() => setBooted(true), []);

  return (
    <ToastProvider>
      <SimProvider>
        <Router>
          {!booted && <Splash onDone={finishBoot} />}
          {booted && (
            <>
              <Suspense fallback={<PageLoading />}>
                <RouterRoutes>
                  <RouterRoute element={<AppShell />}>
                    <RouterRoute path="/" element={<DashboardPage />} />
                    <RouterRoute path="/processes" element={<ProcessesPage />} />
                    <RouterRoute path="/simulator" element={<SimulatorPage />} />
                    <RouterRoute path="/gantt" element={<GanttPage />} />
                    <RouterRoute path="/compare" element={<ComparePage />} />
                    <RouterRoute path="/analytics" element={<AnalyticsPage />} />
                    <RouterRoute path="/formulas" element={<FormulasPage />} />
                    <RouterRoute path="/learning" element={<LearningPage />} />
                    <RouterRoute path="/history" element={<HistoryPage />} />
                    <RouterRoute path="/settings" element={<SettingsPage />} />
                  </RouterRoute>
                </RouterRoutes>
              </Suspense>
              <ReadyNotice />
              <Toaster />
            </>
          )}
        </Router>
      </SimProvider>
    </ToastProvider>
  );
}
