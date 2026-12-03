import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Trash2, Pencil, Triangle } from "lucide-react";
import { useSim } from "../contexts/SimContext";
import { useToast } from "../contexts/ToastContext";
import PageHeader from "../components/ui-kit/PageHeader";
import Panel from "../components/ui-kit/Panel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";

interface FormState {
  pid: string;
  arrival: string;
  burst: string;
  priority: string;
  queue: string;
}

const BLANK: FormState = { pid: "", arrival: "0", burst: "1", priority: "1", queue: "1" };

const MAX_TIME = 1000;
const MAX_PRIORITY = 1000;

const fieldClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-2.5 text-base font-normal outline-none transition-colors focus:border-primary sm:text-sm";

export default function ProcessesPage() {
  const { processes, addProcess, updateProcess, removeProcess, clearProcesses } = useSim();
  const { notify } = useToast();
  const [form, setForm] = useState<FormState>(BLANK);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const fail = (message: string) => {
    setError(message);
    notify("Not added", { detail: message, tone: "error" });
  };

  const set = (key: keyof FormState, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = () => {
    const payload = {
      pid: form.pid.trim(),
      arrival: form.arrival.trim() === "" ? Number.NaN : Number(form.arrival),
      burst: form.burst.trim() === "" ? Number.NaN : Number(form.burst),
      priority: form.priority.trim() === "" ? Number.NaN : Number(form.priority),
      queue: Number(form.queue) || 1,
    };
    if (!Number.isFinite(payload.arrival) || !Number.isFinite(payload.burst) || !Number.isFinite(payload.priority)) {
      fail("Arrival, burst and priority must be numbers.");
      return;
    }
    if (payload.arrival > MAX_TIME || payload.burst > MAX_TIME) {
      fail(`Keep arrival and burst at ${MAX_TIME} units or less so the timeline stays readable.`);
      return;
    }
    if (payload.priority > MAX_PRIORITY) {
      fail(`Keep priority at ${MAX_PRIORITY} or less.`);
      return;
    }
    const message = editing === null ? addProcess(payload) : updateProcess(editing, payload);
    if (message) {
      fail(message);
      return;
    }
    setError(null);
    setEditing(null);
    setForm(BLANK);
  };

  const startEdit = (index: number) => {
    const row = processes[index];
    setEditing(index);
    setError(null);
    setForm({
      pid: row.pid,
      arrival: String(row.arrival),
      burst: String(row.burst),
      priority: String(row.priority),
      queue: String(row.queue),
    });
  };

  const clearAll = () => {
    setConfirmClear(true);
  };

  const confirmClearAll = () => {
    clearProcesses();
    setEditing(null);
    setForm(BLANK);
    setError(null);
    setConfirmClear(false);
  };

  const removeRow = (index: number) => {
    removeProcess(index);
    if (editing === index) {
      setEditing(null);
      setForm(BLANK);
      setError(null);
    } else if (editing !== null && index < editing) {
      setEditing(editing - 1);
    }
  };

  const nextId = `P${processes.length + 1}`;
  const totalBurst = processes.reduce((s, p) => s + p.burst, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 1 of 3"
        title="Process manager"
        description="Every process needs an arrival time, a CPU burst and a priority. The queue number only matters for MLQ and MLFQ."
        actions={
          <Link
            to="/simulator"
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90"
          >
            Continue to simulator
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <section className="grid gap-4 md:grid-cols-[300px_1fr] lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Panel
            title={editing === null ? "Add a process" : `Edit ${processes[editing]?.pid}`}
            bodyClassName="p-4 space-y-3"
          >
            <label className="block text-xs font-semibold">
              Process ID
              <input
                value={form.pid}
                onChange={(e) => set("pid", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder={nextId}
                className={fieldClass}
              />
              <span className="mt-1 block text-[11px] font-normal text-muted-foreground">
                A short unique name, for example P1 or Job-A.
              </span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold">
                Arrival time
                <input
                type="number"
                min={0}
                max={MAX_TIME}
                step={1}
                value={form.arrival}
                  onChange={(e) => set("arrival", e.target.value)}
                  className={fieldClass}
                />
                <span className="mt-1 block text-[11px] font-normal text-muted-foreground">When it enters</span>
              </label>
              <label className="block text-xs font-semibold">
                Burst time
                <input
                type="number"
                min={0.5}
                max={MAX_TIME}
                step={0.5}
                value={form.burst}
                  onChange={(e) => set("burst", e.target.value)}
                  className={fieldClass}
                />
                <span className="mt-1 block text-[11px] font-normal text-muted-foreground">CPU units it needs (0.5 allowed)</span>
              </label>
              <label className="block text-xs font-semibold">
                Priority
                <input
                type="number"
                min={0}
                max={MAX_PRIORITY}
                step={1}
                value={form.priority}
                  onChange={(e) => set("priority", e.target.value)}
                  className={fieldClass}
                />
                <span className="mt-1 block text-[11px] font-normal text-muted-foreground">Only for priority rules</span>
              </label>
              <label className="block text-xs font-semibold">
                Queue
                <input
                  type="number"
                  min={1}
                  max={3}
                  value={form.queue}
                  onChange={(e) => set("queue", e.target.value)}
                  className={fieldClass}
                />
                <span className="mt-1 block text-[11px] font-normal text-muted-foreground">Only for MLQ / MLFQ</span>
              </label>
            </div>
            {error && (
              <p className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-2 text-xs text-primary">
                <Triangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={submit}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                {editing === null ? "Add process" : "Save changes"}
              </button>
              {editing !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setForm(BLANK);
                    setError(null);
                  }}
                  className="rounded-md border border-border px-3 py-2 text-sm font-semibold hover:bg-secondary"
                >
                  Cancel
                </button>
              )}
            </div>
          </Panel>

        </div>

        <div className="space-y-4">
          <Panel
            title="Loaded processes"
            description={`${processes.length} process${processes.length === 1 ? "" : "es"} - ${totalBurst} units of work`}
            bodyClassName="p-0"
            actions={
              <button
                type="button"
                onClick={clearAll}
                disabled={processes.length === 0}
                className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-semibold hover:bg-secondary disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear all
              </button>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-secondary/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">PID</th>
                    <th className="px-4 py-2.5 font-semibold">Arrival</th>
                    <th className="px-4 py-2.5 font-semibold">Burst</th>
                    <th className="px-4 py-2.5 font-semibold">Priority</th>
                    <th className="px-4 py-2.5 font-semibold">Queue</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {processes.map((row, index) => (
                    <tr key={`${row.pid}-${index}`} className="border-t border-border transition-colors hover:bg-secondary/40">
                      <td className="px-4 py-2.5 font-semibold">{row.pid}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.arrival}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.burst}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.priority}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{row.queue}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(index)}
                            aria-label={`Edit ${row.pid}`}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRow(index)}
                            aria-label={`Delete ${row.pid}`}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {processes.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center">
                        <p className="text-sm font-semibold">No processes yet</p>
                        <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
                          Add your first process using the form on the left.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

        </div>
      </section>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove all processes?</DialogTitle>
            <DialogDescription>
              This removes {processes.length} process{processes.length === 1 ? "" : "es"} from the list. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary"
            >
              Keep them
            </button>
            <button
              type="button"
              onClick={confirmClearAll}
              className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Yes, remove all
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
