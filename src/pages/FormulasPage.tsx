import { useMemo, useState } from "react";

interface Formula {
  name: string;
  expression: string;
  explanation: string;
  example: string;
  usedIn: string;
}

const FORMULAS: Formula[] = [
  {
    name: "Completion Time (CT)",
    expression: "CT = time the process finishes its last CPU burst",
    explanation: "The clock value at which the process finally leaves the system.",
    example: "P2 starts at 3 with 4 units of burst, so CT = 7.",
    usedIn: "Results table, turnaround time",
  },
  {
    name: "Turnaround Time (TAT)",
    expression: "TAT = CT - AT",
    explanation: "Total time a process spends in the system, from arrival to completion.",
    example: "Arrives at 2, completes at 9, so TAT = 7.",
    usedIn: "Results table, performance comparisons",
  },
  {
    name: "Waiting Time (WT)",
    expression: "WT = TAT - BT",
    explanation: "Time spent sitting in the ready queue. Derived from the timeline, so every waiting interval counts.",
    example: "TAT 7 with burst 4 gives WT = 3.",
    usedIn: "Results table, average waiting time",
  },
  {
    name: "Response Time (RT)",
    expression: "RT = first start time - AT",
    explanation: "How long a process waits before it first touches the CPU.",
    example: "Arrives at 5, first starts at 8, so RT = 3.",
    usedIn: "Results table, interactivity analysis",
  },
  {
    name: "Average Waiting Time (AWT)",
    expression: "AWT = sum of WT / number of processes",
    explanation: "The headline number for comparing algorithms on the same workload.",
    example: "WT of 3, 1 and 5 across three processes gives AWT = 3.",
    usedIn: "Dashboard, analytics, comparison",
  },
  {
    name: "Average Turnaround Time (ATAT)",
    expression: "ATAT = sum of TAT / number of processes",
    explanation: "Average time a job spends in the system end to end.",
    example: "TAT of 7, 4 and 9 across three processes gives ATAT = 6.67.",
    usedIn: "Analytics, comparison",
  },
  {
    name: "Average Response Time (ART)",
    expression: "ART = sum of RT / number of processes",
    explanation: "Average first-touch latency. Lower is better for interactive systems.",
    example: "RT of 0, 2 and 3 gives ART = 1.67.",
    usedIn: "Analytics",
  },
  {
    name: "CPU Utilisation",
    expression: "Utilisation = (total busy time / total elapsed time) x 100",
    explanation: "How much of the observed window the CPU was doing work rather than idling.",
    example: "Busy 18 of 22 elapsed units gives 81.8 percent.",
    usedIn: "Dashboard, analytics",
  },
  {
    name: "Throughput",
    expression: "Throughput = completed processes / total elapsed time",
    explanation: "Jobs finished per unit of time. Higher is better.",
    example: "4 processes over 20 units gives 0.2 processes per unit.",
    usedIn: "Analytics, comparison",
  },
  {
    name: "Normalised Turnaround Time",
    expression: "NTAT = TAT / BT",
    explanation: "Turnaround scaled by the work requested, so short and long jobs can be compared fairly.",
    example: "TAT 6 for a burst of 3 gives NTAT = 2.",
    usedIn: "Analytics",
  },
  {
    name: "CPU Idle Time",
    expression: "Idle = total elapsed - total busy",
    explanation: "Gaps where the ready queue was empty and the CPU had nothing to do.",
    example: "22 elapsed minus 18 busy gives 4 idle units.",
    usedIn: "Analytics, Gantt chart",
  },
  {
    name: "Remaining Burst Time (RBT)",
    expression: "RBT = BT - CPU time received so far",
    explanation: "What a preemptive scheduler compares to decide whether to switch.",
    example: "Burst 5 after 2 units of service leaves RBT = 3.",
    usedIn: "SRTF, round robin, MLFQ",
  },
  {
    name: "Context Switch Count",
    expression: "number of transitions between two different processes",
    explanation: "Idle gaps and the very first dispatch are not counted, so this tracks real overhead.",
    example: "P1 then P2 then P1 again gives 2 switches.",
    usedIn: "Analytics, comparison",
  },
];

export default function FormulasPage() {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FORMULAS;
    return FORMULAS.filter((f) =>
      [f.name, f.expression, f.explanation, f.usedIn].join(" ").toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-4">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Reference</p>
        <h1 style={{ fontFamily: "var(--font-display)" }} className="mt-1 text-2xl font-semibold sm:text-3xl">
          Formula reference
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          How each metric is calculated, from the execution timeline.
        </p>
      </header>

      <label className="block">
        <span className="sr-only">Search formulas</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search formulas"
          className="w-full rounded-sm border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
        />
      </label>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((f) => (
          <article key={f.name} className="rounded-md border border-border bg-card p-4">
            <h2 style={{ fontFamily: "var(--font-display)" }} className="text-base font-semibold">
              {f.name}
            </h2>
            <p className="mt-1 rounded-sm bg-muted px-2 py-1 font-mono text-xs text-foreground">{f.expression}</p>
            <p className="mt-2 text-sm text-muted-foreground">{f.explanation}</p>
            <p className="mt-2 text-sm">
              <span className="font-semibold">Example: </span>
              {f.example}
            </p>
            <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">Used in: {f.usedIn}</p>
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No formula matches that search.
        </p>
      )}
    </div>
  );
}
