import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppShell } from "../components/layout/AppShell";
import { Card } from "../components/shared/Card";
import { Badge } from "../components/shared/Badge";
import { useAppStore } from "../store/useAppStore";
import { buildEmotionalArc, smallWins } from "../services/patterns";
import { generateInsightLine } from "../services/ai";
import { FHIRService } from "../services/fhir";

export default function Mirror() {
  const { t } = useTranslation();
  const { recompute } = useAppStore();
  const [reflection, setReflection] = useState("");
  useEffect(() => { recompute(); }, [recompute]);

  useEffect(() => {
    void generateInsightLine("write a brief, kind, mirror-like reflection of the user's day in 2 sentences").then(setReflection);
  }, []);

  const todayArc = useMemo(() => {
    const all = buildEmotionalArc(1);
    return all;
  }, []);

  const sentiment = useMemo(() => {
    let pos = 0, neu = 0, neg = 0;
    for (const s of todayArc) {
      if (s.stress > 6) neg++;
      else if (s.stress > 3) neu++;
      else pos++;
    }
    const total = Math.max(1, pos + neu + neg);
    return { pos: Math.round((pos / total) * 100), neu: Math.round((neu / total) * 100), neg: Math.round((neg / total) * 100) };
  }, [todayArc]);

  const last14 = useMemo(() => {
    const out: { day: string; level: "good" | "warn" | "bad" | "empty" }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
      const next = new Date(d); next.setDate(d.getDate() + 1);
      const range = { from: d, to: next };
      const m = FHIRService.getObservationsByCode("MOOD", range).map((o) => o.valueQuantity?.value ?? 0);
      const s = FHIRService.getObservationsByCode("STRESS", range).map((o) => o.valueQuantity?.value ?? 0);
      const avgM = m.length ? m.reduce((a, b) => a + b, 0) / m.length : 0;
      const avgS = s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0;
      const level = !m.length ? "empty" : avgS > 7 ? "bad" : avgS > 5 || avgM < 5 ? "warn" : "good";
      out.push({ day: d.getDate().toString(), level });
    }
    return out;
  }, []);

  const wins = useMemo(() => smallWins(), []);
  const sleepStreak = useMemo(() => {
    let streak = 0;
    for (let i = 0; i < 14; i++) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
      const next = new Date(d); next.setDate(d.getDate() + 1);
      const obs = FHIRService.getObservationsByCode("SLEEP", { from: d, to: next });
      if (obs.length && (obs[obs.length - 1].valueQuantity?.value ?? 0) >= 7) streak++;
      else break;
    }
    return streak;
  }, []);

  const colorOf = (l: string) =>
    l === "good" ? "bg-emerald-500" : l === "warn" ? "bg-amber-500" : l === "bad" ? "bg-rose-500" : "bg-ink-200 dark:bg-ink-800";

  return (
    <AppShell title={t("nav.mirror")}>
      <div className="space-y-5">
        <h1 className="h1">{t("mirror.title")}</h1>

        <Card title={t("mirror.todaysReflection")}>
          <p className="text-base text-ink-800 dark:text-ink-100">{reflection || t("common.loading")}</p>
        </Card>

        <Card title={t("mirror.sentiment")}>
          <div className="flex w-full h-3 rounded-full overflow-hidden bg-ink-100 dark:bg-ink-800">
            <div className="bg-emerald-500" style={{ width: `${sentiment.pos}%` }} />
            <div className="bg-amber-500" style={{ width: `${sentiment.neu}%` }} />
            <div className="bg-rose-500" style={{ width: `${sentiment.neg}%` }} />
          </div>
          <div className="flex justify-between text-xs mt-2 text-ink-400">
            <span>Positive {sentiment.pos}%</span><span>Neutral {sentiment.neu}%</span><span>Negative {sentiment.neg}%</span>
          </div>
        </Card>

        <Card title={t("mirror.emotionalReplay")}>
          {todayArc.length === 0 ? (
            <p className="caption">No sessions today yet — say hi any time.</p>
          ) : (
            <ol className="space-y-3">
              {todayArc.map((s) => (
                <li key={s.id} className="border-l-2 border-brand-400 pl-3">
                  <div className="text-xs text-ink-400">{new Date(s.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {s.channel}</div>
                  <div className="text-sm font-medium">{s.emotion} · stress {s.stress}</div>
                  <div className="text-sm text-ink-600 dark:text-ink-400">{s.summary}</div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title={t("mirror.copingStyle")}>
          <ul className="space-y-2 text-sm">
            <li>🌬️ Breathing exercises → typically lower your stress by 2 points</li>
            <li>📓 Journaling → most effective in the evening</li>
            <li>🚶 Short walks → linked to better next-day mood</li>
          </ul>
        </Card>

        <Card title={t("mirror.progress")} action={sleepStreak > 0 && <Badge tone="good">{t("mirror.streak")}: {sleepStreak}d sleep</Badge>}>
          <div className="grid grid-cols-7 gap-1.5">
            {last14.map((d, i) => (
              <div key={i} className="aspect-square rounded-md flex items-end justify-end p-1 text-[10px] text-white font-semibold">
                <div className={`w-full h-full rounded-md ${colorOf(d.level)} grid place-items-end p-1`}>{d.day}</div>
              </div>
            ))}
          </div>
          {wins.length > 0 && (
            <div className="mt-4">
              <div className="text-sm font-semibold mb-1.5">{t("mirror.achievements")}</div>
              <div className="flex gap-2 flex-wrap">
                {wins.map((w) => <Badge key={w} tone="brand">🏅 {w}</Badge>)}
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
