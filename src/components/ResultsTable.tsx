import { useMemo, useState } from "react";
import type { ScheduleResult } from "../lib/types";
import { n } from "../lib/format";

interface Props {
  result: ScheduleResult;
}

type SortKey = "pid" | "arrival" | "burst" | "priority" | "completion" | "turnaround" | "waiting" | "response" | "firstStart";

const COLUMNS: Array<{ key: SortKey; label: string; full: string }> = [
  { key: "pid", label: "PID", full: "Process ID" },
  { key: "arrival", label: "AT", full: "Arrival time - when it entered the system" },
  { key: "burst", label: "BT", full: "Burst time - CPU units it needs" },
  { key: "priority", label: "Priority", full: "Priority value" },
  { key: "firstStart", label: "ST", full: "Start time - first moment it got the CPU" },
  { key: "completion", label: "CT", full: "Completion time - when it finished" },
  { key: "turnaround", label: "TAT", full: "Turnaround time = completion - arrival" },
  { key: "waiting", label: "WT", full: "Waiting time = turnaround - burst" },
  { key: "response", label: "RT", full: "Response time = start - arrival" },
];

export default function ResultsTable({ result }: Props) {
  const [sort, setSort] = useState<SortKey>("pid");
  const [filter, setFilter] = useState("");

  const rows = useMemo(() => {
    const copy = result.processes.filter((p) => p.pid.toLowerCase().includes(filter.toLowerCase()));
    return copy.sort((a, b) => {
      const av = a[sort];
      const bv = b[sort];
      if (typeof av === "number" && typeof bv === "number") return av - bv;
      return String(av).localeCompare(String(bv), undefined, { numeric: true });
    });
  }, [result.processes, sort, filter]);

  const m = result.metrics;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Click a column heading to sort. Hover any heading to see what the short name means. Averages are in the last
          row.
        </p>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by PID"
          aria-label="Filter results by process id"
          className="w-40 rounded-md border border-border bg-card px-3 py-1.5 text-sm outline-none focus:border-primary"
        />
      </div>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="bg-secondary">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  onClick={() => setSort(c.key)}
                  title={c.full}
                  aria-label={c.full}
                  className={`cursor-pointer whitespace-nowrap px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide ${
                    sort === c.key ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.pid} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{p.pid}</td>
                <td className="px-3 py-2">{p.arrival}</td>
                <td className="px-3 py-2">{p.burst}</td>
                <td className="px-3 py-2">{p.priority}</td>
                <td className="px-3 py-2">{p.firstStart}</td>
                <td className="px-3 py-2">{p.completion}</td>
                <td className="px-3 py-2">{p.turnaround}</td>
                <td className="px-3 py-2">{p.waiting}</td>
                <td className="px-3 py-2">{p.response}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length} className="px-3 py-6 text-center text-sm text-muted-foreground">
                  No process matches that filter.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="bg-secondary/60">
            <tr>
              <td className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground" colSpan={5}>
                Averages
              </td>
              <td className="px-3 py-2 font-medium">-</td>
              <td className="px-3 py-2 font-medium">{n(m.avgTurnaround)}</td>
              <td className="px-3 py-2 font-medium">{n(m.avgWaiting)}</td>
              <td className="px-3 py-2 font-medium">{n(m.avgResponse)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
