import {
  ALGORITHMS,
  DEFAULT_OPTIONS,
  type AlgorithmId,
  type Metrics,
  type ProcessInput,
  type ProcessResult,
  type ScheduleOptions,
  type ScheduleResult,
  type TimelineSegment,
  type TraceStep,
} from "./types";

interface Ctx {
  procs: ProcessInput[];
  options: ScheduleOptions;
  timeline: TimelineSegment[];
  trace: TraceStep[];
  remaining: Record<string, number>;
  firstStart: Record<string, number>;
  completion: Record<string, number>;
  arrivedSeen: Set<string>;
}

function higherPriority(a: ProcessInput, b: ProcessInput, smaller: boolean): number {
  if (a.priority === b.priority) return 0;
  return smaller ? a.priority - b.priority : b.priority - a.priority;
}

function tie(a: ProcessInput, b: ProcessInput, rule: ScheduleOptions["tieBreak"]): number {
  if (rule === "pid") return a.pid.localeCompare(b.pid);
  if (a.arrival !== b.arrival) return a.arrival - b.arrival;
  return a.pid.localeCompare(b.pid);
}

/** Rounds away floating-point dust so the timeline reads cleanly. */
const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

function push(ctx: Ctx, pid: string, start: number, end: number) {
  const left = ctx.remaining[pid] ?? 0;
  const capped = Math.min(end, start + Math.max(0, left));
  const from = round6(start);
  const to = round6(capped);
  if (!(to > from)) return;
  const last = ctx.timeline[ctx.timeline.length - 1];
  if (last && last.pid === pid && last.end === from) {
    last.end = to;
  } else {
    ctx.timeline.push({ pid, start: from, end: to });
  }
  if (ctx.firstStart[pid] === undefined) ctx.firstStart[pid] = from;
  ctx.remaining[pid] = Math.max(0, round6(left - (to - from)));
}

function idle(ctx: Ctx, start: number, end: number) {
  if (!(end > start)) return;
  const last = ctx.timeline[ctx.timeline.length - 1];
  if (last && last.pid === "IDLE" && last.end === round6(start)) {
    last.end = round6(end);
    return;
  }
  ctx.timeline.push({ pid: "IDLE", start: round6(start), end: round6(end) });
}

function snapshot(ctx: Ctx, time: number, pid: string | null, endTime: number, extra: Partial<TraceStep>): TraceStep {
  const arrived = ctx.procs.filter((p) => p.arrival <= time).map((p) => p.pid);
  const ready = ctx.procs
    .filter((p) => p.arrival <= time && (ctx.remaining[p.pid] ?? 0) > 0 && p.pid !== pid)
    .map((p) => p.pid);
  return {
    time,
    pid,
    endTime,
    arrived,
    ready,
    remaining: { ...ctx.remaining },
    reason: "",
    preempted: null,
    completed: [],
    ...extra,
  };
}

const sortByArrival = (list: ProcessInput[], rule: ScheduleOptions["tieBreak"]) =>
  [...list].sort((a, b) => a.arrival - b.arrival || tie(a, b, rule));

/**
 * Final safety net: every block starts exactly where the previous one ended.
 * Floating point dust (or a slice of 0 length) can otherwise leave a gap that
 * makes the drawn timeline look broken.
 */
function stitch(timeline: TimelineSegment[]): TimelineSegment[] {
  const clean: TimelineSegment[] = [];
  for (const seg of timeline) {
    const start = clean.length > 0 ? clean[clean.length - 1].end : round6(seg.start);
    const end = round6(seg.end);
    if (!(end > start)) continue;
    const last = clean[clean.length - 1];
    if (last && last.pid === seg.pid) {
      last.end = end;
    } else {
      clean.push({ pid: seg.pid, start, end });
    }
  }
  return clean;
}

/** Non-preemptive generic: picker chooses among ready processes. */
function nonPreemptive(ctx: Ctx, picker: (ready: ProcessInput[]) => ProcessInput | null, reason: (p: ProcessInput) => string) {
  const order = sortByArrival(ctx.procs, ctx.options.tieBreak);
  let time = 0;
  let done = 0;
  const total = ctx.procs.length;
  while (done < total) {
    const ready = order.filter((p) => p.arrival <= time && (ctx.remaining[p.pid] ?? 0) > 0);
    if (ready.length === 0) {
      const next = order.find((p) => (ctx.remaining[p.pid] ?? 0) > 0);
      if (!next) break;
      idle(ctx, time, next.arrival);
      ctx.trace.push(snapshot(ctx, time, null, next.arrival, { reason: "CPU idle, no process has arrived yet." }));
      time = next.arrival;
      continue;
    }
    const chosen = picker(ready) as ProcessInput;
    const start = time;
    const end = start + (ctx.remaining[chosen.pid] ?? 0);
    push(ctx, chosen.pid, start, end);
    ctx.completion[chosen.pid] = end;
    done += 1;
    ctx.trace.push(
      snapshot(ctx, start, chosen.pid, end, {
        reason: reason(chosen),
        completed: [chosen.pid],
        remaining: { ...ctx.remaining },
      }),
    );
    time = end;
  }
}

function fcfs(ctx: Ctx) {
  nonPreemptive(
    ctx,
    (ready) => [...ready].sort((a, b) => a.arrival - b.arrival || tie(a, b, ctx.options.tieBreak))[0] ?? null,
    (p) => `${p.pid} has the earliest arrival time among ready processes (FCFS).`,
  );
}

function sjf(ctx: Ctx) {
  nonPreemptive(
    ctx,
    (ready) =>
      [...ready].sort((a, b) => a.burst - b.burst || tie(a, b, ctx.options.tieBreak))[0] ?? null,
    (p) => `${p.pid} has the shortest burst time (${p.burst}) among ready processes (SJF).`,
  );
}

function priorityNp(ctx: Ctx) {
  nonPreemptive(
    ctx,
    (ready) =>
      [...ready].sort(
        (a, b) => higherPriority(a, b, ctx.options.smallerIsHigher) || tie(a, b, ctx.options.tieBreak),
      )[0] ?? null,
    (p) => `${p.pid} has the highest priority value (${p.priority}) among ready processes.`,
  );
}

/** Preemptive loop shared by SRTF, preemptive priority and RR-style choosers. */
function preemptiveLoop(ctx: Ctx, chooser: (ctx: Ctx, time: number, current: string | null) => { pid: string | null; runFor: number; reason: string; preempted?: string | null }) {
  let time = 0;
  let current: string | null = null;
  const total = ctx.procs.length;
  let completedCount = 0;
  const order = sortByArrival(ctx.procs, ctx.options.tieBreak);
  let guard = 0;
  while (completedCount < total && guard < 100000) {
    guard += 1;
    const remainingAll = order.filter((p) => (ctx.remaining[p.pid] ?? 0) > 0);
    if (remainingAll.length === 0) break;
    const arrived = remainingAll.filter((p) => p.arrival <= time);
    if (arrived.length === 0) {
      const next = remainingAll.reduce((a, b) => (a.arrival <= b.arrival ? a : b));
      idle(ctx, time, next.arrival);
      ctx.trace.push(snapshot(ctx, time, null, next.arrival, { reason: "CPU idle until the next process arrives." }));
      time = next.arrival;
      current = null;
      continue;
    }
    const decision = chooser(ctx, time, current);
    if (!decision.pid) {
      const next = remainingAll.reduce((a, b) => (a.arrival <= b.arrival ? a : b));
      idle(ctx, time, next.arrival);
      time = next.arrival;
      continue;
    }
    current = decision.pid;
    const end = time + decision.runFor;
    push(ctx, current, time, end);
    const finished = (ctx.remaining[current] ?? 0) <= 0;
    if (finished) {
      ctx.completion[current] = end;
      completedCount += 1;
    }
    ctx.trace.push(
      snapshot(ctx, time, current, end, {
        reason: decision.reason,
        preempted: decision.preempted ?? null,
        completed: finished ? [current] : [],
        remaining: { ...ctx.remaining },
      }),
    );
    time = end;
    if (finished) current = null;
  }
}

function srtf(ctx: Ctx) {
  preemptiveLoop(ctx, (c, time, current) => {
    const remainingAll = c.procs.filter((p) => p.arrival <= time && (c.remaining[p.pid] ?? 0) > 0);
    const best = [...remainingAll].sort(
      (a, b) =>
        (c.remaining[a.pid] ?? 0) - (c.remaining[b.pid] ?? 0) || tie(a, b, c.options.tieBreak),
    )[0];
    const runFor = Math.min(c.remaining[best.pid] ?? 0, remainingUntilNextArrival(c, time));
    return {
      pid: best.pid,
      runFor: Math.max(runFor, 0.0001),
      reason: `${best.pid} has the shortest remaining time (${c.remaining[best.pid]}).`,
      preempted: current && current !== best.pid ? current : null,
    };
  });
}

function remainingUntilNextArrival(ctx: Ctx, time: number): number {
  const future = ctx.procs
    .filter((p) => p.arrival > time && (ctx.remaining[p.pid] ?? 0) > 0)
    .map((p) => p.arrival - time)
    .sort((a, b) => a - b);
  return future.length > 0 ? future[0] : Number.POSITIVE_INFINITY;
}

function priorityP(ctx: Ctx) {
  preemptiveLoop(ctx, (c, time, current) => {
    const ready = c.procs.filter((p) => p.arrival <= time && (c.remaining[p.pid] ?? 0) > 0);
    const aged = ready.map((p) => {
      if (!c.options.aging) return p;
      const waited = time - p.arrival;
      const step = Math.max(1, Math.floor(c.options.agingThreshold || 5));
      const bump = Math.floor(waited / step);
      return { ...p, priority: c.options.smallerIsHigher ? p.priority - bump : p.priority + bump };
    });
    const best = [...aged].sort(
      (a, b) => higherPriority(a, b, c.options.smallerIsHigher) || tie(a, b, c.options.tieBreak),
    )[0];
    const original = ready.find((p) => p.pid === best.pid) as ProcessInput;
    const runFor = Math.min(c.remaining[best.pid] ?? 0, remainingUntilNextArrival(c, time));
    return {
      pid: original.pid,
      runFor: Math.max(runFor, 0.0001),
      reason: `${original.pid} has the highest priority (${original.priority})${c.options.aging ? ", with aging applied" : ""}.`,
      preempted: current && current !== original.pid ? current : null,
    };
  });
}

function roundRobin(ctx: Ctx) {
  const order = sortByArrival(ctx.procs, ctx.options.tieBreak);
  const q = Math.max(1, ctx.options.quantum);
  let time = 0;
  const ready: string[] = [];
  let index = 0;
  let completed = 0;
  let lastPid: string | null = null;
  while (completed < ctx.procs.length) {
    while (index < order.length && order[index].arrival <= time) {
      ready.push(order[index].pid);
      index += 1;
    }
    if (ready.length === 0) {
      if (index >= order.length) break;
      idle(ctx, time, order[index].arrival);
      ctx.trace.push(snapshot(ctx, time, null, order[index].arrival, { reason: "Ready queue empty, CPU idles." }));
      time = order[index].arrival;
      continue;
    }
    const pid = ready.shift() as string;
    const runFor = Math.min(q, ctx.remaining[pid] ?? 0);
    const end = time + runFor;
    push(ctx, pid, time, end);
    while (index < order.length && order[index].arrival <= end) {
      ready.push(order[index].pid);
      index += 1;
    }
    const finished = (ctx.remaining[pid] ?? 0) <= 0;
    if (finished) {
      ctx.completion[pid] = end;
      completed += 1;
    } else {
      ready.push(pid);
    }
    ctx.trace.push(
      snapshot(ctx, time, pid, end, {
        reason: finished
          ? `${pid} used ${runFor} units and finished within its quantum of ${q}.`
          : `${pid} used its full quantum of ${q} and goes to the back of the queue.`,
        preempted: lastPid && lastPid !== pid ? lastPid : null,
        completed: finished ? [pid] : [],
        remaining: { ...ctx.remaining },
      }),
    );
    lastPid = pid;
    time = end;
  }
}

function mlq(ctx: Ctx) {
  const queues = Math.max(1, ctx.options.queues);
  let time = 0;
  let completed = 0;
  const order = sortByArrival(ctx.procs, ctx.options.tieBreak);
  let index = 0;
  let lastPid: string | null = null;
  while (completed < ctx.procs.length) {
    while (index < order.length && order[index].arrival <= time) index += 1;
    const pending = ctx.procs.filter((p) => p.arrival <= time && (ctx.remaining[p.pid] ?? 0) > 0);
    if (pending.length === 0) {
      if (index >= order.length) break;
      idle(ctx, time, order[index].arrival);
      ctx.trace.push(snapshot(ctx, time, null, order[index].arrival, { reason: "CPU idles, no process has arrived." }));
      time = order[index].arrival;
      continue;
    }
    let queueLevel = 0;
    for (let q = 0; q < queues; q += 1) {
      if (pending.some((p) => Math.min(Math.max(p.queue, 1), queues) === q + 1)) {
        queueLevel = q;
        break;
      }
    }
    const inQueue = pending.filter((p) => Math.min(Math.max(p.queue, 1), queues) === queueLevel + 1);
    const policy = ctx.options.queuePolicies[queueLevel] ?? "FCFS";
    const chosen =
      policy === "SJF"
        ? [...inQueue].sort((a, b) => a.burst - b.burst || tie(a, b, ctx.options.tieBreak))[0]
        : [...inQueue].sort((a, b) => a.arrival - b.arrival || tie(a, b, ctx.options.tieBreak))[0];
    const slice = policy === "RR" ? Math.min(Math.max(1, ctx.options.queueQuantum), ctx.remaining[chosen.pid] ?? 0) : ctx.remaining[chosen.pid] ?? 0;
    const end = time + slice;
    push(ctx, chosen.pid, time, end);
    const finished = (ctx.remaining[chosen.pid] ?? 0) <= 0;
    if (finished) {
      ctx.completion[chosen.pid] = end;
      completed += 1;
    }
    ctx.trace.push(
      snapshot(ctx, time, chosen.pid, end, {
        reason: `Queue ${queueLevel + 1} is the highest queue with a ready process; ${policy} picks ${chosen.pid}.`,
        preempted: lastPid && lastPid !== chosen.pid ? lastPid : null,
        completed: finished ? [chosen.pid] : [],
        remaining: { ...ctx.remaining },
      }),
    );
    lastPid = chosen.pid;
    time = end;
    if (!(slice > 0)) time += 0.0001;
  }
}

function mlfq(ctx: Ctx) {
  const quanta = (ctx.options.mlfqQuanta.length > 0 ? ctx.options.mlfqQuanta : [2, 4, 8]).map((q) => Math.max(1, q));
  const levels = quanta.length;
  const boost = Math.max(0, Math.floor(ctx.options.boostInterval || 0));
  let lastBoost = 0;
  const level: Record<string, number> = {};
  ctx.procs.forEach((p) => (level[p.pid] = 0));
  const order = sortByArrival(ctx.procs, ctx.options.tieBreak);
  let index = 0;
  let time = 0;
  let completed = 0;
  let lastPid: string | null = null;
  const queueOf: Record<number, string[]> = {};
  for (let i = 0; i < levels; i += 1) queueOf[i] = [];
  while (completed < ctx.procs.length) {
    while (index < order.length && order[index].arrival <= time) {
      queueOf[0].push(order[index].pid);
      level[order[index].pid] = 0;
      index += 1;
    }
    // priority boost: every waiting process goes back to the top queue, so nothing starves
    if (boost > 0 && time - lastBoost >= boost) {
      for (let i = 1; i < levels; i += 1) {
        for (const pid of queueOf[i]) {
          if ((ctx.remaining[pid] ?? 0) > 0) {
            queueOf[0].push(pid);
            level[pid] = 0;
          }
        }
        queueOf[i] = [];
      }
      lastBoost = time;
    }
    let runnable = -1;
    for (let i = 0; i < levels; i += 1) {
      queueOf[i] = queueOf[i].filter((pid) => (ctx.remaining[pid] ?? 0) > 0);
      if (queueOf[i].length > 0) {
        runnable = i;
        break;
      }
    }
    if (runnable === -1) {
      if (index >= order.length) break;
      idle(ctx, time, order[index].arrival);
      ctx.trace.push(snapshot(ctx, time, null, order[index].arrival, { reason: "All queues empty, CPU idles." }));
      time = order[index].arrival;
      continue;
    }
    const pid = queueOf[runnable][0];
    const runFor = Math.min(quanta[runnable], ctx.remaining[pid] ?? 0);
    const end = time + runFor;
    push(ctx, pid, time, end);
    const finished = (ctx.remaining[pid] ?? 0) <= 0;
    // demote BEFORE pulling in arrivals, so a job that just used its full quantum
    // cannot slip back into the top queue when the loop refreshes it
    let note = "";
    if (finished) {
      queueOf[runnable] = queueOf[runnable].filter((p) => p !== pid);
      ctx.completion[pid] = end;
      completed += 1;
    } else {
      queueOf[runnable] = queueOf[runnable].filter((p) => p !== pid);
      const newLevel = Math.min(levels - 1, runnable + 1);
      queueOf[newLevel].push(pid);
      level[pid] = newLevel;
      note = newLevel !== runnable ? `${pid} used its full quantum and drops to queue ${newLevel + 1}.` : `${pid} stays in the lowest queue.`;
    }
    while (index < order.length && order[index].arrival <= end) {
      queueOf[0].push(order[index].pid);
      level[order[index].pid] = 0;
      index += 1;
    }
    ctx.trace.push(
      snapshot(ctx, time, pid, end, {
        reason: `${pid} was at the front of queue ${runnable + 1} (quantum ${quanta[runnable]}).`,
        preempted: lastPid && lastPid !== pid ? lastPid : null,
        completed: finished ? [pid] : [],
        remaining: { ...ctx.remaining },
        note,
      }),
    );
    lastPid = pid;
    time = end;
  }
}

export function computeMetrics(procs: ProcessResult[], timeline: TimelineSegment[]): Metrics {
  if (procs.length === 0) {
    return {
      count: 0,
      avgWaiting: 0,
      avgTurnaround: 0,
      avgResponse: 0,
      avgNormalizedTurnaround: 0,
      cpuUtilization: 0,
      throughput: 0,
      busyTime: 0,
      idleTime: 0,
      totalTime: 0,
      contextSwitches: 0,
    };
  }
  const n = procs.length;
  const sum = (f: (p: ProcessResult) => number) => procs.reduce((a, p) => a + f(p), 0);
  const busyTime = timeline.filter((s) => s.pid !== "IDLE").reduce((a, s) => a + (s.end - s.start), 0);
  const start = timeline.length > 0 ? timeline[0].start : 0;
  const end = timeline.length > 0 ? timeline[timeline.length - 1].end : 0;
  const totalTime = end - start;
  let switches = 0;
  const running = timeline.filter((s) => s.pid !== "IDLE");
  for (let i = 1; i < running.length; i += 1) {
    if (running[i].pid !== running[i - 1].pid) switches += 1;
  }
  return {
    count: n,
    avgWaiting: sum((p) => p.waiting) / n,
    avgTurnaround: sum((p) => p.turnaround) / n,
    avgResponse: sum((p) => p.response) / n,
    avgNormalizedTurnaround: sum((p) => p.normalizedTurnaround) / n,
    cpuUtilization: totalTime > 0 ? (busyTime / totalTime) * 100 : 0,
    throughput: totalTime > 0 ? n / totalTime : 0,
    busyTime,
    idleTime: Math.max(0, totalTime - busyTime),
    totalTime,
    contextSwitches: switches,
  };
}

/**
 * Sanitises a process list so the engine can never be handed infinite loops,
 * NaN maths or duplicate IDs (the engine keys its timers by process ID).
 */
export function normaliseProcesses(procs: ProcessInput[]): ProcessInput[] {
  const used = new Set<string>();
  return procs.map((p, i) => {
    const base = (p.pid ?? "").toString().trim() || `P${i + 1}`;
    let pid = base;
    let suffix = 2;
    while (used.has(pid.toLowerCase())) {
      pid = `${base}-${suffix}`;
      suffix += 1;
    }
    used.add(pid.toLowerCase());
    const num = (v: unknown, fallback: number) => {
      const x = typeof v === "number" ? v : Number(v);
      return Number.isFinite(x) ? x : fallback;
    };
    // Burst and arrival keep their decimals (a burst of 0.5 is a real, schedulable
    // request); only the clamps guarantee the engine never sees 0, NaN or Infinity.
    const clamp = (v: number, min: number, max: number) => round6(Math.min(max, Math.max(min, v)));
    const burst = clamp(num(p.burst, 1), 0.000001, 1e6);
    const arrival = clamp(num(p.arrival, 0), 0, 1e6);
    const priority = Math.round(num(p.priority, 0));
    const queue = Math.max(1, Math.round(num(p.queue, 1)));
    return { pid, arrival, burst, priority, queue };
  });
}

export function validateProcesses(procs: ProcessInput[]): string[] {
  const errors: string[] = [];
  if (!Array.isArray(procs) || procs.length === 0) {
    errors.push("Add at least one process before running a simulation.");
    return errors;
  }
  const seen = new Set<string>();
  procs.forEach((p) => {
    const pid = (p.pid ?? "").toString().trim();
    if (!pid) errors.push("Every process needs an ID.");
    if (pid && seen.has(pid.toLowerCase())) errors.push(`Duplicate process ID: ${pid}.`);
    if (pid) seen.add(pid.toLowerCase());
    if (!Number.isFinite(p.arrival) || p.arrival < 0) errors.push(`${pid || "A process"}: arrival time must be 0 or more.`);
    if (!Number.isFinite(p.burst) || p.burst <= 0) errors.push(`${pid || "A process"}: burst time must be greater than 0.`);
    if (!Number.isFinite(p.priority) || p.priority < 0) errors.push(`${pid || "A process"}: priority must be 0 or more.`);
  });
  return errors;
}

export function runAlgorithm(
  processes: ProcessInput[],
  algorithm: AlgorithmId,
  optionsInput?: Partial<ScheduleOptions>,
): ScheduleResult {
  const raw: ScheduleOptions = { ...DEFAULT_OPTIONS, ...(optionsInput ?? {}) };
  // a hostile or hand-edited setting can never break the engine
  const options: ScheduleOptions = {
    ...raw,
    quantum: Math.max(1, Math.round(Number.isFinite(raw.quantum) ? raw.quantum : DEFAULT_OPTIONS.quantum)),
    queueQuantum: Math.max(1, Math.round(Number.isFinite(raw.queueQuantum) ? raw.queueQuantum : DEFAULT_OPTIONS.queueQuantum)),
    queues: Math.min(8, Math.max(1, Math.round(Number.isFinite(raw.queues) ? raw.queues : 3))),
    mlfqQuanta:
      Array.isArray(raw.mlfqQuanta) && raw.mlfqQuanta.length > 0
        ? raw.mlfqQuanta.map((q) => Math.max(1, Math.round(Number.isFinite(q) ? q : 1)))
        : DEFAULT_OPTIONS.mlfqQuanta,
    boostInterval: Math.max(0, Math.round(Number.isFinite(raw.boostInterval) ? raw.boostInterval : 0)),
    agingThreshold: Math.max(1, Math.round(Number.isFinite(raw.agingThreshold) ? raw.agingThreshold : 1)),
  };
  const procs = normaliseProcesses(Array.isArray(processes) ? processes : []);
  const ctx: Ctx = {
    procs,
    options,
    timeline: [],
    trace: [],
    remaining: {},
    firstStart: {},
    completion: {},
    arrivedSeen: new Set(),
  };
  procs.forEach((p) => {
    ctx.remaining[p.pid] = p.burst;
  });

  switch (algorithm) {
    case "FCFS":
      fcfs(ctx);
      break;
    case "SJF":
      sjf(ctx);
      break;
    case "SRTF":
      srtf(ctx);
      break;
    case "PRIORITY_NP":
      priorityNp(ctx);
      break;
    case "PRIORITY_P":
      priorityP(ctx);
      break;
    case "RR":
      roundRobin(ctx);
      break;
    case "MLQ":
      mlq(ctx);
      break;
    case "MLFQ":
      mlfq(ctx);
      break;
    default:
      fcfs(ctx);
  }

  const timeline = stitch(ctx.timeline);
  const results: ProcessResult[] = procs.map((p) => {
    const ran = ctx.firstStart[p.pid] !== undefined;
    const completion = ctx.completion[p.pid] ?? (ran ? (ctx.firstStart[p.pid] as number) + p.burst : p.arrival);
    const turnaround = Math.max(0, round6(completion - p.arrival));
    const waiting = Math.max(0, round6(turnaround - p.burst));
    const firstStart = ctx.firstStart[p.pid] ?? p.arrival;
    return {
      pid: p.pid,
      arrival: p.arrival,
      burst: p.burst,
      priority: p.priority,
      queue: p.queue,
      completion: round6(completion),
      turnaround,
      waiting,
      response: Math.max(0, round6(firstStart - p.arrival)),
      firstStart,
      normalizedTurnaround: p.burst > 0 ? round6(turnaround / p.burst) : 0,
    };
  });

  const meta = ALGORITHMS.find((a) => a.id === algorithm);
  return {
    algorithm,
    algorithmLabel: meta ? meta.short : algorithm,
    options,
    timeline,
    processes: results,
    metrics: computeMetrics(results, timeline),
    trace: ctx.trace,
  };
}

export function compareAlgorithms(processes: ProcessInput[], options?: Partial<ScheduleOptions>): ScheduleResult[] {
  const safe = Array.isArray(processes) && processes.length > 0 ? processes : null;
  if (!safe) return [];
  return ALGORITHMS.map((a) => runAlgorithm(safe, a.id, options));
}
