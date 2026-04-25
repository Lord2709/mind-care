import { Fragment, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { AppShell } from "../components/layout/AppShell";
import { Card } from "../components/shared/Card";
import { Badge } from "../components/shared/Badge";
import { useAppStore } from "../store/useAppStore";
import { FHIRService } from "../services/fhir";
import { buildSessionHeatmap } from "../services/patterns";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, AreaChart, Area, ReferenceLine, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend,
} from "recharts";

interface DayRow { date: string; mood: number; stress: number; energy: number; sleep: number; drift?: number }

function dayKey(d: Date) { return d.toISOString().slice(0, 10); }

function buildWeekly(): DayRow[] {
  const out: DayRow[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
    const next = new Date(d); next.setDate(d.getDate() + 1);
    const range = { from: d, to: next };
    const avg = (k: Parameters<typeof FHIRService.getObservationsByCode>[0]) => {
      const vals = FHIRService.getObservationsByCode(k, range)
        .map((o) => o.valueQuantity?.value)
        .filter((v): v is number => v !== undefined);
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    };
    out.push({
      date: d.toLocaleDateString("en-US", { weekday: "short" }),
      mood: Number(avg("MOOD").toFixed(1)),
      stress: Number(avg("STRESS").toFixed(1)),
      energy: Number(avg("ENERGY").toFixed(1)),
      sleep: Number(avg("SLEEP").toFixed(1)),
    });
  }
  return out;
}

function radarData(baseline: { speech_rate: number; pitch: number; pause: number; energy: number; warmth: number } | null, current: typeof baseline) {
  if (!baseline || !current) return [] as { axis: string; baseline: number; week: number }[];
  return [
    { axis: "Energy", baseline: baseline.energy, week: current.energy },
    { axis: "Pitch Var.", baseline: baseline.pitch, week: current.pitch },
    { axis: "Speech Rate", baseline: baseline.speech_rate, week: current.speech_rate },
    { axis: "Pauses", baseline: baseline.pause, week: current.pause },
    { axis: "Warmth", baseline: baseline.warmth, week: current.warmth },
  ];
}

function voiceMetrics(daysAgoFrom: number, daysAgoTo: number) {
  const from = new Date(); from.setDate(from.getDate() - daysAgoFrom);
  const to = new Date(); to.setDate(to.getDate() - daysAgoTo);
  const obs = FHIRService.getObservationsByCode("VOICE_BIO", { from, to });
  if (!obs.length) return null;
  const avgComp = (code: string) => {
    const vals = obs.map((o) => o.component?.find((c) => c.code.coding[0]?.code === code)?.valueQuantity?.value).filter((v): v is number => v !== undefined);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };
  // Normalize to 0-10 ish
  return {
    energy: Math.min(10, avgComp("energy_level") / 10),
    pitch: Math.min(10, avgComp("pitch_variability")),
    speech_rate: Math.min(10, avgComp("speech_rate") / 20),
    pause: Math.min(10, avgComp("pause_frequency")),
    warmth: Math.min(10, 10 - avgComp("pause_frequency")),
  };
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="card p-4">
      <div className="caption">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      {hint && <div className="text-xs mt-1"><Badge tone={tone ?? "neutral"}>{hint}</Badge></div>}
    </div>
  );
}

export default function Monitor() {
  const { t } = useTranslation();
  const { drift, trajectory, recompute } = useAppStore();
  useEffect(() => { recompute(); }, [recompute]);

  const weekly = useMemo(() => buildWeekly(), []);
  const lastWeekly = useMemo(() => {
    const out: DayRow[] = [];
    for (let i = 13; i >= 7; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
      const next = new Date(d); next.setDate(d.getDate() + 1);
      const range = { from: d, to: next };
      const avg = (k: Parameters<typeof FHIRService.getObservationsByCode>[0]) => {
        const vals = FHIRService.getObservationsByCode(k, range).map((o) => o.valueQuantity?.value).filter((v): v is number => v !== undefined);
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      };
      out.push({ date: dayKey(d), mood: avg("MOOD"), stress: avg("STRESS"), energy: avg("ENERGY"), sleep: avg("SLEEP") });
    }
    return out;
  }, []);

  const avg = (rows: DayRow[], k: keyof DayRow) => {
    const vals = rows.map((r) => r[k] as number).filter((v) => v > 0);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };
  const moodAvg = avg(weekly, "mood");
  const moodPrev = avg(lastWeekly, "mood");
  const moodChange = moodPrev ? ((moodAvg - moodPrev) / moodPrev) * 100 : 0;
  const highStressHrs = weekly.reduce((acc, d) => acc + (d.stress > 6 ? 4 : 0), 0);
  const sleepConsistency = weekly.length
    ? Math.round(100 - (Math.max(...weekly.map((d) => d.sleep)) - Math.min(...weekly.map((d) => d.sleep || 7))) * 10)
    : 0;
  const recoverySpeed = drift?.drift_score ? Math.max(1, Math.round(drift.drift_score / 10)) : 2;

  const trajectoryData = useMemo(() => {
    if (!trajectory) return [] as { date: string; actual?: number; forecast?: number }[];
    const hist = trajectory.history.map((h) => ({ date: h.date.slice(5), actual: h.drift }));
    const fore = trajectory.forecast.map((h) => ({ date: h.date.slice(5), forecast: h.drift }));
    if (hist.length) {
      // bridge so dashed line connects
      fore.unshift({ date: hist[hist.length - 1].date, forecast: hist[hist.length - 1].actual });
    }
    return [...hist, ...fore];
  }, [trajectory]);

  const baselineRadar = useMemo(() => voiceMetrics(30, 7), []);
  const currentRadar = useMemo(() => voiceMetrics(7, 0), []);
  const radar = useMemo(() => radarData(baselineRadar, currentRadar), [baselineRadar, currentRadar]);

  const heatmap = useMemo(() => buildSessionHeatmap(), []);
  const cellColor = (avg: number) => {
    if (!avg) return "bg-ink-100 dark:bg-ink-800";
    if (avg > 7) return "bg-rose-500";
    if (avg > 5) return "bg-amber-500";
    if (avg > 3) return "bg-emerald-400";
    return "bg-emerald-200 dark:bg-emerald-900/40";
  };

  return (
    <AppShell title={t("nav.monitor")}>
      <div className="space-y-5">
        <h1 className="h1">{t("monitor.title")}</h1>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label={t("monitor.avgMood")} value={moodAvg.toFixed(1)}
            hint={`${moodChange >= 0 ? "↑" : "↓"} ${Math.abs(moodChange).toFixed(0)}% ${t("monitor.vsLastWeek")}`}
            tone={moodChange >= 0 ? "good" : "warn"} />
          <Stat label={t("monitor.highStressHrs")} value={`${highStressHrs}h`} tone={highStressHrs > 12 ? "bad" : "warn"} />
          <Stat label={t("monitor.sleepConsistency")} value={`${Math.max(0, Math.min(100, sleepConsistency))}%`} tone={sleepConsistency > 70 ? "good" : "warn"} />
          <Stat label={t("monitor.recoverySpeed")} value={`${recoverySpeed}d`} hint="avg" />
        </div>

        <Card title={t("monitor.weekly7day")}>
          <div className="h-72">
            <ResponsiveContainer>
              <LineChart data={weekly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" />
                <YAxis domain={[0, 10]} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="mood" stroke="#7C3AED" strokeWidth={2} dot />
                <Line type="monotone" dataKey="stress" stroke="#DC2626" strokeWidth={2} dot />
                <Line type="monotone" dataKey="energy" stroke="#0D9488" strokeWidth={2} dot />
                <Line type="monotone" dataKey="sleep" stroke="#0EA5E9" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title={t("monitor.burnoutTrajectory")}
          action={trajectory && <Badge tone={trajectory.label === "high_risk" ? "bad" : trajectory.label === "moderate_risk" ? "warn" : "good"}>{trajectory.label.replace("_", " ")}</Badge>}>
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={trajectoryData}>
                <defs>
                  <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <ReferenceLine y={30} stroke="#D97706" strokeDasharray="3 3" label="caution" />
                <ReferenceLine y={60} stroke="#DC2626" strokeDasharray="3 3" label="risk" />
                <Area type="monotone" dataKey="actual" stroke="#7C3AED" strokeWidth={2} fill="url(#actGrad)" />
                <Area type="monotone" dataKey="forecast" stroke="#7C3AED" strokeDasharray="6 4" strokeWidth={2} fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {trajectory && (
            <div className="caption mt-2">Burnout probability over the next 4 days: <strong>{trajectory.burnout_probability}%</strong></div>
          )}
        </Card>

        <Card title={t("monitor.voiceBiomarkers")}>
          {radar.length ? (
            <div className="h-72">
              <ResponsiveContainer>
                <RadarChart data={radar}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="axis" />
                  <PolarRadiusAxis angle={30} domain={[0, 10]} />
                  <Radar name="Baseline" dataKey="baseline" stroke="#94A3B8" fill="#94A3B8" fillOpacity={0.4} />
                  <Radar name="This week" dataKey="week" stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.5} />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="caption">Log a few voice sessions to see your biomarker trends.</p>
          )}
        </Card>

        <Card title={t("monitor.heatmap")}>
          <div className="overflow-x-auto">
            <div className="grid gap-1.5 min-w-[420px]" style={{ gridTemplateColumns: `60px repeat(${heatmap.days.length}, 1fr)` }}>
              <div />
              {heatmap.days.map((d) => <div key={d} className="text-center text-xs font-medium text-ink-400">{d}</div>)}
              {heatmap.slots.map((slot) => (
                <Fragment key={slot}>
                  <div className="text-xs text-ink-400 capitalize self-center">{slot}</div>
                  {heatmap.days.map((d) => {
                    const cell = heatmap.cells[d]?.[slot];
                    const a = cell ? (cell.n ? cell.sum / cell.n : 0) : 0;
                    return (
                      <div key={`${slot}-${d}`} className={`h-10 rounded-md ${cellColor(a)} grid place-items-center text-[11px] text-white font-semibold`} title={`${d} ${slot} — stress: ${a.toFixed(1)}`}>
                        {a ? a.toFixed(1) : ""}
                      </div>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 mt-3 text-xs text-ink-400">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-200" /> calm</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500" /> elevated</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-rose-500" /> high stress</span>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
