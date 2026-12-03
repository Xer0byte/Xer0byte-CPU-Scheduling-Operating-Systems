import { describe, expect, it } from "vitest";
import { runAlgorithm, computeMetrics, validateProcesses } from "../lib/scheduler";
import type { ProcessInput, TimelineSegment } from "../lib/types";

const sample: ProcessInput[] = [
  { pid: "P1", arrival: 0, burst: 7, priority: 2, queue: 1 },
  { pid: "P2", arrival: 2, burst: 4, priority: 1, queue: 1 },
  { pid: "P3", arrival: 4, burst: 1, priority: 3, queue: 2 },
  { pid: "P4", arrival: 5, burst: 4, priority: 2, queue: 2 },
  { pid: "P5", arrival: 6, burst: 3, priority: 4, queue: 3 },
];

const blocks = (t: TimelineSegment[]) =>
  t.map((s) => `${s.pid}:${s.start}-${s.end}`);

const byPid = (list: { pid: string; completion: number; turnaround: number; waiting: number; response: number }[]) =>
  Object.fromEntries(list.map((p) => [p.pid, p]));

describe("FCFS", () => {
  it("runs in arrival order with correct times", () => {
    const r = runAlgorithm(sample, "FCFS");
    expect(blocks(r.timeline)).toEqual([
      "P1:0-7",
      "P2:7-11",
      "P3:11-12",
      "P4:12-16",
      "P5:16-19",
    ]);
    const p = byPid(r.processes);
    expect(p.P1.turnaround).toBe(7);
    expect(p.P2.turnaround).toBe(9);
    expect(p.P2.waiting).toBe(5);
    expect(p.P3.turnaround).toBe(8);
    expect(p.P5.completion).toBe(19);
    expect(r.metrics.avgWaiting).toBeCloseTo((0 + 5 + 7 + 7 + 10) / 5, 5);
    expect(r.metrics.cpuUtilization).toBe(100);
  });
});

describe("SJF non-preemptive", () => {
  it("picks the shortest burst among arrived processes", () => {
    const r = runAlgorithm(sample, "SJF");
    // at t=0 only P1 ready -> runs to 7; then P2(4),P3(1),P4(4),P5(3) -> P3,P5,P2,P4
    expect(blocks(r.timeline)).toEqual([
      "P1:0-7",
      "P3:7-8",
      "P5:8-11",
      "P2:11-15",
      "P4:15-19",
    ]);
    const p = byPid(r.processes);
    expect(p.P3.completion).toBe(8);
    expect(p.P3.waiting).toBe(3);
    expect(p.P5.waiting).toBe(2);
  });
});

describe("SRTF preemptive", () => {
  it("preempts for a shorter remaining time", () => {
    const r = runAlgorithm(sample, "SRTF");
    // P1 0-2, P2 (4) arrives at 2 but P1 remaining 5 -> P1 continues to 4
    // at 4 P3 burst 1 -> runs 4-5; then P4(4) at 5, P2 remaining 4 -> P2 5-6?
    expect(blocks(r.timeline)).toEqual([
      "P1:0-2",
      "P2:2-4",
      "P3:4-5",
      "P2:5-7",
      "P5:7-10",
      "P4:10-14",
      "P1:14-19",
    ]);
    const p = byPid(r.processes);
    expect(p.P1.completion).toBe(19);
    expect(p.P2.completion).toBe(7);
    expect(p.P3.completion).toBe(5);
    expect(p.P4.completion).toBe(14);
    expect(p.P5.completion).toBe(10);
    const busy = r.timeline.filter((s) => s.pid !== "IDLE").reduce((a, s) => a + (s.end - s.start), 0);
    expect(busy).toBe(19);
    expect(r.metrics.cpuUtilization).toBe(100);
  });
});

describe("Priority", () => {
  const prio: ProcessInput[] = [
    { pid: "P1", arrival: 0, burst: 4, priority: 3, queue: 1 },
    { pid: "P2", arrival: 1, burst: 3, priority: 1, queue: 1 },
    { pid: "P3", arrival: 2, burst: 2, priority: 4, queue: 1 },
  ];

  it("non-preemptive runs the highest priority to completion", () => {
    const r = runAlgorithm(prio, "PRIORITY_NP", { smallerIsHigher: true });
    expect(blocks(r.timeline)).toEqual(["P1:0-4", "P2:4-7", "P3:7-9"]);
    expect(byPid(r.processes).P2.waiting).toBe(3);
  });

  it("higher number higher priority flips the order", () => {
    const r = runAlgorithm(prio, "PRIORITY_NP", { smallerIsHigher: false });
    expect(blocks(r.timeline)).toEqual(["P1:0-4", "P3:4-6", "P2:6-9"]);
  });

  it("preemptive priority interrupts for a better arrival", () => {
    const r = runAlgorithm(prio, "PRIORITY_P", { smallerIsHigher: true });
    expect(blocks(r.timeline)).toEqual(["P1:0-1", "P2:1-4", "P1:4-7", "P3:7-9"]);
    expect(byPid(r.processes).P1.completion).toBe(7);
  });
});

describe("Round Robin", () => {
  it("slices work by the quantum", () => {
    const set: ProcessInput[] = [
      { pid: "P1", arrival: 0, burst: 5, priority: 1, queue: 1 },
      { pid: "P2", arrival: 0, burst: 3, priority: 1, queue: 1 },
      { pid: "P3", arrival: 1, burst: 2, priority: 1, queue: 1 },
    ];
    const r = runAlgorithm(set, "RR", { quantum: 2 });
    expect(blocks(r.timeline)).toEqual([
      "P1:0-2",
      "P2:2-4",
      "P3:4-6",
      "P1:6-8",
      "P2:8-9",
      "P1:9-10",
    ]);
    const p = byPid(r.processes);
    expect(p.P1.completion).toBe(10);
    expect(p.P2.completion).toBe(9);
    expect(p.P3.completion).toBe(6);
    expect(p.P1.waiting).toBe(5);
    expect(p.P3.waiting).toBe(3);
  });
});

describe("MLQ", () => {
  it("serves higher queues first", () => {
    const set: ProcessInput[] = [
      { pid: "P1", arrival: 0, burst: 4, priority: 1, queue: 2 },
      { pid: "P2", arrival: 0, burst: 2, priority: 1, queue: 1 },
    ];
    const r = runAlgorithm(set, "MLQ", { queues: 3, queuePolicies: ["FCFS", "FCFS", "FCFS"] });
    expect(blocks(r.timeline)).toEqual(["P2:0-2", "P1:2-6"]);
  });
});

describe("MLFQ", () => {
  it("demotes a job that uses its full quantum", () => {
    const set: ProcessInput[] = [
      { pid: "P1", arrival: 0, burst: 6, priority: 1, queue: 1 },
      { pid: "P2", arrival: 0, burst: 2, priority: 1, queue: 1 },
    ];
    const r = runAlgorithm(set, "MLFQ", { mlfqQuanta: [2, 2, 4] });
    expect(blocks(r.timeline)).toEqual(["P1:0-2", "P2:2-4", "P1:4-8"]);
    expect(byPid(r.processes).P1.completion).toBe(8);
  });
});

describe("idle handling", () => {
  it("shows idle time before the first arrival", () => {
    const set: ProcessInput[] = [{ pid: "P1", arrival: 3, burst: 4, priority: 1, queue: 1 }];
    const r = runAlgorithm(set, "FCFS");
    expect(blocks(r.timeline)).toEqual(["IDLE:0-3", "P1:3-7"]);
    expect(r.metrics.idleTime).toBe(3);
    expect(r.metrics.busyTime).toBe(4);
    expect(r.metrics.cpuUtilization).toBeCloseTo(57.142857, 3);
    expect(byPid(r.processes).P1.waiting).toBe(0);
    expect(byPid(r.processes).P1.response).toBe(0);
  });

  it("handles simultaneous arrivals deterministically by PID", () => {
    const set: ProcessInput[] = [
      { pid: "P2", arrival: 0, burst: 3, priority: 1, queue: 1 },
      { pid: "P1", arrival: 0, burst: 3, priority: 1, queue: 1 },
    ];
    const a = runAlgorithm(set, "FCFS", { tieBreak: "pid" });
    const b = runAlgorithm([...set].reverse(), "FCFS", { tieBreak: "pid" });
    expect(blocks(a.timeline)).toEqual(["P1:0-3", "P2:3-6"]);
    expect(blocks(b.timeline)).toEqual(blocks(a.timeline));
  });
});

describe("metrics", () => {
  it("computes utilization, throughput and context switches from the timeline", () => {
    const timeline: TimelineSegment[] = [
      { pid: "P1", start: 0, end: 2 },
      { pid: "P2", start: 2, end: 4 },
      { pid: "IDLE", start: 4, end: 6 },
      { pid: "P1", start: 6, end: 8 },
    ];
    const procs = [
      { pid: "P1", arrival: 0, burst: 4, priority: 1, queue: 1, completion: 8, turnaround: 8, waiting: 4, response: 0, firstStart: 0, normalizedTurnaround: 2 },
      { pid: "P2", arrival: 0, burst: 2, priority: 1, queue: 1, completion: 4, turnaround: 4, waiting: 2, response: 2, firstStart: 2, normalizedTurnaround: 2 },
    ];
    const m = computeMetrics(procs, timeline);
    expect(m.busyTime).toBe(6);
    expect(m.idleTime).toBe(2);
    expect(m.totalTime).toBe(8);
    expect(m.cpuUtilization).toBeCloseTo(75, 5);
    expect(m.throughput).toBeCloseTo(0.25, 5);
    expect(m.avgWaiting).toBe(3);
    expect(m.avgTurnaround).toBe(6);
    expect(m.avgResponse).toBe(1);
    expect(m.contextSwitches).toBe(2);
  });

  it("returns zeros for an empty set", () => {
    const m = computeMetrics([], []);
    expect(m.count).toBe(0);
    expect(m.cpuUtilization).toBe(0);
  });
});

describe("validation", () => {
  it("flags duplicates and bad values", () => {
    const errors = validateProcesses([
      { pid: "P1", arrival: -1, burst: 0, priority: -2, queue: 1 },
      { pid: "P1", arrival: 0, burst: 1, priority: 1, queue: 1 },
    ]);
    expect(errors.length).toBeGreaterThanOrEqual(4);
  });

  it("passes a clean set", () => {
    expect(validateProcesses(sample)).toEqual([]);
  });
});

describe("every algorithm", () => {
  it("schedules all processes with no overlap and correct totals", () => {
    const ids = ["FCFS", "SJF", "SRTF", "PRIORITY_NP", "PRIORITY_P", "RR", "MLQ", "MLFQ"] as const;
    const total = sample.reduce((a, p) => a + p.burst, 0);
    for (const id of ids) {
      const r = runAlgorithm(sample, id);
      expect(r.processes.length).toBe(sample.length);
      const busy = r.timeline.filter((s) => s.pid !== "IDLE").reduce((a, s) => a + (s.end - s.start), 0);
      expect(busy).toBe(total);
      for (let i = 1; i < r.timeline.length; i += 1) {
        expect(r.timeline[i].start).toBe(r.timeline[i - 1].end);
      }
      for (const p of r.processes) {
        expect(p.completion).toBeGreaterThanOrEqual(p.arrival + p.burst);
        expect(p.turnaround).toBe(p.completion - p.arrival);
        expect(p.waiting).toBe(p.turnaround - p.burst);
      }
    }
  });
});
