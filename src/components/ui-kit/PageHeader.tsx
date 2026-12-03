import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export default function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col items-start justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
        )}
        <h1
          style={{ fontFamily: "var(--font-display)" }}
          className="mt-1.5 text-2xl font-semibold leading-tight sm:text-[28px]"
        >
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        <p className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:block">
          Xer<span className="text-primary">0</span>byte <span className="opacity-60">/</span> Ghaznain Ahmad
        </p>
      </div>
    </header>
  );
}
