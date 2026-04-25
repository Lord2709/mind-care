import { useTranslation } from "react-i18next";
import { RiskLevel } from "../../types/mental";
import { CRISIS_LINES } from "../../constants/interventions";
import { useAppStore } from "../../store/useAppStore";

export function EscalationPrompt({ risk }: { risk: RiskLevel }) {
  const { t } = useTranslation();
  const { settings } = useAppStore();
  if (risk === "low" || risk === "mild") return null;

  if (risk === "moderate") {
    return (
      <div className="card border-l-4 border-amber-500 bg-amber-50/70 dark:bg-amber-900/20 p-4">
        <div className="font-semibold text-amber-800 dark:text-amber-200">{t("escalation.tier2")}</div>
        <a className="text-sm text-brand-600 underline mt-2 inline-block" href="https://findahelpline.com" target="_blank" rel="noreferrer">
          {t("escalation.findTherapist")} →
        </a>
      </div>
    );
  }
  const lines = CRISIS_LINES[settings.language] ?? CRISIS_LINES.en;
  return (
    <div className="card border-l-4 border-rose-600 bg-rose-50/70 dark:bg-rose-900/20 p-4">
      <div className="font-semibold text-rose-800 dark:text-rose-200">{t("escalation.tier3")}</div>
      <div className="mt-2 space-y-1.5 text-sm">
        {lines.map((l) => (
          <div key={l.country}><strong>{l.country}:</strong> {l.phone} <span className="text-ink-400">— {l.text}</span></div>
        ))}
      </div>
    </div>
  );
}
