import type { HistoryEntry, ProcessInput, SimOptions } from "./types";

const KEY = "xer0byte-state-v1";
const LEGACY_KEY = "schedulify-state-v1";

export interface StoredState {
  theme: "light" | "dark";
  options: SimOptions;
  history: HistoryEntry[];
  /** the process list the user is working on, so a reload never loses their work */
  processes: ProcessInput[] | null;
}

export const DEFAULT_STORED: StoredState = {
  theme: "light",
  options: {
    algorithm: "FCFS",
    timeQuantum: 4,
    higherNumberHigherPriority: false,
    tieBreak: "arrival",
    aging: false,
    agingThreshold: 10,
    mlqIntra: "FCFS",
    mlfqQuantums: [2, 4, 8],
  },
  history: [],
  processes: null,
};

const freshDefault = (): StoredState => ({
  theme: DEFAULT_STORED.theme,
  options: { ...DEFAULT_STORED.options, mlfqQuantums: [...DEFAULT_STORED.options.mlfqQuantums] },
  history: [],
  processes: null,
});

const num = (value: unknown, fallback: number, min: number, max: number) => {
  const x = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(x)) return fallback;
  return Math.min(max, Math.max(min, Math.round(x)));
};

function cleanOptions(input: unknown): SimOptions {
  const raw = (input ?? {}) as Partial<SimOptions>;
  const base = DEFAULT_STORED.options;
  const quantums = Array.isArray(raw.mlfqQuantums) && raw.mlfqQuantums.length > 0
    ? raw.mlfqQuantums.map((q) => num(q, 2, 1, 1000))
    : [...base.mlfqQuantums];
  return {
    algorithm: typeof raw.algorithm === "string" ? (raw.algorithm as SimOptions["algorithm"]) : base.algorithm,
    timeQuantum: num(raw.timeQuantum, base.timeQuantum, 1, 1000),
    higherNumberHigherPriority: raw.higherNumberHigherPriority === true,
    tieBreak: raw.tieBreak === "pid" ? "pid" : "arrival",
    aging: raw.aging === true,
    agingThreshold: num(raw.agingThreshold, base.agingThreshold, 1, 1000),
    mlqIntra: raw.mlqIntra === "SJF" || raw.mlqIntra === "RR" ? raw.mlqIntra : "FCFS",
    mlfqQuantums: quantums,
  };
}

const MAX_KEPT_PROCESSES = 200;

/** The five-process demo set shipped by older versions of the app. */
const DEMO_SIGNATURE = "P1:0:7|P2:2:4|P3:4:1|P4:5:4|P5:6:3";

function isDemoSet(list: ProcessInput[]): boolean {
  return list.map((p) => `${p.pid}:${p.arrival}:${p.burst}`).join("|") === DEMO_SIGNATURE;
}

/** Rebuild a stored process list, dropping anything the engine could not schedule. */
function cleanProcesses(input: unknown): ProcessInput[] | null {
  if (!Array.isArray(input)) return null;
  const seen = new Set<string>();
  const out: ProcessInput[] = [];
  for (const row of input) {
    const p = row as Partial<ProcessInput> | null;
    if (!p || typeof p.pid !== "string" || !p.pid.trim()) continue;
    const pid = p.pid.trim();
    if (seen.has(pid.toLowerCase())) continue;
    const arrival = num(p.arrival, 0, 0, 1000);
    const burst = Math.max(0.5, Math.min(1000, Number.isFinite(Number(p.burst)) ? Number(p.burst) : 1));
    seen.add(pid.toLowerCase());
    out.push({
      pid,
      arrival,
      burst,
      priority: num(p.priority, 0, 0, 1000),
      queue: num(p.queue, 1, 1, 3),
    });
    if (out.length >= MAX_KEPT_PROCESSES) break;
  }
  return out.length ? out : null;
}

/** A saved run is only usable if every number the screens read really exists. */
function cleanEntry(input: unknown): HistoryEntry | null {
  const e = input as Partial<HistoryEntry> | null;
  if (!e || typeof e !== "object") return null;
  if (typeof e.id !== "string" || typeof e.algorithm !== "string") return null;
  if (!Array.isArray(e.processes) || e.processes.length === 0) return null;
  const processes = e.processes
    .filter((p) => p && typeof p.pid === "string" && Number.isFinite(p.arrival) && Number.isFinite(p.burst))
    .map((p) => ({
      pid: p.pid,
      arrival: num(p.arrival, 0, 0, 1e6),
      burst: num(p.burst, 1, 1, 1e6),
      priority: num(p.priority, 0, 0, 1e6),
      queue: num(p.queue, 1, 1, 8),
    }));
  if (processes.length === 0) return null;
  const m = (e.metrics ?? {}) as Record<string, unknown>;
  const numField = (key: string) => {
    const v = m[key];
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  };
  return {
    id: e.id,
    savedAt: typeof e.savedAt === "string" ? e.savedAt : new Date().toISOString(),
    label: typeof e.label === "string" && e.label.trim() ? e.label : "Saved run",
    algorithm: e.algorithm as HistoryEntry["algorithm"],
    algorithmLabel: typeof e.algorithmLabel === "string" ? e.algorithmLabel : (e.algorithm as string),
    processes,
    metrics: {
      count: numField("count"),
      avgWaiting: numField("avgWaiting"),
      avgTurnaround: numField("avgTurnaround"),
      avgResponse: numField("avgResponse"),
      avgNormalizedTurnaround: numField("avgNormalizedTurnaround"),
      cpuUtilization: numField("cpuUtilization"),
      throughput: numField("throughput"),
      busyTime: numField("busyTime"),
      idleTime: numField("idleTime"),
      totalTime: numField("totalTime"),
      contextSwitches: numField("contextSwitches"),
    },
  };
}

export function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return freshDefault();
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (!parsed || typeof parsed !== "object") return freshDefault();
    const history = Array.isArray(parsed.history)
      ? parsed.history.map(cleanEntry).filter((e): e is HistoryEntry => e !== null).slice(0, 40)
      : [];
    // versions that shipped fake demo processes are cleansed here so no invented
    // numbers ever reappear in the app after an upgrade
    const processes = Array.isArray(parsed.processes) ? cleanProcesses(parsed.processes) : null;
    const safeProcesses = processes && processes.length > 0 && isDemoSet(processes) ? [] : processes;
    return {
      theme: parsed.theme === "dark" ? "dark" : "light",
      options: cleanOptions(parsed.options),
      history,
      processes: safeProcesses,
    };
  } catch {
    return freshDefault();
  }
}

export function saveState(state: StoredState) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, history: state.history.slice(0, 40) }));
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    return;
  }
}
