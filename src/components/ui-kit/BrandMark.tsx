interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  showCredit?: boolean;
  className?: string;
}

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/xer0byte-logo.png`;

const SIZES = {
  sm: { box: "h-8 w-8 rounded p-0.5", text: "text-sm", sub: "text-[10px]" },
  md: { box: "h-10 w-10 rounded-md p-1", text: "text-base", sub: "text-[10px]" },
  lg: { box: "h-16 w-16 rounded-lg p-1.5", text: "text-xl", sub: "text-[11px]" },
};

export const SOFTWARE_NAME = "Xer0byte";
export const DEVELOPER_NAME = "Ghaznain Ahmad";
export const SOFTWARE_TAGLINE = "CPU scheduling and performance simulator";

export default function BrandMark({ size = "md", showCredit = false, className = "" }: BrandMarkProps) {
  const s = SIZES[size];
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <img
        src={LOGO_SRC}
        alt={`${SOFTWARE_NAME} logo`}
        className={`shrink-0 border border-border bg-card object-contain ${s.box}`}
      />
      <span className="min-w-0">
        <span
          style={{ fontFamily: "var(--font-display)" }}
          className={`block font-semibold leading-tight tracking-tight ${s.text}`}
        >
          Xer<span className="text-primary">0</span>byte
        </span>
        <span className={`block truncate leading-tight text-muted-foreground ${s.sub}`}>
          {showCredit ? `by ${DEVELOPER_NAME}` : "CPU scheduling lab"}
        </span>
      </span>
    </div>
  );
}
