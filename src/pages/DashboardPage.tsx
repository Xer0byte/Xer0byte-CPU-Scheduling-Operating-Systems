import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import { useSim } from "../contexts/SimContext";
import MetricCard from "../components/MetricCard";
import GanttChart from "../components/GanttChart";
import ResultsTable from "../components/ResultsTable";
import PageHeader from "../components/ui-kit/PageHeader";
import Panel from "../components/ui-kit/Panel";
import { n, pct } from "../lib/format";

export default function DashboardPage() {
  const { processes, options, result, run, history } = useSim();

  const totalBurst = processes.reduce((sum, p) => sum + p.burst, 0);
  const readyToRun = processes.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Xer0byte"
        title="CPU scheduling simulator"
        description="Eight algorithms, a real execution timeline, and every metric computed from it."
        actions={
          <Link
            to="/processes"
            className="rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-secondary"
          >
            Manage processes
          </Link>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="Processes loaded"
          value={String(processes.length)}
          hint={`${totalBurst} units of CPU burst`}
          accent
        />
        <MetricCard
          label="Average waiting time"
          value={result ? n(result.metrics.avgWaiting) : "-"}
          hint={result ? "Shorter is better" : "Run a simulation to fill this"}
          accent={!!result}
        />
        <MetricCard
          label="Average turnaround"
          value={result ? n(result.metrics.avgTurnaround) : "-"}
          hint={result ? "Completion time minus arrival" : "No run yet"}
        />
        <MetricCard
          label="Average response"
          value={result ? n(result.metrics.avgResponse) : "-"}
          hint={result ? "First start minus arrival" : "No run yet"}
        />
        <MetricCard
          label="CPU utilisation"
          value={result ? pct(result.metrics.cpuUtilization) : "-"}
          hint={result ? `${n(result.metrics.idleTime)} units idle` : "Higher is better"}
        />
        <MetricCard label="Saved runs" value={String(history.length)} hint="Kept in this browser" />
      </section>

      <Panel
        title="Last simulation"
        description={
          result
            ? `${result.algorithmLabel} on ${result.processes.length} processes`
            : "Run once and the timeline and results table appear here."
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => run()}
              disabled={!readyToRun}
              className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              Run {options.algorithm}
            </button>
            <Link
              to="/simulator"
              className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary"
            >
              Open simulator
            </Link>
          </>
        }
      >
        {result ? (
          <div className="space-y-5">
            <GanttChart result={result} />
            <ResultsTable result={result} />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
            <p className="text-sm font-semibold">No run yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Press the button above to run the current processes with {options.algorithm}.
            </p>
          </div>
        )}
      </Panel>
    </div>
  );
}
