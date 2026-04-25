import { useState } from "react";
import { Modal } from "../shared/Modal";
import { CRISIS_LINES } from "../../constants/interventions";
import { useAppStore } from "../../store/useAppStore";
import { useTranslation } from "react-i18next";

export function EmergencyButton() {
  const [open, setOpen] = useState(false);
  const { settings } = useAppStore();
  const { t } = useTranslation();
  const lines = CRISIS_LINES[settings.language] ?? CRISIS_LINES.en;
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-20 md:bottom-5 right-4 z-30 w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-lg grid place-items-center text-lg"
        aria-label="Emergency support"
        title="Emergency support"
      >
        ❤️
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("escalation.crisis")}>
        <p className="text-sm text-ink-600 dark:text-ink-400 mb-4">
          You are not alone. If things feel overwhelming, reach out to a real person now.
        </p>
        <div className="space-y-3">
          {lines.map((l) => (
            <div key={l.country} className="card p-3 border border-rose-200 dark:border-rose-900/40">
              <div className="text-sm font-semibold">{l.country}</div>
              <div className="text-sm">{l.phone}</div>
              <div className="caption">{l.text}</div>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <a
            href="https://findahelpline.com"
            target="_blank"
            rel="noreferrer"
            className="text-sm text-brand-600 underline"
          >
            {t("escalation.findTherapist")} →
          </a>
        </div>
      </Modal>
    </>
  );
}
