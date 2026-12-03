import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Play, Save, ChevronLeft, ChevronRight, Pencil, Download } from "lucide-react";
import { useSim } from "../contexts/SimContext";
import { useToast } from "../contexts/ToastContext";
import { ALGORITHMS } from "../lib/types";
import { downloadCsv, n, pct } from "../lib/format";
import GanttChart from "../components/GanttChart";
import ResultsTable from "../components/ResultsTable";
import MetricCard from "../components/MetricCard";
import PageHeader from "../components/ui-kit/PageHeader";
import Panel from "../components/ui-kit/Panel";

const fieldClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm font-normal outline-none transition-colors focus:border-primary";

export default function SimulatorPage() {
  const { processes, problems, options, setOptions, result, run, saveCurrent, runError } = useSim();
  const { notify } = useToast();
  const [saved, setSaved] = useState(false);
  const [step, setStep] = useState(0);
  const blocked = problems.length > 0;

  const currentAlgorithm = ALGORITHMS.find((a) => a.id === options.algorithm);
  const totalWork = useMemo(() => processes.reduce((s, p) => s + p.burst, 0), [processes]);
  const needsQuantum = options.algorithm === "RR" || options.algorithm === "MLQ" || options.algorithm === "MLFQ";
  const needsPriority = options.algorithm.startsWith("PRIORITY");
  const trace = result?.trace ?? [];
  const currentStep = trace[Math.min(step, Math.max(trace.length - 1, 0))];

  const chooseAlgorithm = (id: (typeof ALGORITHMS)[number]) => {
    if (options.algorithm === id.id) return;
    setOptions({ ...options, algorithm: id.id });
    notify(`${id.short} selected`, { detail: id.label, tone: "info" });
  };

  const handleRun = () => {
    setSaved(false);
    setStep(0);
    run();
  };

  const handleSave = () => {
    if (!result) return;
    saveCurrent(`${currentAlgorithm?.label ?? result.algorithmLabel} - ${processes.length} processes`);
    setSaved(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Simulator"
        title="Scheduling simulator"
        description={`${processes.length} process${processes.length === 1 ? "" : "es"} loaded.`}
        actions={
          <Link
            to="/processes"
            className="flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-secondary"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit processes
          </Link>
        }
      />

      <Panel
        title="1. Choose an algorithm"
        description="The rule the CPU uses to pick the next process."
        bodyClassName="p-3 sm:p-4"
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {ALGORITHMS.map((a) => {
            const chosen = options.algorithm === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => chooseAlgorithm(a)}
                aria-pressed={chosen}
                className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                  chosen
                    ? "border-primary bg-primary/10"
                    : "border-border bg-background hover:border-primary/50 hover:bg-secondary/60"
                }`}
              >
                <span className={`block text-sm font-semibold ${chosen ? "text-primary" : ""}`}>{a.short}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{a.label}</span>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel
        title="2. Set the options"
        description={`${totalWork} units of CPU work`}
        bodyClassName="p-4 sm:p-5 space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {needsQuantum && (
            <label className="block text-xs font-semibold">
              Time quantum
              <input
                type="number"
                min={1}
                value={options.timeQuantum}
                onChange={(e) => setOptions({ ...options, timeQuantum: Math.max(1, Number(e.target.value) || 1) })}
                className={fieldClass}
              />
            </label>
          )}

          {needsPriority && (
            <label className="block text-xs font-semibold">
              Priority convention
              <select
                value={options.higherNumberHigherPriority ? "higher" : "lower"}
                onChange={(e) => setOptions({ ...options, higherNumberHigherPriority: e.target.value === "higher" })}
                className={fieldClass}
              >
                <option value="lower">Smaller number runs first</option>
                <option value="higher">Larger number runs first</option>
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold">
            Tie-break rule
            <select
              value={options.tieBreak}
              onChange={(e) => setOptions({ ...options, tieBreak: e.target.value as "arrival" | "pid" })}
              className={fieldClass}
            >
              <option value="arrival">Earlier arrival wins</option>
              <option value="pid">Process ID order wins</option>
            </select>
          </label>

          {needsPriority && (
            <label className="flex items-start gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={options.aging}
                onChange={(e) => setOptions({ ...options, aging: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
              />
              <span>
                Aging
                <span className="block font-normal leading-relaxed text-muted-foreground">
                  After {options.agingThreshold} units of waiting a process gains priority so it cannot starve.
                </span>
              </span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <button
            type="button"
            onClick={handleRun}
            disabled={blocked}
            className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            <Play className="h-4 w-4" />
            Run simulation
          </button>
          {blocked && (
            <span className="text-xs font-semibold text-primary">{problems[0]}</span>
          )}
          {!blocked && runError && (
            <span className="text-xs font-semibold text-primary">{runError}</span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!result}
            className="flex items-center gap-1.5 rounded-md border border-border px-4 py-2.5 text-sm font-semibold hover:bg-secondary disabled:opacity-40"
          >
            <Save className="h-4 w-4" />
            {saved ? "Saved to history" : "Save this run"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!result) return;
              downloadCsv(result);
              notify("Results downloaded", { detail: "Open the file in any spreadsheet app.", tone: "info" });
            }}
            disabled={!result}
            className="flex items-center gap-1.5 rounded-md border border-border px-4 py-2.5 text-sm font-semibold hover:bg-secondary disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Download results
          </button>
          {processes.length === 0 && (
            <Link to="/processes" className="flex items-center gap-1 text-xs font-semibold text-primary underline underline-offset-4">
              No processes yet - add some first
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </Panel>

      {!result && processes.length === 0 && (
        <div className="rounded-lg border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          There are no processes to schedule yet.
        </div>
      )}

      {result && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Average waiting" value={n(result.metrics.avgWaiting)} accent />
            <MetricCard label="Average turnaround" value={n(result.metrics.avgTurnaround)} accent />
            <MetricCard label="Average response" value={n(result.metrics.avgResponse)} />
            <MetricCard label="CPU utilisation" value={pct(result.metrics.cpuUtilization)} />
          </section>

          <Panel title={`Gantt chart - ${result.algorithmLabel}`} bodyClassName="p-4 sm:p-5">
            <GanttChart result={result} />
          </Panel>

          <Panel
            title="Results"
            description="Click any column heading to sort."
            actions={
              <Link
                to="/analytics"
                className="flex items-center gap-1 text-xs font-semibold underline underline-offset-4 hover:text-primary"
              >
                Full analytics
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
            bodyClassName="p-4 sm:p-5"
          >
            <ResultsTable result={result} />
          </Panel>

          <Panel
            title="Execution trace"
            description="Each scheduling decision in order."
            actions={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                  className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-secondary disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <span className="min-w-[92px] text-center text-xs text-muted-foreground">
                  Step {Math.min(step + 1, trace.length)} of {trace.length}
                </span>
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(trace.length - 1, s + 1))}
                  disabled={step >= trace.length - 1}
                  className="flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            }
            bodyClassName="p-4 sm:p-5"
          >
            {currentStep ? (
              <div className="grid gap-3 lg:grid-cols-3">
                <div className="rounded-md border border-border p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Decision at time {currentStep.time}
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {currentStep.pid ? `${currentStep.pid} runs until ${currentStep.endTime}` : "CPU is idle"}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{currentStep.reason}</p>
                  {currentStep.preempted && (
                    <p className="mt-2 text-xs font-semibold text-primary">{currentStep.preempted} was preempted here.</p>
                  )}
                </div>
                <div className="rounded-md border border-border p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Ready queue</p>
                  <p className="mt-1 text-sm font-semibold">
                    {currentStep.ready.length ? currentStep.ready.join("  >  ") : "empty"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Arrived: {currentStep.arrived.length ? currentStep.arrived.join(", ") : "none yet"}
                  </p>
                  {currentStep.completed.length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">Completed: {currentStep.completed.join(", ")}</p>
                  )}
                </div>
                <div className="rounded-md border border-border p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Remaining burst time
                  </p>
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {Object.entries(currentStep.remaining).map(([pid, value]) => (
                      <li key={pid} className="flex justify-between gap-2">
                        <span>{pid}</span>
                        <span className="font-semibold">{value}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">This run produced no trace steps.</p>
            )}
          </Panel>

        </>
      )}
    </div>
  );
}
