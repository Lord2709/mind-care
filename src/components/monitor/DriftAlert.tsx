import { DriftScore } from "../../types/mental";

export function DriftAlert({ drift }: { drift: DriftScore | null }) {
  if (!drift || drift.drift_score < 20) return null;
  const worst = [
    { metric: "energy", v: drift.energy_drift },
    { metric: "sleep", v: drift.sleep_drift },
    { metric: "mood", v: drift.mood_drift },
  ].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  return (
    <div className="card border-l-4 border-amber-500 bg-amber-50/70 dark:bg-amber-900/20 p-4 animate-slideDown">
      <div className="flex items-start gap-3">
        <div className="text-xl">⚠️</div>
        <div>
          <div className="font-semibold text-amber-800 dark:text-amber-200">Behavioral drift detected</div>
          <div className="text-sm text-amber-700 dark:text-amber-300 mt-0.5">
            Your {worst.metric} has shifted {Math.abs(worst.v).toFixed(0)}% from your usual this week.
          </div>
        </div>
      </div>
    </div>
  );
}
