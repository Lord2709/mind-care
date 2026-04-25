import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/shared/Button";
import { Card } from "../components/shared/Card";
import { Slider } from "../components/shared/Slider";
import { LANGUAGES } from "../constants/languages";
import { Language } from "../types/mental";
import { useAppStore } from "../store/useAppStore";
import { FHIRService } from "../services/fhir";

export default function Onboarding() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { setHasOnboarded, recompute, updateSettings } = useAppStore();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const [mood, setMood] = useState(6);
  const [stress, setStress] = useState(5);
  const [sleep, setSleep] = useState(7);
  const [energy, setEnergy] = useState(6);
  const [consented, setConsented] = useState(false);
  const [personality, setPersonality] = useState<"calm" | "direct" | "gentle">("calm");
  const total = 5;

  const next = () => setStep((s) => Math.min(s + 1, total));
  const back = () => setStep((s) => Math.max(s - 1, 1));

  const finish = () => {
    FHIRService.createPatient({ name: name || "Friend", language, aiPersonality: personality });
    // baseline observations across last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      FHIRService.createObservation({ code: "MOOD", value: mood, effectiveDateTime: d.toISOString() });
      FHIRService.createObservation({ code: "STRESS", value: stress, effectiveDateTime: d.toISOString() });
      FHIRService.createObservation({ code: "SLEEP", value: sleep, unit: "h", effectiveDateTime: d.toISOString() });
      FHIRService.createObservation({ code: "ENERGY", value: energy, effectiveDateTime: d.toISOString() });
    }
    updateSettings({ language, aiPersonality: personality });
    void i18n.changeLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    setHasOnboarded(true);
    recompute();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-teal-50 dark:from-ink-900 dark:via-ink-900 dark:to-brand-900/20 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-brand-600 grid place-items-center text-white text-2xl font-bold">M</div>
          <h1 className="h1">{t("app.name")}</h1>
          <p className="text-ink-600 dark:text-ink-400">{t("onboarding.step", { current: step, total })}</p>
        </div>
        <Card>
          {step === 1 && (
            <div className="text-center space-y-3">
              <h2 className="h2">{t("onboarding.welcome")}</h2>
              <p className="text-sm text-ink-600 dark:text-ink-400">{t("onboarding.value")}</p>
              <div className="text-5xl py-4">🪷</div>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium block mb-1.5">{t("onboarding.yourName")}</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                  className="w-full rounded-lg border border-ink-200 dark:border-ink-800 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1.5">{t("onboarding.selectLanguage")}</label>
                <div className="grid grid-cols-3 gap-2">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => setLanguage(l.code)}
                      className={`p-3 rounded-lg border text-sm transition-colors ${
                        language === l.code
                          ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300"
                          : "border-ink-200 dark:border-ink-800"
                      }`}
                    >
                      <div className="text-lg">{l.flag}</div>
                      <div className="text-xs mt-0.5">{l.name}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="h2">{t("onboarding.baseline")}</h2>
                <p className="caption">{t("onboarding.baselineHint")}</p>
              </div>
              <Slider label={t("home.mood")} value={mood} onChange={setMood} />
              <Slider label={t("home.stress")} value={stress} onChange={setStress} />
              <Slider label={t("home.energy")} value={energy} onChange={setEnergy} />
              <Slider label={t("home.sleep")} value={sleep} min={3} max={12} unit="h" onChange={setSleep} />
            </div>
          )}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="h2">{t("onboarding.privacy")}</h2>
              <p className="text-sm text-ink-600 dark:text-ink-400">{t("onboarding.privacyBody")}</p>
              <ul className="text-sm space-y-1 text-ink-600 dark:text-ink-400 list-disc pl-5">
                <li>FHIR R4 schema, stored locally in your browser</li>
                <li>No raw audio is ever saved — only voice patterns</li>
                <li>You can export or delete everything anytime</li>
              </ul>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={consented} onChange={(e) => setConsented(e.target.checked)} />
                {t("onboarding.consent")}
              </label>
            </div>
          )}
          {step === 5 && (
            <div className="space-y-3">
              <h2 className="h2">{t("onboarding.personality")}</h2>
              <div className="grid grid-cols-1 gap-2">
                {(["calm", "direct", "gentle"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPersonality(p)}
                    className={`text-left p-3 rounded-lg border ${
                      personality === p ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30" : "border-ink-200 dark:border-ink-800"
                    }`}
                  >
                    <div className="text-sm font-semibold">{t(`profile.personalities.${p}`)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-between pt-5 mt-2 border-t border-ink-100 dark:border-ink-800">
            <Button variant="ghost" onClick={back} disabled={step === 1}>
              {t("common.back")}
            </Button>
            {step < total ? (
              <Button onClick={next} disabled={step === 4 && !consented}>{t("common.next")}</Button>
            ) : (
              <Button onClick={finish}>{t("onboarding.finish")}</Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
