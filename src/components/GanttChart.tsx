import { useMemo, useState } from "react";
import type { ScheduleResult } from "../lib/types";
import { colorForPid } from "../lib/types";

interface Props {
  result: ScheduleResult;
}

export default function GanttChart({ result }: Props) {
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState<number | null>(null);

  const order = useMemo(() => {
    const map = new Map<string, number>();
    result.processes.forEach((p, i) => map.set(p.pid, i));
    return map;
  }, [result.processes]);

  const total = result.timeline.length ? result.timeline[result.timeline.length - 1].end : 0;
  const span = Math.max(total - (result.timeline.length ? result.timeline[0].start : 0), 1);
  const origin = result.timeline.length ? result.timeline[0].start : 0;
  const ticks = useMemo(() => {
    if (!total) return [];
    const step = Math.max(1, Math.ceil(total / 20));
    const out: number[] = [];
    for (let t = 0; t <= total; t += step) out.push(t);
    if (out[out.length - 1] !== total) out.push(total);
    return out;
  }, [total]);

  if (!result.timeline.length) {
    return <p className="text-sm text-muted-foreground">Nothing to plot. Run a simulation first.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {result.timeline.length} block{result.timeline.length === 1 ? "" : "s"} across {total} time units. Scroll the
          timeline horizontally, hover a block for details.
        </p>
        <div className="flex items-center gap-1 rounded-md border border-border p-1">
          {[1, 1.5, 2, 3].map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={`rounded px-2 py-1 text-xs ${
                zoom === z ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"
              }`}
            >
              {z}x
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-card p-4">
        <div style={{ minWidth: `${Math.max(560, total * 34 * zoom)}px` }}>
          <div className="flex h-16 items-stretch">
            {result.timeline.map((seg, i) => {
              const idle = seg.pid === "IDLE";
              const color = idle ? "#C9C9C2" : colorForPid(seg.pid, order.get(seg.pid) ?? -1);
              return (
                <div
                  key={`${seg.pid}-${seg.start}-${i}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  className="relative flex items-center justify-center border-r border-background/70 transition-opacity"
                  style={{
                    flexGrow: seg.end - seg.start,
                    background: color,
                    opacity: hover === null || hover === i ? 1 : 0.62,
                  }}
                  title={`${seg.pid} runs from ${seg.start} to ${seg.end} (${seg.end - seg.start} units)`}
                >
                  <span
                    className={`truncate px-1 text-xs font-semibold ${idle ? "text-foreground/70" : "text-white"}`}
                  >
                    {idle ? "idle" : seg.pid}
                  </span>
                  <span
                    className={`absolute bottom-1 right-1 text-[10px] ${idle ? "text-foreground/60" : "text-white/80"}`}
                  >
                    {seg.end - seg.start}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="relative mt-1 h-5">
            {result.timeline.map((seg, i) => (
              <div
                key={`t-${i}`}
                className="absolute top-0 h-5 border-l border-muted-foreground/40 pl-1 text-[10px] text-muted-foreground"
                style={{
                  left: `${((seg.start - origin) / span) * 100}%`,
                }}
              >
                {seg.start}
              </div>
            ))}
            <div className="absolute right-0 top-0 text-[10px] text-muted-foreground">{total}</div>
          </div>
        </div>
      </div>

      {hover !== null && (
        <div className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{result.timeline[hover].pid}</span> ran from{" "}
          {result.timeline[hover].start} to {result.timeline[hover].end} ({result.timeline[hover].end - result.timeline[hover].start}{" "}
          time units). Blocks at {ticks.length} labelled ticks show the full timeline scale.
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {result.processes.map((p, i) => (
          <span key={p.pid} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-3 w-3 rounded-sm" style={{ background: colorForPid(p.pid, i) }} />
            {p.pid}
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-3 w-3 rounded-sm" style={{ background: "#C9C9C2" }} />
          CPU idle
        </span>
      </div>
    </div>
  );
}
