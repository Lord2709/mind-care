import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppShell } from "../components/layout/AppShell";
import { Card } from "../components/shared/Card";
import { Badge } from "../components/shared/Badge";
import { useAppStore } from "../store/useAppStore";
import { getDistortionCounts, getDistortionHistory, buildEmotionalArc } from "../services/patterns";
import { generateInsightLine } from "../services/ai";
import { DISTORTION_COLORS, DISTORTION_LABELS } from "../constants/distortions";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function Insights() {
  const { t } = useTranslation();
  const { triggers, trajectory, recompute } = useAppStore();
  const [whatChanged, setWhatChanged] = useState("");
  const [weeklyDistortionInsight, setWeeklyDistortionInsight] = useState("");

  useEffect(() => { recompute(); }, [recompute]);

  const counts = useMemo(() => getDistortionCounts(), []);
  const history = useMemo(() => getDistortionHistory(), []);
  const arc = useMemo(() => buildEmotionalArc(), []);

  useEffect(() => {
    void generateInsightLine("explain in one sentence what changed most in the user's mood this week and why")
      .then(setWhatChanged);
    if (counts.length) {
      void generateInsightLine("write one sentence about the user's distortion pattern this week and a gentle suggestion")
        .then(setWeeklyDistortionInsight);
    }
  }, [counts.length]);

  const emotionDot = (s: number) => s > 7 ? "bg-rose-500" : s > 5 ? "bg-amber-500" : "bg-emerald-500";

  const scenarios = useMemo(() => {
    const base = trajectory?.burnout_probability ?? 30;
    return [
      { key: "best", emoji: "🌱", label: t("insights.scenarios.best"), pct: Math.max(0, base - 25), desc: "Steady sleep, fewer distortions, recovery in 5 days." },
      { key: "current", emoji: "⚖️", label: t("insights.scenarios.current"), pct: base, desc: trajectory?.label ?? "stable" },
      { key: "worst", emoji: "⚠️", label: t("insights.scenarios.worst"), pct: Math.min(100, base + 25), desc: "Sleep keeps slipping, irritability spikes." },
    ];
  }, [trajectory, t]);

  return (
    <AppShell title={t("nav.insights")}>
      <div className="space-y-5">
        <h1 className="h1">{t("insights.title")}</h1>

        <Card title={t("insights.triggers")}>
          {triggers.length === 0 ? (
            <p className="caption">Triggers will appear once we have a few days of data.</p>
          ) : (
            <ul className="space-y-3">
              {triggers.map((tr) => (
                <li key={tr.label} className="border border-ink-200 dark:border-ink-800 rounded-xl p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-sm">{tr.label}</div>
                    <Badge tone="warn">{tr.confidence}%</Badge>
                  </div>
                  <p className="caption mt-1">{tr.evidence}</p>
                  <p className="text-sm mt-2 text-brand-700 dark:text-brand-300">→ {tr.suggestion}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("insights.distortions")}>
          {counts.length === 0 ? (
            <p className="caption">No distortions detected this week.</p>
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer>
                  <BarChart data={counts.map((c) => ({ ...c, label: DISTORTION_LABELS[c.type] ?? c.type }))}>
                    <XAxis dataKey="label" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count">
                      {counts.map((c, i) => <Cell key={i} fill={DISTORTION_COLORS[c.type] ?? "#7C3AED"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {weeklyDistortionInsight && <p className="text-sm mt-3 text-ink-600 dark:text-ink-400">{weeklyDistortionInsight}</p>}
              <details className="mt-3">
                <summary className="text-sm text-brand-600 cursor-pointer">View quotes</summary>
                <ul className="space-y-2 mt-2">
                  {history.map((h, i) => (
                    <li key={i} className="text-sm border-l-2 border-amber-400 pl-2">
                      <span className="text-xs text-ink-400">{h.date.slice(0, 10)} · {DISTORTION_LABELS[h.type] ?? h.type}</span>
                      {h.quote && <div className="italic">{h.quote}</div>}
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </Card>

        <Card title={t("insights.emotionalArc")}>
          {arc.length === 0 ? (
            <p className="caption">Have a chat or voice session to start your emotional arc.</p>
          ) : (
            <ol className="space-y-2">
              {arc.map((s) => (
                <li key={s.id} className="flex items-start gap-2.5 text-sm">
                  <span className={`mt-1.5 w-2.5 h-2.5 rounded-full ${emotionDot(s.stress)}`} />
                  <div className="flex-1">
                    <div className="text-xs text-ink-400">
                      {new Date(s.time).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })} · {s.channel}
                    </div>
                    <div className="font-medium">{s.emotion} · stress {s.stress}</div>
                    <div className="text-ink-600 dark:text-ink-400">{s.summary}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title={t("insights.whatChanged")}>
          <p className="text-sm">{whatChanged || t("common.loading")}</p>
        </Card>

        <Card title={t("insights.futureSelf")} action={trajectory?.label === "high_risk" && <Badge tone="bad">action recommended</Badge>}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {scenarios.map((s) => (
              <div key={s.key} className={`rounded-xl p-3 border ${s.key === "current" ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30" : "border-ink-200 dark:border-ink-800"}`}>
                <div className="text-2xl">{s.emoji}</div>
                <div className="text-sm font-semibold mt-1">{s.label}</div>
                <div className="text-xs text-ink-400 mt-0.5">burnout {s.pct}%</div>
                <p className="text-sm mt-2">{s.desc}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
