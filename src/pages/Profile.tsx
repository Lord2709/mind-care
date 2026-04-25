import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppShell } from "../components/layout/AppShell";
import { Card } from "../components/shared/Card";
import { Button } from "../components/shared/Button";
import { Modal } from "../components/shared/Modal";
import { useAppStore } from "../store/useAppStore";
import { LANGUAGES } from "../constants/languages";
import { Language } from "../types/mental";
import { FHIRService } from "../services/fhir";
import { seedDemoData } from "../demo/seedData";
import { Patient } from "../types/fhir";

export default function Profile() {
  const { t, i18n } = useTranslation();
  const { settings, updateSettings, toggleDarkMode, hardReset, resetBaseline, recompute, setHasOnboarded } = useAppStore();
  const [patient, setPatient] = useState<Patient | null>(FHIRService.getPatient());
  const [showStored, setShowStored] = useState(false);
  const [therapistName, setTherapistName] = useState(settings.therapist?.name ?? "");
  const [therapistPhone, setTherapistPhone] = useState(settings.therapist?.phone ?? "");
  const [emName, setEmName] = useState(settings.emergencyContact?.name ?? "");
  const [emPhone, setEmPhone] = useState(settings.emergencyContact?.phone ?? "");

  useEffect(() => {
    document.documentElement.lang = settings.language;
    document.documentElement.dir = settings.language === "ar" ? "rtl" : "ltr";
  }, [settings.language]);

  const onLang = (l: Language) => {
    updateSettings({ language: l });
    void i18n.changeLanguage(l);
  };

  const exportFhir = () => {
    const bundle = FHIRService.exportFHIRBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "mindguardian-fhir.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAll = () => {
    if (!window.confirm("Delete all your data? This cannot be undone.")) return;
    hardReset();
    setHasOnboarded(false);
    location.reload();
  };

  const loadDemo = () => {
    seedDemoData();
    setHasOnboarded(true);
    recompute();
    setPatient(FHIRService.getPatient());
  };

  const saveContacts = () => {
    updateSettings({
      therapist: therapistName || therapistPhone ? { name: therapistName, phone: therapistPhone } : undefined,
      emergencyContact: emName || emPhone ? { name: emName, phone: emPhone } : undefined,
    });
  };

  return (
    <AppShell title={t("nav.profile")}>
      <div className="space-y-5">
        <h1 className="h1">{t("profile.title")}</h1>

        <Card>
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-brand-600 grid place-items-center text-white text-xl font-bold">
              {(patient?.name?.[0]?.given?.[0] ?? "?").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="font-semibold text-base">{patient?.name?.[0]?.given?.[0] ?? "Friend"}</div>
              {patient?.onboardingDate && (
                <div className="caption">Joined {new Date(patient.onboardingDate).toLocaleDateString()}</div>
              )}
            </div>
          </div>
        </Card>

        <Card title={t("profile.language")}>
          <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
            {LANGUAGES.map((l) => (
              <button key={l.code} onClick={() => onLang(l.code)}
                className={`p-2 rounded-lg border text-sm ${settings.language === l.code ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30" : "border-ink-200 dark:border-ink-800"}`}>
                <div className="text-lg">{l.flag}</div>
                <div className="text-xs">{l.name}</div>
              </button>
            ))}
          </div>
        </Card>

        <Card title={t("profile.personality")}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(["calm", "direct", "gentle"] as const).map((p) => (
              <button key={p} onClick={() => updateSettings({ aiPersonality: p })}
                className={`p-3 rounded-lg border text-sm font-semibold text-left ${settings.aiPersonality === p ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30" : "border-ink-200 dark:border-ink-800"}`}>
                {t(`profile.personalities.${p}`)}
              </button>
            ))}
          </div>
        </Card>

        <Card title={t("profile.notifications")}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="block mb-1">{t("profile.checkInTime")}</span>
              <input type="time" value={settings.dailyCheckInTime}
                onChange={(e) => updateSettings({ dailyCheckInTime: e.target.value })}
                className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-2 py-1.5 text-sm" />
            </label>
            <label className="text-sm">
              <span className="block mb-1">{t("profile.weeklyReportDay")}</span>
              <select value={settings.weeklyReportDay}
                onChange={(e) => updateSettings({ weeklyReportDay: e.target.value })}
                className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-2 py-1.5 text-sm">
                {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
          </div>
        </Card>

        <Card title={t("profile.escalation")}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="text-sm font-semibold mb-1">{t("profile.therapist")}</div>
              <input value={therapistName} onChange={(e) => setTherapistName(e.target.value)} placeholder={t("profile.name")}
                className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-2 py-1.5 text-sm mb-1.5" />
              <input value={therapistPhone} onChange={(e) => setTherapistPhone(e.target.value)} placeholder={t("profile.phone")}
                className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-2 py-1.5 text-sm" />
            </div>
            <div>
              <div className="text-sm font-semibold mb-1">{t("profile.emergencyContact")}</div>
              <input value={emName} onChange={(e) => setEmName(e.target.value)} placeholder={t("profile.name")}
                className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-2 py-1.5 text-sm mb-1.5" />
              <input value={emPhone} onChange={(e) => setEmPhone(e.target.value)} placeholder={t("profile.phone")}
                className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-2 py-1.5 text-sm" />
            </div>
          </div>
          <div className="mt-3">
            <Button onClick={saveContacts}>{t("common.save")}</Button>
          </div>
        </Card>

        <Card title={t("profile.privacy")}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <Button variant="secondary" onClick={exportFhir}>📤 {t("profile.exportFhir")}</Button>
            <Button variant="secondary" onClick={() => setShowStored(true)}>🗂️ {t("profile.whatStored")}</Button>
            <Button variant="secondary" onClick={() => { resetBaseline(); recompute(); }}>♻️ {t("profile.recalibrate")}</Button>
            <Button variant="secondary" onClick={loadDemo}>🎭 {t("profile.loadDemo")}</Button>
            <Button variant="secondary" onClick={toggleDarkMode}>{settings.darkMode ? "☀️" : "🌙"} {t("profile.darkMode")}</Button>
            <Button onClick={deleteAll} className="bg-rose-600 hover:bg-rose-700 text-white">🗑️ {t("profile.deleteData")}</Button>
          </div>
        </Card>
      </div>

      <Modal open={showStored} onClose={() => setShowStored(false)} title={t("profile.whatStored")}>
        <ul className="text-sm space-y-1.5 list-disc pl-5 text-ink-600 dark:text-ink-400">
          <li>FHIR R4 Patient resource (your name, language, onboarding date)</li>
          <li>Observations: mood, stress, energy, sleep, voice biomarkers, distortions, drift scores</li>
          <li>Communication resources: chat & voice session summaries (no raw audio)</li>
          <li>Conditions when high risk states are detected</li>
          <li>App settings (language, personality, dark mode)</li>
        </ul>
      </Modal>
    </AppShell>
  );
}
