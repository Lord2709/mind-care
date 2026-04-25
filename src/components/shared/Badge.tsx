import { ReactNode } from "react";

type Tone = "neutral" | "good" | "warn" | "bad" | "brand";

const STYLES: Record<Tone, string> = {
  neutral: "bg-ink-100 text-ink-800 dark:bg-ink-800 dark:text-ink-100",
  good: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  bad: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
  brand: "bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge ${STYLES[tone]}`}>{children}</span>;
}
