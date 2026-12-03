import { useSim } from "../contexts/SimContext";
import { useToast } from "../contexts/ToastContext";
import { ALGORITHMS } from "../lib/types";
import BrandMark, { DEVELOPER_NAME, SOFTWARE_TAGLINE } from "../components/ui-kit/BrandMark";

export default function SettingsPage() {
  const { options, updateOptions, theme, setTheme } = useSim();
  const { notify } = useToast();

  const changeTheme = (next: "light" | "dark") => {
    if (next === theme) return;
    setTheme(next);
    notify(`${next === "dark" ? "Dark" : "Light"} mode on`, { tone: "info" });
  };

  const changeOptions = (patch: Parameters<typeof updateOptions>[0], message: string) => {
    updateOptions(patch);
    notify("Preference saved", { detail: message, tone: "info" });
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-4">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Preferences</p>
        <h1 style={{ fontFamily: "var(--font-display)" }} className="mt-1 text-2xl font-semibold sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Applied to every new run on this device.</p>
      </header>

      <section className="space-y-4 rounded-md border border-border bg-card p-4">
        <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
          Appearance
        </h2>
        <div className="flex gap-2">
          {(["light", "dark"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeTheme(t)}
              className={
                "rounded-sm border px-3 py-1.5 text-sm font-semibold capitalize " +
                (theme === t ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")
              }
            >
              {t}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-md border border-border bg-card p-4">
        <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
          Default algorithm and options
        </h2>

        <label className="block text-sm">
          <span className="font-semibold">Default algorithm</span>
          <select
            value={options.algorithm}
            onChange={(e) =>
              changeOptions(
                { algorithm: e.target.value as typeof options.algorithm },
                "This algorithm is now picked by default in the simulator.",
              )
            }
            className="mt-1 w-full rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
          >
            {ALGORITHMS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} - {a.short}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-semibold">Round robin time quantum</span>
          <input
            type="number"
            min={1}
            value={options.timeQuantum}
            onChange={(e) => updateOptions({ timeQuantum: Math.max(1, Number(e.target.value) || 1) })}
            className="mt-1 w-32 rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="font-semibold">Priority convention</span>
          <select
            value={options.higherNumberHigherPriority ? "higher" : "lower"}
            onChange={(e) =>
              changeOptions(
                { higherNumberHigherPriority: e.target.value === "higher" },
                "Priority scheduling now reads the numbers this way.",
              )
            }
            className="mt-1 w-full rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="lower">Smaller number means higher priority</option>
            <option value="higher">Larger number means higher priority</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-semibold">Tie breaking</span>
          <select
            value={options.tieBreak}
            onChange={(e) =>
              changeOptions(
                { tieBreak: e.target.value as typeof options.tieBreak },
                "Ties between two processes are now broken this way.",
              )
            }
            className="mt-1 w-full rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="arrival">Earlier arrival, then process id</option>
            <option value="pid">Process id alphabetically</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-semibold">MLQ intra-queue policy</span>
          <select
            value={options.mlqIntra}
            onChange={(e) =>
              changeOptions(
                { mlqIntra: e.target.value as typeof options.mlqIntra },
                "Processes inside the same queue are now ordered this way.",
              )
            }
            className="mt-1 w-full rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="FCFS">First come first serve</option>
            <option value="RR">Round robin (queue quantum)</option>
            <option value="SJF">Shortest job first</option>
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={options.aging}
            onChange={(e) =>
              changeOptions(
                { aging: e.target.checked },
                e.target.checked ? "Waiting processes now gain priority over time." : "Aging is off.",
              )
            }
            className="h-4 w-4 accent-[#C5361A]"
          />
          <span className="font-semibold">Use aging in priority scheduling</span>
        </label>

        {options.aging && (
          <label className="block text-sm">
            <span className="font-semibold">Aging threshold in waiting units</span>
            <input
              type="number"
              min={1}
              value={options.agingThreshold}
              onChange={(e) => updateOptions({ agingThreshold: Math.max(1, Number(e.target.value) || 1) })}
              className="mt-1 w-32 rounded-sm border border-border bg-background px-2 py-1.5 text-sm"
            />
          </label>
        )}
      </section>

      <section className="space-y-4 rounded-md border border-border bg-card p-4">
        <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
          About this software
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-secondary/60 p-4">
          <BrandMark size="lg" showCredit />
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Designed and developed by
            </p>
            <p style={{ fontFamily: "var(--font-display)" }} className="mt-1 text-lg font-semibold">
              {DEVELOPER_NAME}
            </p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Xer0byte - {SOFTWARE_TAGLINE}, version 1.0</p>
      </section>

    </div>
  );
}
