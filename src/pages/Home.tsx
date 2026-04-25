import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { Card } from "../components/shared/Card";
import { Button } from "../components/shared/Button";
import { Badge } from "../components/shared/Badge";
import { DriftAlert } from "../components/monitor/DriftAlert";
import { EscalationPrompt } from "../components/escalation/EscalationPrompt";
import { Slider } from "../components/shared/Slider";
import { Modal } from "../components/shared/Modal";
import { BreathingExercise } from "../components/interventions/BreathingExercise";
import { useAppStore } from "../store/useAppStore";
import { FHIRService } from "../services/fhir";
import { generateInsightLine } from "../services/ai";
import { smallWins } from "../services/patterns";

function ScoreCard({ label, value, unit }: { label: string; value: number; unit?: string }) {
  return (
    <div className="card p-4 flex flex-col gap-1">
      <span className="text-xs text-ink-400">{label}</span>
      <span className="text-2xl font-bold text-ink-900 dark:text-ink-100">{value}{unit ?? ""}</span>
    </div>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { drift, trajectory, recompute } = useAppStore();
  const [showLog, setShowLog] = useState(false);
  const [showBreathing, setShowBreathing] = useState(false);
  const [insight, setInsight] = useState<string>("");
  const [mood, setMood] = useState(6);
  const [stress, setStress] = useState(5);
  const [energy, setEnergy] = useState(6);
  const [sleep, setSleep] = useState(7);

  useEffect(() => {
    recompute();
  }, [recompute]);

  useEffect(() => {
    void generateInsightLine("write a short, kind insight about today's pattern in one sentence").then(setInsight);
  }, []);

  const wins = useMemo(() => smallWins(), []);
  const moodToday = useMemo(() => {
    const obs = FHIRService.getObservationsByCode("MOOD").slice(-1)[0];
    return obs?.valueQuantity?.value ?? 6;
  }, []);
  const stressToday = useMemo(() => {
    const obs = FHIRService.getObservationsByCode("STRESS").slice(-1)[0];
    return obs?.valueQuantity?.value ?? 5;
  }, []);
  const energyToday = useMemo(() => {
    const obs = FHIRService.getObservationsByCode("ENERGY").slice(-1)[0];
    return obs?.valueQuantity?.value ?? 6;
  }, []);
  const sleepToday = useMemo(() => {
    const obs = FHIRService.getObservationsByCode("SLEEP").slice(-1)[0];
    return obs?.valueQuantity?.value ?? 7;
  }, []);

  const stateLabel =
    stressToday > 7 ? t("home.stateLabels.stressed") :
    energyToday < 4 ? t("home.stateLabels.fatigued") :
    moodToday < 5 ? t("home.stateLabels.anxious") :
    moodToday >= 7 ? t("home.stateLabels.good") : t("home.stateLabels.calm");

  const stateBadge =
    stressToday > 7 || moodToday < 4 ? "bad" : stressToday > 5 || energyToday < 5 ? "warn" : "good";

  const burnoutPct = trajectory?.burnout_probability ?? 0;
  const gaugeColor = burnoutPct > 60 ? "#DC2626" : burnoutPct > 30 ? "#D97706" : "#10B981";

  const submitLog = () => {
    FHIRService.createObservation({ code: "MOOD", value: mood });
    FHIRService.createObservation({ code: "STRESS", value: stress });
    FHIRService.createObservation({ code: "ENERGY", value: energy });
    FHIRService.createObservation({ code: "SLEEP", value: sleep, unit: "h" });
    recompute();
    setShowLog(false);
  };

  return (
    <AppShell title={t("nav.home")}>
      <div className="space-y-4">
        <DriftAlert drift={drift} />
        <EscalationPrompt risk={drift?.risk_level ?? "low"} />

        <div className="flex items-center justify-between">
          <h1 className="h1">{t("home.title")}</h1>
          <Badge tone={stateBadge as "good" | "warn" | "bad"}>
            {t("home.subtitle")}: {stateLabel}
          </Badge>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <ScoreCard label={t("home.mood")} value={Number(moodToday)} />
          <ScoreCard label={t("home.stress")} value={Number(stressToday)} />
          <ScoreCard label={t("home.energy")} value={Number(energyToday)} />
          <ScoreCard label={t("home.sleep")} value={Number(sleepToday)} unit="h" />
        </div>

        <Card title={t("home.burnoutRisk")} subtitle={trajectory?.label ? trajectory.label.replace("_", " ") : undefined}>
          <div className="flex items-center gap-5">
            <div className="relative w-28 h-28">
              <svg viewBox="0 0 36 36" className="w-28 h-28 -rotate-90">
                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke="#E2E8F0" strokeWidth="3" />
                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none" stroke={gaugeColor} strokeWidth="3" strokeDasharray={`${burnoutPct}, 100`} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <div className="text-xl font-bold">{burnoutPct}%</div>
                  <div className="text-[10px] text-ink-400 uppercase">risk</div>
                </div>
              </div>
            </div>
            <div className="text-sm text-ink-600 dark:text-ink-400">
              {trajectory?.days_to_critical
                ? <>Trending toward critical in <strong>{trajectory.days_to_critical} days</strong>.</>
                : <>Trajectory looks <strong>{trajectory?.label ?? "stable"}</strong>.</>}
            </div>
          </div>
        </Card>

        <Card title={t("home.todaysInsight")}>
          <p className="text-sm text-ink-700 dark:text-ink-200">{insight || t("common.loading")}</p>
        </Card>

        <Card title={t("home.quickActions")}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <Button onClick={() => navigate("/voice")}>🎙️ {t("home.talkToAI")}</Button>
            <Button variant="secondary" onClick={() => setShowLog(true)}>📝 {t("home.logMood")}</Button>
            <Button variant="secondary" onClick={() => setShowBreathing(true)}>🌬️ {t("home.startBreathing")}</Button>
            <Button variant="secondary" onClick={() => navigate("/monitor")}>📊 {t("home.viewWeek")}</Button>
          </div>
        </Card>

        {wins.length > 0 && (
          <Card title={t("home.smallWins")}>
            <ul className="space-y-1.5">
              {wins.map((w) => (
                <li key={w} className="flex items-center gap-2 text-sm">
                  <span className="text-emerald-500">✓</span>
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <Modal open={showLog} onClose={() => setShowLog(false)} title={t("home.logMood")}
        footer={<><Button variant="ghost" onClick={() => setShowLog(false)}>{t("common.cancel")}</Button><Button onClick={submitLog}>{t("common.save")}</Button></>}>
        <div className="space-y-4">
          <Slider label={t("home.mood")} value={mood} onChange={setMood} />
          <Slider label={t("home.stress")} value={stress} onChange={setStress} />
          <Slider label={t("home.energy")} value={energy} onChange={setEnergy} />
          <Slider label={t("home.sleep")} value={sleep} min={3} max={12} unit="h" onChange={setSleep} />
        </div>
      </Modal>

      <Modal open={showBreathing} onClose={() => setShowBreathing(false)} title={t("intervention.boxBreathing")}>
        <BreathingExercise onClose={() => setShowBreathing(false)} />
      </Modal>
    </AppShell>
  );
}
