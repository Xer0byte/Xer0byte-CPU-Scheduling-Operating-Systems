import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ListOrdered,
  Play,
  GitCompareArrows,
  Activity,
  BookOpen,
  Sigma,
  History,
  Settings,
  Menu,
  X,
  Moon,
  Sun,
  ArrowRight,
  Check,
} from "lucide-react";
import { useSim } from "../../contexts/SimContext";
import { cn } from "../../lib/utils";
import BrandMark, { DEVELOPER_NAME, SOFTWARE_TAGLINE } from "../ui-kit/BrandMark";

type NavItem = {
  to: string;
  label: string;
  icon: typeof Play;
  end?: boolean;
};

const GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Simulate",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/processes", label: "Processes", icon: ListOrdered },
      { to: "/simulator", label: "Run simulation", icon: Play },
      { to: "/gantt", label: "Timeline", icon: Activity },
      { to: "/compare", label: "Compare algorithms", icon: GitCompareArrows },
      { to: "/analytics", label: "Analytics", icon: Sigma },
    ],
  },
  {
    title: "Learn",
    items: [
      { to: "/formulas", label: "Formulas", icon: Sigma },
      { to: "/learning", label: "How it works", icon: BookOpen },
    ],
  },
  {
    title: "Your data",
    items: [
      { to: "/history", label: "Saved runs", icon: History },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function AppShell() {
  const { processes, result, theme, toggleTheme } = useSim();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const flat = GROUPS.flatMap((g) => g.items);
  const active = flat.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  const steps = [
    { to: "/processes", label: "Processes", done: processes.length > 0 },
    { to: "/simulator", label: "Run", done: !!result },
    { to: "/gantt", label: "Timeline", done: !!result },
    { to: "/analytics", label: "Analytics", done: !!result },
  ];
  const currentStep = steps.findIndex((s) => s.to === location.pathname);

  const stepper = (
    <ol className="flex items-center gap-1">
      {steps.map((step, index) => {
        const isActive = index === currentStep;
        return (
          <li key={step.to} className="flex items-center gap-1">
            <Link
              to={step.to}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors sm:px-2.5 sm:text-xs",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : step.done
                    ? "text-foreground hover:bg-secondary"
                    : "text-muted-foreground hover:bg-secondary",
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold",
                  isActive
                    ? "bg-primary-foreground/25 text-primary-foreground"
                    : step.done
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {step.done && !isActive ? <Check className="h-2.5 w-2.5" /> : index + 1}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </Link>
            {index < steps.length - 1 && <span className="h-px w-2 bg-border" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );

  const nav = (
    <nav className="flex flex-col gap-4">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {group.title}
          </p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "xer0-nav-item xer0-press relative flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )
                  }
                >
                  <span
                    aria-hidden
                    className="xer0-nav-mark absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary"
                  />
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <div className="flex">
        <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-border bg-card px-3 py-5 lg:flex">
          <Link to="/" className="mb-6 px-2" aria-label="Xer0byte home">
            <BrandMark size="md" />
          </Link>

          <div className="flex-1 overflow-y-auto">{nav}</div>

          <div className="mt-3 flex items-center justify-between border-t border-border px-2 pt-3 text-xs text-muted-foreground">
            <span className="truncate">
              {processes.length} process{processes.length === 1 ? "" : "es"}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch theme"
              className="rounded-md border border-border p-1.5 text-foreground hover:bg-secondary"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  aria-label="Open menu"
                  className="rounded-md border border-border p-2 lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold sm:text-sm">{active?.label ?? "Xer0byte"}</p>
                  <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                    {result ? `${result.algorithmLabel} - result ready` : "No simulation run yet"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Switch theme"
                  className="rounded-md border border-border p-2 text-foreground hover:bg-secondary lg:hidden"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <Link
                  to="/simulator"
                  className="xer0-press flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] sm:px-3"
                >
                  <span className="hidden xs:inline sm:inline">Run</span>
                  <span className="hidden sm:inline">simulation</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
            <div className="overflow-x-auto border-t border-border px-4 py-2 lg:px-8">{stepper}</div>
          </header>

          {open && (
            <div className="fixed inset-0 z-40 lg:hidden">
              <div className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} />
              <div className="xer0-drawer-in absolute left-0 top-0 h-full w-[min(18rem,88vw)] overflow-y-auto bg-card px-3 py-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between px-2">
                  <BrandMark size="md" showCredit />
                  <button type="button" onClick={() => setOpen(false)} aria-label="Close menu">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {nav}
              </div>
            </div>
          )}

          <main className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-8 lg:py-8">
            {/* keyed by path: every screen settles in with a short fade and rise */}
            <div key={location.pathname} className="xer0-page-in">
              <Outlet />
            </div>
          </main>
          <footer className="mt-auto border-t border-border bg-card/60 px-4 py-5 text-xs text-muted-foreground lg:px-8">
            <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-start">
              <BrandMark size="sm" />
              <div className="text-left sm:text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Designed and developed by
                </p>
                <p
                  style={{ fontFamily: "var(--font-display)" }}
                  className="mt-1 text-sm font-semibold text-foreground"
                >
                  {DEVELOPER_NAME}
                </p>
                <p className="mt-0.5 text-[11px]">{SOFTWARE_TAGLINE}</p>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
