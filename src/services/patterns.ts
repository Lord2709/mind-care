import { Trigger } from "../types/mental";
import { FHIRService } from "./fhir";
import { Observation } from "../types/fhir";

interface DistortionRow {
  date: string;
  type: string;
  quote?: string;
}

export function getDistortionHistory(days = 7): DistortionRow[] {
  const from = new Date(Date.now() - days * 86400000);
  return FHIRService.getObservationsByCode("COGNITION", { from, to: new Date() }).map((o) => ({
    date: o.effectiveDateTime,
    type: o.valueString ?? "unknown",
    quote: o.note?.[0]?.text,
  }));
}

export function getDistortionCounts(days = 7) {
  const counts = new Map<string, number>();
  for (const r of getDistortionHistory(days)) {
    counts.set(r.type, (counts.get(r.type) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([type, count]) => ({ type, count }));
}

function valueOf(o: Observation): number | undefined {
  return o.valueQuantity?.value;
}

export function findTopTriggers(): Trigger[] {
  const triggers: Trigger[] = [];
  const stress = FHIRService.getObservationsByCode("STRESS", { from: new Date(Date.now() - 14 * 86400000), to: new Date() });

  // Time-of-day analysis
  const buckets = { morning: [] as number[], afternoon: [] as number[], evening: [] as number[], night: [] as number[] };
  for (const o of stress) {
    const v = valueOf(o);
    if (v === undefined) continue;
    const h = new Date(o.effectiveDateTime).getHours();
    if (h < 6) buckets.night.push(v);
    else if (h < 12) buckets.morning.push(v);
    else if (h < 18) buckets.afternoon.push(v);
    else buckets.evening.push(v);
  }
  const tod = Object.entries(buckets)
    .filter(([, vs]) => vs.length)
    .map(([k, vs]) => ({ k, avg: vs.reduce((a, b) => a + b, 0) / vs.length, n: vs.length }))
    .sort((a, b) => b.avg - a.avg)[0];
  if (tod && tod.avg > 5) {
    triggers.push({
      label: `${tod.k.charAt(0).toUpperCase() + tod.k.slice(1)} stress spikes`,
      confidence: Math.min(95, Math.round((tod.avg / 10) * 100)),
      evidence: `Avg stress ${tod.avg.toFixed(1)} over ${tod.n} ${tod.k} sessions`,
      suggestion: `Schedule a 5-min breathing break before ${tod.k}.`,
    });
  }

  // Day-of-week analysis
  const dow: Record<string, number[]> = {};
  for (const o of stress) {
    const v = valueOf(o);
    if (v === undefined) continue;
    const day = new Date(o.effectiveDateTime).toLocaleDateString("en-US", { weekday: "long" });
    (dow[day] ||= []).push(v);
  }
  const worstDay = Object.entries(dow)
    .map(([d, vs]) => ({ d, avg: vs.reduce((a, b) => a + b, 0) / vs.length, n: vs.length }))
    .sort((a, b) => b.avg - a.avg)[0];
  if (worstDay && worstDay.avg > 5) {
    triggers.push({
      label: `${worstDay.d}s carry the highest load`,
      confidence: Math.min(90, Math.round((worstDay.avg / 10) * 100)),
      evidence: `Stress averages ${worstDay.avg.toFixed(1)} on ${worstDay.d}s`,
      suggestion: `Plan one restorative activity each ${worstDay.d}.`,
    });
  }

  // Sleep -> next-day stress correlation (simple lag check)
  const sleepObs = FHIRService.getObservationsByCode("SLEEP", { from: new Date(Date.now() - 14 * 86400000), to: new Date() });
  let lagHits = 0;
  let lagTotal = 0;
  for (const s of sleepObs) {
    const v = valueOf(s);
    if (v === undefined) continue;
    const day = new Date(s.effectiveDateTime); day.setHours(0, 0, 0, 0);
    const next = new Date(day); next.setDate(day.getDate() + 1);
    const nextEnd = new Date(next); nextEnd.setHours(23, 59, 59, 999);
    const stressNext = FHIRService.getObservationsByCode("STRESS", { from: next, to: nextEnd }).map(valueOf).filter((x): x is number => x !== undefined);
    if (!stressNext.length) continue;
    const sNextAvg = stressNext.reduce((a, b) => a + b, 0) / stressNext.length;
    lagTotal++;
    if (v < 6 && sNextAvg > 6) lagHits++;
  }
  if (lagTotal > 1 && lagHits / lagTotal > 0.4) {
    triggers.push({
      label: "Poor sleep → next-day stress",
      confidence: Math.round((lagHits / lagTotal) * 100),
      evidence: `${lagHits} of ${lagTotal} short-sleep nights preceded high-stress days`,
      suggestion: "Try a 10-minute wind-down routine before bed.",
    });
  }

  return triggers.slice(0, 3);
}

export function buildEmotionalArc(days = 7) {
  const from = new Date(Date.now() - days * 86400000);
  const comms = FHIRService.getCommunications().filter((c) => new Date(c.sent).getTime() >= from.getTime());
  return comms
    .map((c) => {
      const aiMsg = c.payload.find((p) => p.speaker === "ai");
      return {
        id: c.id,
        time: c.sent,
        channel: c.channel ?? "chat",
        emotion: aiMsg?.emotion ?? "neutral",
        stress: aiMsg?.stress ?? 0,
        summary: c.summary ?? c.payload[0]?.contentString.slice(0, 80) ?? "",
        distortion: aiMsg?.distortion ?? null,
      };
    })
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
}

export function buildSessionHeatmap() {
  const from = new Date(Date.now() - 7 * 86400000);
  const stress = FHIRService.getObservationsByCode("STRESS", { from, to: new Date() });
  const grid: Record<string, Record<string, { sum: number; n: number }>> = {};
  const slots = ["morning", "afternoon", "evening", "night"];
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toLocaleDateString("en-US", { weekday: "short" }));
    grid[d.toLocaleDateString("en-US", { weekday: "short" })] = { morning: { sum: 0, n: 0 }, afternoon: { sum: 0, n: 0 }, evening: { sum: 0, n: 0 }, night: { sum: 0, n: 0 } };
  }
  for (const o of stress) {
    const v = valueOf(o);
    if (v === undefined) continue;
    const dt = new Date(o.effectiveDateTime);
    const day = dt.toLocaleDateString("en-US", { weekday: "short" });
    if (!grid[day]) continue;
    const h = dt.getHours();
    const slot = h < 6 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
    grid[day][slot].sum += v;
    grid[day][slot].n += 1;
  }
  return { days, slots, cells: grid };
}

export function smallWins(): string[] {
  const wins: string[] = [];
  const sleepLast3 = FHIRService.getObservationsByCode("SLEEP", { from: new Date(Date.now() - 3 * 86400000), to: new Date() });
  if (sleepLast3.length >= 3 && sleepLast3.every((o) => (o.valueQuantity?.value ?? 0) >= 7)) {
    wins.push("Good sleep 3 days in a row");
  }
  const moodLast3 = FHIRService.getObservationsByCode("MOOD", { from: new Date(Date.now() - 3 * 86400000), to: new Date() });
  if (moodLast3.length >= 2 && moodLast3.every((o) => (o.valueQuantity?.value ?? 0) >= 7)) {
    wins.push("Mood holding steady above 7");
  }
  if (FHIRService.getObservationsByCode("VOICE_BIO").length >= 3) {
    wins.push("3 voice check-ins logged this week");
  }
  return wins.slice(0, 3);
}
