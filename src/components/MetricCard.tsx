interface Props {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}

export default function MetricCard({ label, value, hint, accent }: Props) {
  return (
    <div className={`rounded-md border border-border bg-card p-4 ${accent ? "border-l-2 border-l-primary" : ""}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p style={{ fontFamily: "var(--font-display)" }} className="mt-1 text-2xl font-semibold leading-tight">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
