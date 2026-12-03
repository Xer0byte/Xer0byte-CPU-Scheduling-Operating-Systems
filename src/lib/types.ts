export type AlgorithmId =
  | "FCFS"
  | "SJF"
  | "SRTF"
  | "PRIORITY_NP"
  | "PRIORITY_P"
  | "RR"
  | "MLQ"
  | "MLFQ";

export interface ProcessInput {
  pid: string;
  arrival: number;
  burst: number;
  priority: number;
  queue: number;
}

export interface TimelineSegment {
  pid: string;
  start: number;
  end: number;
}

export interface ProcessResult {
  pid: string;
  arrival: number;
  burst: number;
  priority: number;
  queue: number;
  completion: number;
  turnaround: number;
  waiting: number;
  response: number;
  firstStart: number;
  normalizedTurnaround: number;
}

export interface Metrics {
  count: number;
  avgWaiting: number;
  avgTurnaround: number;
  avgResponse: number;
  avgNormalizedTurnaround: number;
  cpuUtilization: number;
  throughput: number;
  busyTime: number;
  idleTime: number;
  totalTime: number;
  contextSwitches: number;
}

export interface TraceStep {
  time: number;
  pid: string | null;
  endTime: number;
  arrived: string[];
  ready: string[];
  remaining: Record<string, number>;
  reason: string;
  preempted: string | null;
  completed: string[];
  note?: string;
}

export interface ScheduleResult {
  algorithm: AlgorithmId;
  algorithmLabel: string;
  options: ScheduleOptions;
  timeline: TimelineSegment[];
  processes: ProcessResult[];
  metrics: Metrics;
  trace: TraceStep[];
}

export interface ScheduleOptions {
  quantum: number;
  /** true = smaller number means higher priority */
  smallerIsHigher: boolean;
  /** tie-break rule when everything else is equal */
  tieBreak: "arrival" | "pid";
  /** optional aging in priority scheduling */
  aging: boolean;
  /** waiting units of one priority bump when aging is on */
  agingThreshold: number;
  /** MLQ: queue count */
  queues: number;
  /** MLQ: intra-queue policy per queue */
  queuePolicies: Array<"FCFS" | "SJF" | "RR">;
  /** MLQ: quantum for queues using RR */
  queueQuantum: number;
  /** MLQ: strict fixed priority between queues */
  interQueueStrict: boolean;
  /** MLFQ quanta per queue */
  mlfqQuanta: number[];
  /** MLFQ priority boost interval (0 = off) */
  boostInterval: number;
}

/** The settings a user can change in the app, mapped onto engine options at run time. */
export interface SimOptions {
  algorithm: AlgorithmId;
  timeQuantum: number;
  higherNumberHigherPriority: boolean;
  tieBreak: "arrival" | "pid";
  aging: boolean;
  agingThreshold: number;
  mlqIntra: "FCFS" | "SJF" | "RR";
  mlfqQuantums: number[];
}

export interface HistoryEntry {
  id: string;
  savedAt: string;
  label: string;
  algorithm: AlgorithmId;
  algorithmLabel: string;
  processes: ProcessInput[];
  metrics: Metrics;
}

export const DEFAULT_OPTIONS: ScheduleOptions = {
  quantum: 2,
  smallerIsHigher: true,
  tieBreak: "arrival",
  aging: false,
  agingThreshold: 5,
  queues: 3,
  queuePolicies: ["FCFS", "FCFS", "FCFS"],
  queueQuantum: 2,
  interQueueStrict: true,
  mlfqQuanta: [2, 4, 8],
  boostInterval: 0,
};

export const ALGORITHMS: Array<{
  id: AlgorithmId;
  label: string;
  type: string;
  short: string;
}> = [
  { id: "FCFS", label: "FCFS", type: "Non-preemptive", short: "First Come First Serve" },
  { id: "SJF", label: "SJF", type: "Non-preemptive", short: "Shortest Job First" },
  { id: "SRTF", label: "SRTF", type: "Preemptive", short: "Shortest Remaining Time First" },
  { id: "PRIORITY_NP", label: "Priority (NP)", type: "Non-preemptive", short: "Non-preemptive priority" },
  { id: "PRIORITY_P", label: "Priority (P)", type: "Preemptive", short: "Preemptive priority" },
  { id: "RR", label: "Round Robin", type: "Preemptive", short: "Fixed time quantum" },
  { id: "MLQ", label: "MLQ", type: "Non-preemptive between queues", short: "Multilevel Queue" },
  { id: "MLFQ", label: "MLFQ", type: "Preemptive", short: "Multilevel Feedback Queue" },
];

export const PROCESS_COLORS = [
  "#C5361A",
  "#23503C",
  "#1B6B61",
  "#7A4E1D",
  "#3C3C7A",
  "#6B1B4E",
  "#4B5751",
  "#8A6A12",
];

export function colorForPid(pid: string, index: number): string {
  const n = index >= 0 ? index : Array.from(pid).reduce((a, c) => a + c.charCodeAt(0), 0);
  return PROCESS_COLORS[n % PROCESS_COLORS.length];
}
