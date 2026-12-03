import { useSim } from "../contexts/SimContext";
import MetricCard from "../components/MetricCard";
import GanttChart from "../components/GanttChart";
import { n, pct } from "../lib/format";
import { Link } from "react-router-dom";

export default function AnalyticsPage() {
  const { result } = useSim();

  if (!result) {
    return (
      <div className="space-y-4">
        <h1 style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-semibold">
          Performance analytics
        </h1>
        <div className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          Nothing to analyse yet. <Link className="font-semibold text-primary underline" to="/simulator">Run a simulation</Link> first.
        </div>
      </div>
    );
  }

  const m = result.metrics;
  const perProcess = result.processes.map((p) => ({
    pid: p.pid,
    utilisation: p.burst / m.totalTime,
  }));

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-4">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance metrics</p>
        <h1 style={{ fontFamily: "var(--font-display)" }} className="mt-1 text-2xl font-semibold sm:text-3xl">
          Performance analytics
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {result.algorithmLabel}. Total elapsed {n(m.totalTime)}, busy {n(m.busyTime)}, idle {n(m.idleTime)}.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="Average waiting time" value={n(m.avgWaiting)} accent />
        <MetricCard label="Average turnaround time" value={n(m.avgTurnaround)} accent />
        <MetricCard label="Average response time" value={n(m.avgResponse)} accent />
        <MetricCard label="CPU utilisation" value={pct(m.cpuUtilization)} hint={`${n(m.busyTime)} busy units`} />
        <MetricCard label="Throughput" value={`${n(m.throughput)} / unit`} hint={`${m.count} processes completed`} />
        <MetricCard label="Normalised TAT" value={n(m.avgNormalizedTurnaround)} hint="Average TAT divided by burst" />
        <MetricCard label="CPU busy time" value={n(m.busyTime)} />
        <MetricCard label="CPU idle time" value={n(m.idleTime)} />
        <MetricCard label="Context switches" value={`${m.contextSwitches}`} />
      </section>

      <section className="rounded-md border border-border bg-card p-4">
        <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
          Where the CPU time went
        </h2>
        <ul className="mt-3 space-y-2">
          {perProcess.map((row) => (
            <li key={row.pid} className="flex items-center gap-3 text-sm">
              <span className="w-16 font-semibold">{row.pid}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-sm bg-muted">
                <span className="block h-full bg-primary" style={{ width: `${Math.min(100, row.utilisation * 100)}%` }} />
              </span>
              <span className="w-24 text-right text-muted-foreground">{(row.utilisation * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
          Timeline for this run
        </h2>
        <GanttChart result={result} />
      </section>
    </div>
  );
}
