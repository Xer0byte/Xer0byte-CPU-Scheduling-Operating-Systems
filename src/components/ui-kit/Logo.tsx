import { useState } from "react";

/** The uploaded bitmap logo, served from the public folder. */
const PNG_SRC = `${import.meta.env.BASE_URL}assets/xer0byte-logo.png`;
/** A vector mark committed as text, so it always survives a copy/deploy. */
const SVG_SRC = `${import.meta.env.BASE_URL}assets/xer0byte-mark.svg`;

interface LogoProps {
  alt: string;
  /** Classes for the frame around the mark. */
  className?: string;
}

/**
 * Shows the Xer0byte logo, with two safety nets so the brand never appears as
 * a broken image:
 *   1. if the uploaded picture cannot be loaded, the vector mark is used
 *   2. if that also fails, the Xer0byte wordmark is drawn instead
 */
export default function Logo({ alt, className = "" }: LogoProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  if (step === 2) {
    return (
      <span
        className={`flex items-center justify-center border border-border bg-card font-semibold tracking-tight text-primary ${className}`}
        style={{ fontFamily: "var(--font-display)" }}
        aria-label={alt}
        role="img"
      >
        X0
      </span>
    );
  }

  return (
    <img
      src={step === 0 ? PNG_SRC : SVG_SRC}
      alt={alt}
      loading="eager"
      decoding="async"
      onError={() => setStep(step === 0 ? 1 : 2)}
      className={`border border-border bg-card object-contain ${className}`}
    />
  );
}
