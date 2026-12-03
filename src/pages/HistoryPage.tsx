import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, FolderOpen, Trash2 } from "lucide-react";
import { useSim } from "../contexts/SimContext";
import { n } from "../lib/format";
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

interface ConfirmState {
  kind: "one" | "all";
  id?: string;
  label: string;
}

export default function HistoryPage() {
  const { history, deleteHistory, clearHistory, reopen } = useSim();
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const navigate = useNavigate();

  const runConfirmed = () => {
    if (!confirm) return;
    if (confirm.kind === "all") {
      clearHistory();
      setMessage("All saved runs were deleted.");
    } else if (confirm.id) {
      deleteHistory(confirm.id);
      setMessage("Saved run deleted.");
    }
    setConfirm(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Saved on this device"
        title="Saved runs"
        description="Every run you save is kept in this browser. Reopen one to load its processes and results again."
        actions={
          history.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                setConfirm({
                  kind: "all",
                  label: `Delete all ${history.length} saved runs? This cannot be undone.`,
                })
              }
              className="flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-secondary"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete all saved runs
            </button>
          ) : undefined
        }
      />

      <Panel title="Your saved runs" description={`${history.length} saved in this browser.`} bodyClassName="p-0">
        {message && (
          <p className="border-b border-border bg-primary/10 px-4 py-2 text-xs font-semibold text-primary">{message}</p>
        )}

        {history.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold">Nothing saved yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
              Run a simulation and press Save this run. It then appears here so you can reopen it later.
            </p>
            <Link
              to="/simulator"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
            >
              Open the simulator
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{entry.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {entry.algorithmLabel} - {entry.processes.length} process
                    {entry.processes.length === 1 ? "" : "es"} - average waiting {n(entry.metrics.avgWaiting)} -{" "}
                    {new Date(entry.savedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      reopen(entry);
                      navigate("/simulator");
                    }}
                    className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Reopen
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        kind: "one",
                        id: entry.id,
                        label: `Delete the saved run "${entry.label}"? This cannot be undone.`,
                      })
                    }
                    aria-label={`Delete ${entry.label}`}
                    className="rounded-md border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-primary/10 hover:text-primary"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm deletion</DialogTitle>
            <DialogDescription>{confirm?.label}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => setConfirm(null)}
              className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={runConfirmed}
              className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Yes, delete
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
