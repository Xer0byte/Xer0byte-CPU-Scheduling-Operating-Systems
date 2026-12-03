import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type {
  AlgorithmId,
  HistoryEntry,
  ProcessInput,
  ScheduleResult,
  SimOptions,
} from "../lib/types";
import { normaliseProcesses, runAlgorithm, validateProcesses } from "../lib/scheduler";
import { loadState, saveState } from "../lib/storage";
import { useToast } from "./ToastContext";

const MAX_PROCESSES = 200;

const safeInt = (value: number, fallback: number) =>
  Number.isFinite(value) ? Math.round(value) : fallback;

function toEngineOptions(options: SimOptions) {
  return {
    quantum: Math.max(1, safeInt(options.timeQuantum, 4)),
    smallerIsHigher: !options.higherNumberHigherPriority,
    tieBreak: options.tieBreak,
    aging: options.aging,
    agingThreshold: Math.max(1, safeInt(options.agingThreshold, 5) || 1),
    queues: 3,
    queuePolicies: [options.mlqIntra, options.mlqIntra, options.mlqIntra] as Array<"FCFS" | "SJF" | "RR">,
    queueQuantum: Math.max(1, safeInt(options.timeQuantum, 4)),
    interQueueStrict: true,
    mlfqQuanta:
      Array.isArray(options.mlfqQuantums) && options.mlfqQuantums.length
        ? options.mlfqQuantums.map((q) => Math.max(1, safeInt(q, 2)))
        : [2, 4, 8],
    // aging on = periodic priority boost so MLFQ cannot starve long jobs
    boostInterval: options.aging ? 20 : 0,
  };
}

interface SimContextValue {
  processes: ProcessInput[];
  /** plain-English reasons the current list cannot be scheduled (empty when it is fine) */
  problems: string[];
  setProcesses: (next: ProcessInput[]) => void;
  addProcess: (p: ProcessInput) => string | null;
  updateProcess: (index: number, p: ProcessInput) => string | null;
  removeProcess: (index: number) => void;
  clearProcesses: () => void;
  solve: (algorithm: AlgorithmId, list?: ProcessInput[], optionsOverride?: SimOptions) => ScheduleResult;
  result: ScheduleResult | null;
  setResult: (r: ScheduleResult | null) => void;
  run: (algorithm?: AlgorithmId) => ScheduleResult | null;
  /** replaces the process list AND schedules it in one go - never uses the old list */
  runList: (list: ProcessInput[], algorithm?: AlgorithmId) => ScheduleResult | null;
  /** plain-English reason the last run attempt failed, cleared on success */
  runError: string | null;
  clearRunError: () => void;
  options: SimOptions;
  setOptions: (next: SimOptions) => void;
  updateOptions: (patch: Partial<SimOptions>) => void;
  history: HistoryEntry[];
  saveCurrent: (label: string) => void;
  deleteHistory: (id: string) => void;
  clearHistory: () => void;
  reopen: (entry: HistoryEntry) => void;
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  toggleTheme: () => void;
}

const SimContext = createContext<SimContextValue | undefined>(undefined);

export function SimProvider({ children }: { children: ReactNode }) {
  const { notify } = useToast();
  const initial = useMemo(() => loadState(), []);
  const [processes, setProcessesState] = useState<ProcessInput[]>(
    initial.processes && initial.processes.length > 0 ? initial.processes.map((p) => ({ ...p })) : [],
  );
  const [options, setOptionsState] = useState<SimOptions>(initial.options);
  const [result, setResult] = useState<ScheduleResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(initial.history);
  const [theme, setTheme] = useState<"light" | "dark">(initial.theme);

  useEffect(() => {
    saveState({ theme, options, history, processes });
  }, [theme, options, history, processes]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const setProcesses = useCallback((next: ProcessInput[]) => {
    setProcessesState(Array.isArray(next) ? next.map((p) => ({ ...p })) : []);
    setResult(null);
  }, []);
  const addProcess = useCallback(
    (p: ProcessInput): string | null => {
      const [clean] = normaliseProcesses([{ ...p, pid: (p.pid ?? "").toString().trim() }]);
      const pid = (p.pid ?? "").toString().trim();
      if (!pid) return "Every process needs an ID.";
      if (processes.length >= MAX_PROCESSES) {
        return `You already have ${MAX_PROCESSES} processes. That is the practical limit for a readable timeline.`;
      }
      if (processes.some((row) => row.pid.trim().toLowerCase() === pid.toLowerCase())) {
        return `Process ${pid} already exists. Use a different ID.`;
      }
      if (!Number.isFinite(p.arrival) || p.arrival < 0) return "Arrival time must be zero or more.";
      if (!Number.isFinite(p.burst) || p.burst <= 0) return "Burst time must be greater than zero.";
      if (!Number.isFinite(p.priority) || p.priority < 0) return "Priority must be zero or more.";
      setProcessesState((prev) => [...prev, { ...clean, pid }]);
      notify(`Process ${pid} added`, { detail: "Ready to schedule." });
      return null;
    },
    [processes, notify],
  );

  const updateProcess = useCallback(
    (index: number, p: ProcessInput): string | null => {
      const [clean] = normaliseProcesses([{ ...p, pid: (p.pid ?? "").toString().trim() }]);
      const pid = (p.pid ?? "").toString().trim();
      if (!pid) return "Every process needs an ID.";
      const clash = processes.some((row, i) => i !== index && row.pid.trim().toLowerCase() === pid.toLowerCase());
      if (clash) return `Process ${pid} already exists. Use a different ID.`;
      if (!Number.isFinite(p.arrival) || p.arrival < 0) return "Arrival time must be zero or more.";
      if (!Number.isFinite(p.burst) || p.burst <= 0) return "Burst time must be greater than zero.";
      if (!Number.isFinite(p.priority) || p.priority < 0) return "Priority must be zero or more.";
      setProcessesState((prev) => prev.map((row, i) => (i === index ? { ...clean, pid } : row)));
      setResult(null);
      notify(`Process ${pid} updated`, { detail: "Any previous result was cleared, run again to see the new timeline." });
      return null;
    },
    [processes, notify],
  );

  const removeProcess = useCallback(
    (index: number) => {
      const gone = processes[index]?.pid;
      setProcessesState((prev) => prev.filter((_, i) => i !== index));
      setResult(null);
      notify(gone ? `Process ${gone} removed` : "Process removed", { tone: "info" });
    },
    [processes, notify],
  );

  const clearProcesses = useCallback(() => {
    setProcessesState([]);
    setResult(null);
    notify("Process list cleared", { tone: "info" });
  }, [notify]);

  const solve = useCallback(
    (algorithm: AlgorithmId, list?: ProcessInput[], optionsOverride?: SimOptions) => {
      const using = optionsOverride ?? options;
      const source = list ?? processes;
      return runAlgorithm(Array.isArray(source) ? source : [], algorithm, toEngineOptions(using));
    },
    [options, processes],
  );

  const [runError, setRunError] = useState<string | null>(null);
  const clearRunError = useCallback(() => setRunError(null), []);

  const runFromList = useCallback(
    (list: ProcessInput[], algorithm?: AlgorithmId): ScheduleResult | null => {
      const target = algorithm ?? options.algorithm;
      const safeList = Array.isArray(list) ? list : [];
      if (safeList.length === 0) {
        setRunError("There are no processes to schedule. Add at least one first.");
        setResult(null);
        notify("Nothing to run", {
          detail: "Add at least one process in the process manager first.",
          tone: "error",
        });
        return null;
      }
      const issues = validateProcesses(safeList);
      if (issues.length > 0) {
        setRunError(issues[0]);
        setResult(null);
        notify("Could not run", { detail: issues[0], tone: "error" });
        return null;
      }
      const next = runAlgorithm(safeList, target, toEngineOptions(options));
      setRunError(null);
      setResult(next);
      notify(`${next.algorithmLabel} finished`, {
        detail: `${safeList.length} process${safeList.length === 1 ? "" : "es"}, ${next.timeline.length} timeline block${next.timeline.length === 1 ? "" : "s"}. Open Timeline to see the run.`,
      });
      return next;
    },
    [options, notify],
  );

  const run = useCallback(
    (algorithm?: AlgorithmId) => runFromList(processes, algorithm),
    [processes, runFromList],
  );

  const runList = useCallback(
    (list: ProcessInput[], algorithm?: AlgorithmId) => {
      const safeList = Array.isArray(list) ? list.map((p) => ({ ...p })) : [];
      setProcessesState(safeList);
      return runFromList(safeList, algorithm);
    },
    [runFromList],
  );

  const problems = useMemo(() => validateProcesses(processes), [processes]);

  const saveCurrent = useCallback(
    (label: string) => {
      if (!result) return;
      const entry: HistoryEntry = {
        id: `${Date.now()}`,
        savedAt: new Date().toISOString(),
        label: label || `${result.algorithmLabel} run`,
        algorithm: result.algorithm,
        algorithmLabel: result.algorithmLabel,
        processes: result.processes.map((p) => ({
          pid: p.pid,
          arrival: p.arrival,
          burst: p.burst,
          priority: p.priority,
          queue: p.queue,
        })),
        metrics: result.metrics,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 40));
      notify("Run saved", { detail: "You can reopen it any time from Saved runs." });
    },
    [result, notify],
  );

  const deleteHistory = useCallback(
    (id: string) => {
      setHistory((prev) => prev.filter((e) => e.id !== id));
      notify("Saved run deleted", { tone: "info" });
    },
    [notify],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    notify("Saved runs cleared", { tone: "info" });
  }, [notify]);

  const reopen = useCallback(
    (entry: HistoryEntry) => {
      if (!entry || !Array.isArray(entry.processes) || entry.processes.length === 0) {
        notify("That saved run has no processes", { tone: "error" });
        return;
      }
      const list = normaliseProcesses(entry.processes);
      setProcessesState(list);
      setResult(runAlgorithm(list, entry.algorithm, toEngineOptions(options)));
      setOptionsState((prev) => ({ ...prev, algorithm: entry.algorithm }));
      notify("Saved run reopened", {
        detail: `${entry.label} - ${list.length} process${list.length === 1 ? "" : "es"} loaded.`,
      });
    },
    [options, notify],
  );

  const setOptions = useCallback((next: SimOptions) => {
    setOptionsState(next);
    setResult(null);
  }, []);

  const updateOptions = useCallback((patch: Partial<SimOptions>) => {
    setOptionsState((prev) => ({ ...prev, ...patch }));
    setResult(null);
  }, []);

  const value: SimContextValue = {
    processes,
    problems,
    setProcesses,
    addProcess,
    updateProcess,
    removeProcess,
    clearProcesses,
    solve,
    result,
    setResult,
    run,
    runList,
    runError,
    clearRunError,
    options,
    setOptions,
    updateOptions,
    history,
    saveCurrent,
    deleteHistory,
    clearHistory,
    reopen,
    theme,
    setTheme,
    toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
  };

  return <SimContext.Provider value={value}>{children}</SimContext.Provider>;
}

export function useSim() {
  const ctx = useContext(SimContext);
  if (!ctx) throw new Error("useSim must be used inside SimProvider");
  return ctx;
}
