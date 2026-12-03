import { useMemo, useState } from "react";
import { useSim } from "../contexts/SimContext";
import { ALGORITHMS } from "../lib/types";
import type { AlgorithmId } from "../lib/types";
import { n, pct } from "../lib/format";

export default function ComparePage() {
  const { processes, solve } = useSim();
  const [selected, setSelected] = useState<AlgorithmId[]>(ALGORITHMS.map((a) => a.id));

  const rows = useMemo(() => {
    if (processes.length === 0) return [];
    return selected.map((id) => {
      const meta = ALGORITHMS.find((a) => a.id === id)!;
      const res = solve(id);
      return { id, label: meta.label, type: meta.type, metrics: res.metrics };
    });
  }, [processes, selected, solve]);

  const best = useMemo(() => {
    const pick = (key: "avgWaiting" | "avgTurnaround" | "avgResponse" | "contextSwitches" | "cpuUtilization") => {
      if (rows.length === 0) return null;
      const values = rows.map((r) => r.metrics[key]);
      const target = key === "cpuUtilization" ? Math.max(...values) : Math.min(...values);
      return { key, target };
    };
    return ["avgWaiting", "avgTurnaround", "avgResponse", "contextSwitches", "cpuUtilization"].map((k) =>
      pick(k as "avgWaiting"),
    );
  }, [rows]);

  const isBest = (key: string, value: number) => {
    const hit = best.find((b) => b && b.key === key);
    return hit ? Math.abs(hit.target - value) < 0.0001 : false;
  };

  const toggle = (id: AlgorithmId) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-4">
        <h1 style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-semibold sm:text-3xl">
          Algorithm comparison
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Each algorithm runs on the same {processes.length} processes, so the numbers are comparable. The best value in
          each column is marked.
        </p>
      </header>

      <section className="flex flex-wrap gap-2">
        {ALGORITHMS.map((a) => {
          const on = selected.includes(a.id);
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => toggle(a.id)}
              className={`rounded-sm border px-3 py-1.5 text-xs font-semibold ${
                on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"
              }`}
            >
              {a.label}
            </button>
          );
        })}
      </section>

      {processes.length === 0 ? (
        <div className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          Add processes first, then come back to compare the algorithms on them.
        </div>
      ) : (
        <section className="overflow-x-auto rounded-md border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Algorithm</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2 text-right">Avg WT</th>
                <th className="px-3 py-2 text-right">Avg TAT</th>
                <th className="px-3 py-2 text-right">Avg RT</th>
                <th className="px-3 py-2 text-right">CPU util</th>
                <th className="px-3 py-2 text-right">Switches</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-semibold">{r.label}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{r.type}</td>
                  <td className={`px-3 py-2 text-right ${isBest("avgWaiting", r.metrics.avgWaiting) ? "font-semibold text-primary" : ""}`}>
                    {n(r.metrics.avgWaiting)}
                  </td>
                  <td className={`px-3 py-2 text-right ${isBest("avgTurnaround", r.metrics.avgTurnaround) ? "font-semibold text-primary" : ""}`}>
                    {n(r.metrics.avgTurnaround)}
                  </td>
                  <td className={`px-3 py-2 text-right ${isBest("avgResponse", r.metrics.avgResponse) ? "font-semibold text-primary" : ""}`}>
                    {n(r.metrics.avgResponse)}
                  </td>
                  <td className={`px-3 py-2 text-right ${isBest("cpuUtilization", r.metrics.cpuUtilization) ? "font-semibold text-primary" : ""}`}>
                    {pct(r.metrics.cpuUtilization)}
                  </td>
                  <td className={`px-3 py-2 text-right ${isBest("contextSwitches", r.metrics.contextSwitches) ? "font-semibold text-primary" : ""}`}>
                    {r.metrics.contextSwitches}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

    </div>
  );
}
