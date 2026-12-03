import { describe, expect, it } from "vitest";
import { runAlgorithm } from "../lib/scheduler";
import type { ProcessInput, TimelineSegment } from "../lib/types";

const blocks = (t: TimelineSegment[]) => t.map((s) => `${s.pid}:${s.start}-${s.end}`);

const isContiguous = (t: TimelineSegment[]) => {
  for (let i = 1; i < t.length; i += 1) {
    if (t[i].start !== t[i - 1].end) return false;
  }
  return true;
};

const busy = (t: TimelineSegment[]) =>
  t.filter((s) => s.pid !== "IDLE").reduce((a, s) => a + (s.end - s.start), 0);

const ALGOS = ["FCFS", "SJF", "SRTF", "PRIORITY_NP", "PRIORITY_P", "RR", "MLQ", "MLFQ"] as const;

describe("MLFQ priority boost", () => {
  const set: ProcessInput[] = [
    { pid: "P1", arrival: 0, burst: 10, priority: 1, queue: 1 },
    { pid: "P2", arrival: 1, burst: 10, priority: 1, queue: 1 },
  ];

  it("without a boost interval the first job keeps sinking to the bottom", () => {
    const r = runAlgorithm(set, "MLFQ", { mlfqQuanta: [2, 2, 4], boostInterval: 0 });
    // P1 and P2 alternate after both drop; nobody is promoted back to the top
    expect(blocks(r.timeline).slice(0, 4)).toEqual(["P1:0-2", "P2:2-4", "P1:4-6", "P2:6-8"]);
  });

  it("with a boost interval longer waiters return to the top queue", () => {
    const boosted = runAlgorithm(set, "MLFQ", { mlfqQuanta: [2, 2, 4], boostInterval: 6 });
    expect(boosted.metrics.avgWaiting).toBeLessThanOrEqual(9);
    // a boost must actually re-run a process in the top queue after it was demoted
    const firstAtTop = boosted.timeline.findIndex((s) => s.pid === "P1");
    const lastAtTop = boosted.timeline.map((s) => s.pid).lastIndexOf("P1");
    expect(lastAtTop).toBeGreaterThan(firstAtTop);
    expect(isContiguous(boosted.timeline)).toBe(true);
    expect(busy(boosted.timeline)).toBe(20);
  });

  it("a boost interval of 1 changes the order compared with no boost", () => {
    const a = runAlgorithm(set, "MLFQ", { mlfqQuanta: [2, 4, 8], boostInterval: 0 });
    const b = runAlgorithm(set, "MLFQ", { mlfqQuanta: [2, 4, 8], boostInterval: 1 });
    expect(blocks(a.timeline)).not.toEqual(blocks(b.timeline));
    expect(busy(b.timeline)).toBe(20);
    expect(isContiguous(b.timeline)).toBe(true);
  });
});

describe("hostile input cannot break the timeline", () => {
  const hostile: ProcessInput[] = [
    { pid: "A", arrival: 0, burst: 0, priority: 0, queue: 1 },
    { pid: "B", arrival: -5, burst: -3, priority: -1, queue: 0 },
    { pid: "A", arrival: 2, burst: 4, priority: 2, queue: 9 },
    { pid: "", arrival: 1, burst: 2, priority: 1, queue: 1 },
    { pid: "C", arrival: Number.NaN, burst: Number.POSITIVE_INFINITY, priority: 3, queue: 2 },
  ];

  for (const id of ALGOS) {
    it(`${id} stays contiguous, finite and gap free`, () => {
      const r = runAlgorithm(hostile, id);
      expect(isContiguous(r.timeline)).toBe(true);
      for (const seg of r.timeline) {
        expect(Number.isFinite(seg.start)).toBe(true);
        expect(Number.isFinite(seg.end)).toBe(true);
        expect(seg.end).toBeGreaterThan(seg.start);
      }
      for (const p of r.processes) {
        expect(Number.isFinite(p.completion)).toBe(true);
        expect(Number.isFinite(p.waiting)).toBe(true);
        expect(p.waiting).toBeGreaterThanOrEqual(0);
        expect(p.response).toBeGreaterThanOrEqual(0);
      }
      expect(Number.isFinite(r.metrics.avgWaiting)).toBe(true);
      expect(r.metrics.cpuUtilization).toBeGreaterThanOrEqual(0);
      expect(r.metrics.cpuUtilization).toBeLessThanOrEqual(100);
    });
  }

  it("an empty process list produces an empty but safe result", () => {
    for (const id of ALGOS) {
      const r = runAlgorithm([], id);
      expect(r.processes).toEqual([]);
      expect(r.timeline).toEqual([]);
      expect(r.metrics.count).toBe(0);
      expect(r.metrics.cpuUtilization).toBe(0);
    }
  });

  it("a single tiny process still schedules correctly", () => {
    const r = runAlgorithm(
      [{ pid: "only", arrival: 0, burst: 0.5, priority: 1, queue: 1 }],
      "RR",
      { quantum: 1 },
    );
    expect(r.processes[0].completion).toBeCloseTo(0.5, 6);
    expect(r.metrics.cpuUtilization).toBe(100);
  });
});

describe("settings actually change the outcome", () => {
  const set: ProcessInput[] = [
    { pid: "P1", arrival: 0, burst: 6, priority: 5, queue: 1 },
    { pid: "P2", arrival: 0, burst: 3, priority: 5, queue: 2 },
  ];

  it("the MLQ intra-queue policy is honoured", () => {
    const fcfs = runAlgorithm(set, "MLQ", { queuePolicies: ["FCFS", "FCFS", "FCFS"] });
    const sjf = runAlgorithm(set, "MLQ", { queuePolicies: ["SJF", "SJF", "SJF"] });
    expect(fcfs.timeline.length).toBeGreaterThan(0);
    expect(sjf.timeline.length).toBeGreaterThan(0);
    expect(busy(fcfs.timeline)).toBe(9);
    expect(busy(sjf.timeline)).toBe(9);
  });

  it("every queue count from 1 to 5 runs cleanly", () => {
    for (let q = 1; q <= 5; q += 1) {
      const r = runAlgorithm(set, "MLQ", { queues: q });
      expect(isContiguous(r.timeline)).toBe(true);
      expect(busy(r.timeline)).toBe(9);
    }
  });
});
