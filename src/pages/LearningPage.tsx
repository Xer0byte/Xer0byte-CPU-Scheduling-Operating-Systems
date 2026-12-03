import { useState } from "react";
import PageHeader from "../components/ui-kit/PageHeader";
import { DEVELOPER_NAME } from "../components/ui-kit/BrandMark";

interface Topic {
  id: string;
  title: string;
  type: string;
  what: string;
  how: string;
  pros: string[];
  cons: string[];
  example: string;
  realWorld: string;
}

const TOPICS: Topic[] = [
  {
    id: "fcfs",
    title: "First Come First Serve",
    type: "Non-preemptive",
    what: "The ready queue is served in arrival order. The process that arrived first runs to completion.",
    how: "When the CPU is free, take the head of the queue. If nothing has arrived yet, the CPU idles.",
    pros: ["Simple to implement and reason about", "No starvation: every job eventually runs"],
    cons: ["Convoy effect: one long job delays everyone behind it", "Poor average waiting time when bursts vary"],
    example: "Arrive at 0, 1, 2 with bursts 8, 4, 2: waiting times are 0, 7, 9 and average 5.33.",
    realWorld: "Simple batch queues and print spoolers.",
  },
  {
    id: "sjf",
    title: "Shortest Job First",
    type: "Non-preemptive",
    what: "Among the processes waiting, the one with the smallest burst time runs next, to completion.",
    how: "At each dispatch point, sort the arrived processes by burst time and pick the shortest.",
    pros: ["Optimal average waiting time when all jobs are available", "Favours short interactive jobs"],
    cons: ["Needs burst times in advance, which real systems do not know", "Long jobs can starve"],
    example: "Bursts 6, 2 and 8 all arriving at 0 run in order 2, 6, 8.",
    realWorld: "Batch systems where job cost is known in advance.",
  },
  {
    id: "srtf",
    title: "Shortest Remaining Time First",
    type: "Preemptive",
    what: "The preemptive form of SJF: whoever has the least work left runs right now.",
    how: "At every arrival, compare the newcomer's burst with the running process's remaining time and switch if the newcomer is strictly shorter.",
    pros: ["Best short-job response among non-round-robin algorithms", "Adapts to newly arrived work"],
    cons: ["More context switches", "Long jobs can starve without aging"],
    example: "P1 burst 8 arrives at 0, P2 burst 2 arrives at 1: P2 preempts and finishes at 3.",
    realWorld: "Schedulers in interactive systems that know CPU estimates.",
  },
  {
    id: "priority",
    title: "Priority Scheduling",
    type: "Preemptive or non-preemptive",
    what: "Each process carries a priority. The highest priority ready process runs next.",
    how: "Non-preemptive waits for the running process to finish. Preemptive switches as soon as a higher priority process arrives.",
    pros: ["Important work gets the CPU first", "Easy to express business priorities"],
    cons: ["Low priority jobs can starve", "Priority ageing is needed on busy systems"],
    example: "Priorities 3, 1, 2 with 1 highest run in order 3, 2, 1.",
    realWorld: "Operating system kernels, database query priority.",
  },
  {
    id: "rr",
    title: "Round Robin",
    type: "Preemptive",
    what: "Each process gets one time quantum in turn. Unfinished processes go to the back of the queue.",
    how: "Run the head of the queue for at most one quantum, then requeue it if it still has work left.",
    pros: ["Fair to every process", "Good response time with a small quantum", "No starvation"],
    cons: ["Small quantum means many context switches", "Large quantum degenerates into FCFS"],
    example: "Burst 5 with quantum 2 uses slices 2 + 2 + 1.",
    realWorld: "Time-sharing and general purpose operating systems.",
  },
  {
    id: "mlq",
    title: "Multilevel Queue",
    type: "Fixed priority queues",
    what: "Processes are assigned to queues with different priorities, and each queue has its own internal policy.",
    how: "Under strict priority, any ready job in a higher queue preempts everything below. Within a queue the configured policy runs.",
    pros: ["Separates interactive and batch work cleanly", "Simple priority model"],
    cons: ["Rigid: a process cannot move between queues", "Lower queues can starve"],
    example: "Queue 1 (round robin) holds interactive jobs, queue 3 (FCFS) holds batch jobs.",
    realWorld: "Systems splitting foreground interactive work from background jobs.",
  },
  {
    id: "mlfq",
    title: "Multilevel Feedback Queue",
    type: "Preemptive with dynamic levels",
    what: "Processes start at the highest priority queue and sink as they consume CPU time without finishing.",
    how: "Use queue 1's small quantum first. A process that exhausts its quantum drops one level, with a larger quantum. Optional boosting moves everything back up periodically.",
    pros: ["Learns which jobs are short without prior knowledge", "Balances response time and throughput"],
    cons: ["Harder to reason about", "Needs a boost rule to prevent starvation"],
    example: "Quanta 2, 4, 8: a 10 unit job runs 2, then 4, then completes in 4 at the lowest level.",
    realWorld: "Modern general purpose operating systems.",
  },
  {
    id: "edf",
    title: "Earliest Deadline First",
    type: "Real-time, preemptive",
    what: "The ready job with the nearest deadline runs next.",
    how: "Re-evaluate at every arrival; if the new job's deadline is earlier, it preempts.",
    pros: ["Optimal for periodic real-time workloads when utilisation is at most 100 percent", "Simple rule"],
    cons: ["Needs deadlines to be known", "Overload can cascade and miss every deadline"],
    example: "Deadlines at 6, 4 and 9 run in order 4, 6, 9.",
    realWorld: "Real-time operating systems and controllers.",
  },
  {
    id: "rms",
    title: "Rate Monotonic Scheduling",
    type: "Fixed priority, preemptive",
    what: "A static priority assigned from period: the shorter the period, the higher the priority.",
    how: "Priorities are fixed at design time and the highest priority ready job runs.",
    pros: ["Fixed priorities are cheap to implement", "Provably schedulable if utilisation is low enough"],
    cons: ["Cannot adapt when a task overruns", "Lower utilisation ceiling than EDF"],
    example: "Tasks with periods 4, 8 and 16 carry priorities 1, 2, 3.",
    realWorld: "Embedded real-time controllers.",
  },
  {
    id: "context",
    title: "Context switching",
    type: "Concept",
    what: "The CPU stopping one process and resuming another.",
    how: "The current register state is saved and the next process's state is restored. This costs time and does no useful work.",
    pros: ["Enables preemption and fairness", "Allows interactivity"],
    cons: ["Pure overhead", "Too frequent switches destroy throughput"],
    example: "Round robin with quantum 1 on long jobs switches hundreds of times.",
    realWorld: "Every multitasking operating system.",
  },
  {
    id: "convoy",
    title: "Convoy effect",
    type: "Concept",
    what: "Short jobs queue behind one long CPU-bound job, so everyone waits.",
    how: "Arises naturally under FCFS when a long job arrives just before several short jobs.",
    pros: ["Not desirable: listed so you can recognise it"],
    cons: ["Huge waiting time for short jobs", "Low CPU efficiency from an interactive point of view"],
    example: "One 20 unit job followed by ten 1 unit jobs gives the short jobs an average wait near 20.",
    realWorld: "Seen in early batch systems running FCFS.",
  },
  {
    id: "starvation",
    title: "Starvation and aging",
    type: "Concept",
    what: "A process never gets the CPU because higher priority work keeps arriving.",
    how: "Aging increases the priority of waiting processes, so they eventually become the highest priority.",
    pros: ["Aging removes starvation", "Small accounting cost"],
    cons: ["Aging changes priority ordering, so results are less predictable"],
    example: "Under priority scheduling a burst of urgent arrivals can block a background job forever without aging.",
    realWorld: "Any priority-based scheduler in sustained load.",
  },
  {
    id: "priority-inversion",
    title: "Priority inversion",
    type: "Concept",
    what: "A high priority task waits on a resource held by a low priority task, which itself is preempted.",
    how: "The high priority task is effectively blocked by everything that outranks the low priority holder.",
    pros: ["Solved with priority inheritance", "Rare but severe when it happens"],
    cons: ["Can break real-time guarantees unpredictably"],
    example: "Landers and rovers have famously hit this bug.",
    realWorld: "Real-time systems using locks.",
  },
  {
    id: "cpu-io",
    title: "CPU-bound and I/O-bound processes",
    type: "Concept",
    what: "CPU-bound jobs spend their time computing. I/O-bound jobs mostly wait for input and output.",
    how: "A mix of both keeps the CPU busy while I/O is in flight. Pure CPU-bound loads waste I/O capacity.",
    pros: ["Good mixes maximise utilisation"],
    cons: ["Poor mixes leave the CPU or the disks idle"],
    example: "Video encoding is CPU-bound. A chat client is mostly I/O-bound.",
    realWorld: "Server capacity planning.",
  },
  {
    id: "dispatcher",
    title: "Dispatcher and dispatch latency",
    type: "Concept",
    what: "The dispatcher is the code that hands the CPU to the chosen process.",
    how: "Dispatch latency is the time it takes to stop one process and start the next.",
    pros: ["Small latency means snappy scheduling decisions"],
    cons: ["Large latency wastes cycles on every switch"],
    example: "Preemptive algorithms pay dispatch latency far more often than non-preemptive ones.",
    realWorld: "Kernel scheduler paths.",
  },
  {
    id: "criteria",
    title: "Scheduling criteria",
    type: "Concept",
    what: "The measures used to judge a schedule: CPU utilisation, throughput, turnaround, waiting, response.",
    how: "Different systems optimise different criteria. A batch system prefers throughput, an interactive one prefers response time.",
    pros: ["Gives a fair way to compare algorithms on the same workload"],
    cons: ["No single algorithm wins on every criterion"],
    example: "Round robin has poor average turnaround but excellent response time.",
    realWorld: "Tuning operating system schedulers.",
  },
  {
    id: "gantt",
    title: "Gantt chart",
    type: "Tool",
    what: "A horizontal chart showing which process owned the CPU over time.",
    how: "Each block spans a start and end time. Repeated blocks for one process mean preemption.",
    pros: ["Makes the schedule easy to verify by eye"],
    cons: ["Crowded for very long timelines without scaling"],
    example: "P1 0-4, P2 4-6, P1 6-9 shows P1 was preempted and resumed.",
    realWorld: "Every operating systems textbook.",
  },
];

export default function LearningPage() {
  const [open, setOpen] = useState<string | null>("fcfs");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning center"
        title="How CPU scheduling works"
        description="How each scheduling rule works, with a worked example."
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {TOPICS.map((t) => {
          const isOpen = open === t.id;
          return (
            <article key={t.id} className="rounded-md border border-border bg-card">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : t.id)}
                className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
              >
                <span>
                  <span style={{ fontFamily: "var(--font-display)" }} className="block text-base font-semibold">
                    {t.title}
                  </span>
                  <span className="mt-0.5 block text-xs uppercase tracking-wide text-muted-foreground">{t.type}</span>
                </span>
                <span className="text-lg leading-none text-primary">{isOpen ? "-" : "+"}</span>
              </button>
              {isOpen && (
                <div className="space-y-2 border-t border-border px-4 py-3 text-sm">
                  <p>{t.what}</p>
                  <p className="text-muted-foreground">{t.how}</p>
                  <p>
                    <span className="font-semibold">Advantages: </span>
                    {t.pros.join("; ")}
                  </p>
                  <p>
                    <span className="font-semibold">Drawbacks: </span>
                    {t.cons.join("; ")}
                  </p>
                  <p>
                    <span className="font-semibold">Example: </span>
                    {t.example}
                  </p>
                  <p className="text-xs text-muted-foreground">Where it is used: {t.realWorld}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <p className="border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{DEVELOPER_NAME}</span> - Xer0byte
      </p>
    </div>
  );
}
