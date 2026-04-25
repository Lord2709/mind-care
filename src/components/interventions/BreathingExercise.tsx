import { useEffect, useState } from "react";
import { BREATHING_PATTERNS } from "../../constants/interventions";
import { useTranslation } from "react-i18next";
import { Button } from "../shared/Button";

const PHASES = ["inhale", "hold1", "exhale", "hold2"] as const;
type Phase = typeof PHASES[number];

export function BreathingExercise({ onClose, cycles = 4 }: { onClose: () => void; cycles?: number }) {
  const pat: { inhale: number; hold1: number; exhale: number; hold2: number; label: string } = BREATHING_PATTERNS.box;
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secLeft, setSecLeft] = useState<number>(pat.inhale);
  const [completed, setCompleted] = useState(0);
  const { t } = useTranslation();

  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => {
      if (completed >= cycles) {
        setRunning(false);
        return;
      }
      if (secLeft === 0) {
        const next = (phaseIdx + 1) % 4;
        const phase: Phase = PHASES[next];
        setPhaseIdx(next);
        setSecLeft(pat[phase]);
        if (next === 0) setCompleted((c) => c + 1);
        return;
      }
      setSecLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [running, secLeft, phaseIdx, completed, cycles, pat]);

  const phase = PHASES[phaseIdx];
  const phaseLabel = phase === "inhale" ? t("intervention.inhale") : phase === "exhale" ? t("intervention.exhale") : t("intervention.hold");
  const ringScale = phase === "inhale" ? "scale-110" : phase === "exhale" ? "scale-90" : "scale-100";

  return (
    <div className="text-center py-4">
      <p className="text-sm text-ink-400 mb-3">{pat.label}</p>
      <div className="relative w-44 h-44 mx-auto grid place-items-center">
        <div className={`absolute inset-0 rounded-full bg-brand-100 dark:bg-brand-900/40 transition-transform duration-1000 ${ringScale}`} />
        <div className="relative">
          <div className="text-3xl font-bold text-brand-700 dark:text-brand-300">{secLeft || pat[phase]}</div>
          <div className="text-sm text-ink-600 dark:text-ink-400 mt-1">{phaseLabel}</div>
        </div>
      </div>
      <p className="text-sm text-ink-400 mt-4">Cycle {Math.min(completed + 1, cycles)} / {cycles}</p>
      <div className="flex justify-center gap-2 mt-4">
        {!running ? (
          <Button onClick={() => { setRunning(true); setSecLeft(pat.inhale); setPhaseIdx(0); setCompleted(0); }}>
            {t("intervention.start")}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setRunning(false)}>{t("intervention.skip")}</Button>
        )}
        <Button variant="ghost" onClick={onClose}>{t("intervention.complete")}</Button>
      </div>
    </div>
  );
}
