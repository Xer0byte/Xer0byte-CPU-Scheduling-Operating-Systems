import { Link } from "react-router-dom";
import { ArrowRight, Activity } from "lucide-react";
import { useSim } from "../contexts/SimContext";
import GanttChart from "../components/GanttChart";
import { n, pct } from "../lib/format";

export default function GanttPage() {
  const { result } = useSim();

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-4">
        <h1 style={{ fontFamily: "var(--font-display)" }} className="mt-1 text-2xl font-semibold sm:text-3xl">
          Gantt chart
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {result ? `${result.algorithmLabel} on ${result.processes.length} processes.` : "No run yet."}
        </p>
      </header>

      {!result ? (
        <div className="rounded-md border border-dashed border-border px-4 py-10 text-center">
          <Activity className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-2 text-sm font-semibold">No timeline yet</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Load your processes, pick an algorithm and run it. The real CPU timeline appears here.
          </p>
          <Link
            to="/simulator"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            Run a simulation
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-md border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Algorithm</p>
              <p className="mt-1 text-lg font-semibold">{result.algorithmLabel}</p>
            </div>
            <div className="rounded-md border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Total elapsed time</p>
              <p className="mt-1 text-lg font-semibold">{n(result.metrics.totalTime)}</p>
            </div>
            <div className="rounded-md border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">CPU busy / idle</p>
              <p className="mt-1 text-lg font-semibold">
                {n(result.metrics.busyTime)} / {n(result.metrics.idleTime)}
              </p>
            </div>
            <div className="rounded-md border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Context switches</p>
              <p className="mt-1 text-lg font-semibold">{result.metrics.contextSwitches}</p>
            </div>
          </section>

          <section className="space-y-2">
            <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
              Full timeline
            </h2>
            <GanttChart result={result} />
          </section>

          <section className="rounded-md border border-border bg-card p-4">
            <h2 style={{ fontFamily: "var(--font-display)" }} className="text-lg font-semibold">
              Execution order
            </h2>
            <ol className="mt-2 divide-y divide-border text-sm">
              {result.timeline.map((seg, i) => (
                <li key={`${seg.pid}-${seg.start}-${i}`} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="font-semibold">
                    {seg.start} to {seg.end}
                  </span>
                  <span>{seg.pid}</span>
                  <span className="text-muted-foreground">
                    {seg.end - seg.start} unit{seg.end - seg.start === 1 ? "" : "s"}
                  </span>
                  <span className="text-xs text-muted-foreground">{pct(((seg.end - seg.start) / result.metrics.totalTime) * 100)}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
