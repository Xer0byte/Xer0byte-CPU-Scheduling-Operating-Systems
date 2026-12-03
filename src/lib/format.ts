import type { ScheduleResult } from "./types";

export function n(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "-";
  const rounded = Math.round(value * 10 ** digits) / 10 ** digits;
  return String(rounded);
}

export function pct(value: number, digits = 1): string {
  return `${n(value, digits)}%`;
}

export function toCsv(result: ScheduleResult): string {
  const header = ["PID", "Arrival", "Burst", "Priority", "Queue", "Completion", "Turnaround", "Waiting", "Response", "First Start"];
  const rows = result.processes.map((p) => [
    p.pid,
    p.arrival,
    p.burst,
    p.priority,
    p.queue,
    p.completion,
    p.turnaround,
    p.waiting,
    p.response,
    p.firstStart,
  ]);
  const m = result.metrics;
  const averages = ["AVERAGE", "", "", "", "", "", n(m.avgTurnaround), n(m.avgWaiting), n(m.avgResponse), ""];
  return [header, ...rows, averages].map((r) => r.join(",")).join("\n");
}

export function downloadCsv(result: ScheduleResult) {
  const csv = toCsv(result);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `xer0byte-${result.algorithm.toLowerCase()}-results.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportComparisonCsv(results: ScheduleResult[]) {
  const header = ["Algorithm", "Avg Waiting", "Avg Turnaround", "Avg Response", "CPU Utilization %", "Throughput", "Context Switches"];
  const rows = results.map((r) => [
    r.algorithmLabel,
    n(r.metrics.avgWaiting),
    n(r.metrics.avgTurnaround),
    n(r.metrics.avgResponse),
    n(r.metrics.cpuUtilization),
    n(r.metrics.throughput, 3),
    r.metrics.contextSwitches,
  ]);
  const blob = new Blob([[header, ...rows].map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "xer0byte-comparison.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function toSvg(result: ScheduleResult): string {
  const total = result.timeline.length > 0 ? result.timeline[result.timeline.length - 1].end : 1;
  const width = Math.max(640, total * 60);
  const scale = width / Math.max(total, 1);
  const segments = result.timeline
    .map((s) => {
      const x = s.start * scale;
      const w = Math.max(2, (s.end - s.start) * scale);
      const fill = s.pid === "IDLE" ? "#DCDCD6" : "#23503C";
      const label = s.pid === "IDLE" ? "idle" : s.pid;
      return `<rect x="${x}" y="40" width="${w}" height="46" fill="${fill}" stroke="#F4F4F2" /><text x="${x + w / 2}" y="70" font-family="Manrope, sans-serif" font-size="12" fill="#F4F4F2" text-anchor="middle">${label}</text><text x="${x}" y="34" font-family="Manrope, sans-serif" font-size="10" fill="#51514E" text-anchor="start">${s.start}</text>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 40}" height="120" viewBox="-10 0 ${width + 40} 120"><rect width="100%" height="100%" fill="#F4F4F2"/>${segments}<text x="${width}" y="110" font-family="Manrope, sans-serif" font-size="10" fill="#51514E" text-anchor="end">${total}</text></svg>`;
}

export function downloadSvg(result: ScheduleResult) {
  const svg = toSvg(result);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `xer0byte-${result.algorithm.toLowerCase()}-gantt.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
