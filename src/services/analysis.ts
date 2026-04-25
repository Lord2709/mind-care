import { Baseline, DriftScore, RiskLevel, Trajectory, TrajectoryLabel } from "../types/mental";
import { FHIRService } from "./fhir";
import { Observation } from "../types/fhir";

function avg(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function valueOf(o: Observation): number | undefined {
  return o.valueQuantity?.value;
}

export function buildBaseline(): Baseline | null {
  const from = new Date(Date.now() - 30 * 86400000);
  const range = { from, to: new Date() };
  const moods = FHIRService.getObservationsByCode("MOOD", range).map(valueOf).filter((v): v is number => v !== undefined);
  const stress = FHIRService.getObservationsByCode("STRESS", range).map(valueOf).filter((v): v is number => v !== undefined);
  const energy = FHIRService.getObservationsByCode("ENERGY", range).map(valueOf).filter((v): v is number => v !== undefined);
  const sleep = FHIRService.getObservationsByCode("SLEEP", range).map(valueOf).filter((v): v is number => v !== undefined);
  if (moods.length < 3) return null;
  const voiceObs = FHIRService.getObservationsByCode("VOICE_BIO", range);
  const speechRates = voiceObs
    .map((o) => o.component?.find((c) => c.code.coding[0]?.code === "speech_rate")?.valueQuantity?.value)
    .filter((v): v is number => v !== undefined);
  const pitchVars = voiceObs
    .map((o) => o.component?.find((c) => c.code.coding[0]?.code === "pitch_variability")?.valueQuantity?.value)
    .filter((v): v is number => v !== undefined);

  const hours = voiceObs.map((o) => new Date(o.effectiveDateTime).getHours());
  const counts: Record<Baseline["typical_session_time"], number> = { morning: 0, afternoon: 0, evening: 0 };
  for (const h of hours) {
    if (h < 12) counts.morning++;
    else if (h < 18) counts.afternoon++;
    else counts.evening++;
  }
  const typical = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "morning") as Baseline["typical_session_time"];

  return {
    avg_mood: Number(avg(moods).toFixed(2)),
    avg_stress: Number(avg(stress).toFixed(2)),
    avg_energy: Number(avg(energy).toFixed(2)),
    avg_sleep: Number(avg(sleep).toFixed(2)),
    avg_speech_rate: Number(avg(speechRates).toFixed(1)),
    avg_pitch_variability: Number(avg(pitchVars).toFixed(2)),
    typical_session_time: typical,
    computed_at: new Date().toISOString(),
    sample_days: moods.length,
  };
}

export function computeDrift(baseline: Baseline | null): DriftScore | null {
  if (!baseline) return null;
  const from = new Date(Date.now() - 3 * 86400000);
  const range = { from, to: new Date() };
  const recent = (k: Parameters<typeof FHIRService.getObservationsByCode>[0]) =>
    avg(FHIRService.getObservationsByCode(k, range).map(valueOf).filter((v): v is number => v !== undefined));
  const curMood = recent("MOOD") || baseline.avg_mood;
  const curStress = recent("STRESS") || baseline.avg_stress;
  const curEnergy = recent("ENERGY") || baseline.avg_energy;
  const curSleep = recent("SLEEP") || baseline.avg_sleep;

  const pct = (cur: number, base: number) => (base ? ((cur - base) / base) * 100 : 0);
  const moodDrift = pct(curMood, baseline.avg_mood);
  const sleepDrift = pct(curSleep, baseline.avg_sleep);
  const energyDrift = pct(curEnergy, baseline.avg_energy);

  // voice drift = euclidean distance of recent voice biomarker vector from baseline
  const voiceObs = FHIRService.getObservationsByCode("VOICE_BIO", range);
  let voiceDrift = 0;
  if (voiceObs.length) {
    const sr = avg(
      voiceObs
        .map((o) => o.component?.find((c) => c.code.coding[0]?.code === "speech_rate")?.valueQuantity?.value)
        .filter((v): v is number => v !== undefined),
    );
    const pv = avg(
      voiceObs
        .map((o) => o.component?.find((c) => c.code.coding[0]?.code === "pitch_variability")?.valueQuantity?.value)
        .filter((v): v is number => v !== undefined),
    );
    const dSR = baseline.avg_speech_rate ? (sr - baseline.avg_speech_rate) / baseline.avg_speech_rate : 0;
    const dPV = baseline.avg_pitch_variability ? (pv - baseline.avg_pitch_variability) / baseline.avg_pitch_variability : 0;
    voiceDrift = Math.sqrt(dSR * dSR + dPV * dPV) * 100;
  }

  // overall_drift weighted: declines = positive drift score (worse)
  const overall =
    Math.abs(moodDrift) * 0.35 +
    Math.abs(sleepDrift) * 0.3 +
    voiceDrift * 0.2 +
    Math.abs(energyDrift) * 0.15;

  // direction: are mood/energy declining and stress rising?
  const declining = moodDrift < -5 || energyDrift < -5 || sleepDrift < -5 || curStress > baseline.avg_stress + 1;
  const improving = moodDrift > 5 && energyDrift > 5 && sleepDrift >= -2;
  const direction =
    overall > 60 ? "critical" : declining ? "declining" : improving ? "improving" : "stable";

  const risk: RiskLevel =
    overall > 60 ? "high" : overall > 30 ? "moderate" : overall > 15 ? "mild" : "low";

  return {
    drift_score: Number(overall.toFixed(1)),
    mood_drift: Number(moodDrift.toFixed(1)),
    sleep_drift: Number(sleepDrift.toFixed(1)),
    voice_drift: Number(voiceDrift.toFixed(1)),
    energy_drift: Number(energyDrift.toFixed(1)),
    overall_drift: Number(overall.toFixed(1)),
    drift_direction: direction,
    risk_level: risk,
    computed_at: new Date().toISOString(),
  };
}

function dailyDrift(baseline: Baseline, day: Date): number {
  const from = new Date(day); from.setHours(0, 0, 0, 0);
  const to = new Date(day); to.setHours(23, 59, 59, 999);
  const range = { from, to };
  const m = avg(FHIRService.getObservationsByCode("MOOD", range).map(valueOf).filter((v): v is number => v !== undefined)) || baseline.avg_mood;
  const s = avg(FHIRService.getObservationsByCode("SLEEP", range).map(valueOf).filter((v): v is number => v !== undefined)) || baseline.avg_sleep;
  const e = avg(FHIRService.getObservationsByCode("ENERGY", range).map(valueOf).filter((v): v is number => v !== undefined)) || baseline.avg_energy;
  const md = baseline.avg_mood ? Math.abs((m - baseline.avg_mood) / baseline.avg_mood) * 100 : 0;
  const sd = baseline.avg_sleep ? Math.abs((s - baseline.avg_sleep) / baseline.avg_sleep) * 100 : 0;
  const ed = baseline.avg_energy ? Math.abs((e - baseline.avg_energy) / baseline.avg_energy) * 100 : 0;
  return md * 0.4 + sd * 0.35 + ed * 0.25;
}

export function predictTrajectory(baseline: Baseline | null): Trajectory {
  const empty: Trajectory = {
    history: [],
    forecast: [],
    burnout_probability: 0,
    days_to_critical: null,
    label: "stable",
    slope: 0,
  };
  if (!baseline) return empty;
  const today = new Date();
  const history: { date: string; drift: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    history.push({ date: d.toISOString().slice(0, 10), drift: Number(dailyDrift(baseline, d).toFixed(1)) });
  }
  // Linear regression on drift vs day index
  const xs = history.map((_, i) => i);
  const ys = history.map((h) => h.drift);
  const meanX = avg(xs);
  const meanY = avg(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const forecast: { date: string; drift: number }[] = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const x = xs.length - 1 + i;
    const drift = Math.max(0, slope * x + intercept);
    forecast.push({ date: d.toISOString().slice(0, 10), drift: Number(drift.toFixed(1)) });
  }
  const projected = forecast[forecast.length - 1]?.drift ?? meanY;
  const burnoutProbability = Math.min(100, Math.round((projected / 60) * 100));
  let daysToCritical: number | null = null;
  if (slope > 0) {
    const crit = (60 - intercept) / slope - (xs.length - 1);
    if (crit > 0 && crit < 14) daysToCritical = Math.round(crit);
  }
  const label: TrajectoryLabel =
    burnoutProbability > 70 ? "high_risk" : burnoutProbability > 45 ? "moderate_risk" : burnoutProbability > 25 ? "mild_concern" : "stable";

  return {
    history,
    forecast,
    burnout_probability: burnoutProbability,
    days_to_critical: daysToCritical,
    label,
    slope: Number(slope.toFixed(2)),
  };
}
