import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppShell } from "../components/layout/AppShell";
import { Card } from "../components/shared/Card";
import { Badge } from "../components/shared/Badge";
import { Button } from "../components/shared/Button";
import { Modal } from "../components/shared/Modal";
import { VoiceButton } from "../components/voice/VoiceButton";
import { WaveformVisualizer } from "../components/voice/WaveformVisualizer";
import { CBTReframe } from "../components/interventions/CBTReframe";
import { BreathingExercise } from "../components/interventions/BreathingExercise";
import { EscalationPrompt } from "../components/escalation/EscalationPrompt";
import { useVoiceAgent } from "../hooks/useVoiceAgent";
import { useAppStore } from "../store/useAppStore";
import { LANGUAGES } from "../constants/languages";
import { Language, AIResponse } from "../types/mental";
import { generateAIResponse } from "../services/ai";
import { FHIRService } from "../services/fhir";
import { VoiceBiomarker } from "../types/fhir";

interface VoiceTurn {
  user: string;
  ai: AIResponse;
  bio: VoiceBiomarker;
}

export default function VoiceChat() {
  const { t } = useTranslation();
  const { settings, setLanguage, recompute } = useAppStore();
  const agent = useVoiceAgent(settings.language);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [showInterv, setShowInterv] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [fallbackText, setFallbackText] = useState("");

  const handleFinal = async (text: string, bio: VoiceBiomarker) => {
    const ai = await generateAIResponse(text, { language: settings.language, personality: settings.aiPersonality });
    setTurns((prev) => [...prev, { user: text, ai, bio }]);
    // FHIR persistence
    FHIRService.createVoiceBiomarkerObservation(bio);
    FHIRService.createObservation({ code: "STRESS", value: ai.stress_level });
    if (ai.distortion) {
      FHIRService.createObservation({ code: "COGNITION", valueString: ai.distortion.type, note: `"${ai.distortion.quote}" -> ${ai.distortion.reframe}` });
    }
    FHIRService.createCommunication({
      channel: "voice",
      summary: text.slice(0, 80),
      voiceBiomarker: bio,
      messages: [
        { speaker: "user", contentString: text, timestamp: new Date().toISOString() },
        {
          speaker: "ai",
          contentString: ai.message,
          emotion: ai.emotion_detected,
          stress: ai.stress_level,
          distortion: ai.distortion,
          responseSource: ai.response_source,
          escalationNeeded: ai.escalation_needed,
          silentDistress: ai.silent_distress,
          timestamp: new Date().toISOString(),
        },
      ],
    });
    if (ai.intervention) setShowInterv(true);
    recompute();
    agent.speakResponse(ai.message);
  };

  const onTap = () => {
    if (agent.state === "idle") {
      void agent.start(handleFinal);
    } else if (agent.state === "listening") {
      agent.forceSubmit();
    } else if (agent.state === "reviewing") {
      agent.submitReviewed();
    } else {
      agent.stopAll();
    }
  };

  const submitFallback = () => {
    const text = fallbackText.trim();
    if (!text) return;
    setFallbackText("");
    void handleFinal(text, { pitch_variability: 0, speech_rate: 0, pause_frequency: 0, energy_level: 0 });
  };

  const last = turns[turns.length - 1];
  const stateLabel =
    agent.state === "listening" ? t("voice.listening") :
    agent.state === "reviewing" ? "Review transcript" :
    agent.state === "speaking" ? t("voice.speaking") :
    agent.state === "thinking" ? t("voice.thinking") :
    t("voice.tapToStart");

  return (
    <AppShell title={t("nav.voice")}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="h1">{t("voice.title")}</h1>
          <select
            value={settings.language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="text-sm bg-transparent border border-ink-200 dark:border-ink-800 rounded-md px-2 py-1.5"
          >
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name}</option>)}
          </select>
        </div>

        {!agent.supported && (
          <div className="card border-l-4 border-amber-500 bg-amber-50/70 dark:bg-amber-900/20 p-3 text-sm">
            Your browser doesn't support speech recognition. Try Chrome or Edge.
          </div>
        )}

        {agent.error && (
          <div className="card border-l-4 border-rose-500 bg-rose-50/70 dark:bg-rose-900/20 p-3 text-sm text-rose-800 dark:text-rose-200">
            {agent.error}
          </div>
        )}

        {(!agent.supported || agent.error) && (
          <Card title="Use voice agent without browser speech">
            <div className="flex flex-col gap-2">
              <textarea
                value={fallbackText}
                onChange={(e) => setFallbackText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submitFallback();
                  }
                }}
                placeholder="Type what you wanted to say..."
                rows={2}
                className="rounded-xl border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 px-3 py-2.5 text-sm resize-none"
              />
              <div className="flex justify-end">
                <Button onClick={submitFallback} disabled={!fallbackText.trim() || agent.state === "thinking"}>
                  Send
                </Button>
              </div>
            </div>
          </Card>
        )}

        <Card padded={false} className="p-6 text-center">
          <div className="grid place-items-center mb-5">
            <VoiceButton state={agent.state} onClick={onTap} disabled={!agent.supported} />
          </div>
          <p className="text-sm text-ink-600 dark:text-ink-400">{stateLabel}</p>
          <div className="mt-4">
            <WaveformVisualizer analyser={agent.analyser} state={agent.state} />
          </div>
        </Card>

        {(agent.transcript || agent.interim) && (
          <Card title="Transcript">
            {agent.state === "reviewing" ? (
              <div className="space-y-3">
                <textarea
                  value={agent.transcript}
                  onChange={(e) => agent.updateReviewTranscript(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 px-3 py-2.5 text-sm resize-none"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => agent.stopAll()}>Discard</Button>
                  <Button onClick={() => agent.submitReviewed()} disabled={!agent.transcript.trim()}>
                    Send
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm">
                <span className="text-ink-800 dark:text-ink-100">{agent.transcript}</span>
                <span className="text-ink-400"> {agent.interim}</span>
              </p>
            )}
          </Card>
        )}

        {last && (
          <Card>
            <div className="flex items-start gap-2 mb-2">
              <Badge tone="brand">{last.ai.emotion_detected}</Badge>
              <Badge tone={last.ai.stress_level > 7 ? "bad" : last.ai.stress_level > 5 ? "warn" : "good"}>
                Stress {last.ai.stress_level}
              </Badge>
              {last.ai.silent_distress && <Badge tone="warn">Silent distress</Badge>}
              {last.ai.response_source === "fallback" && <Badge tone="warn">Offline response</Badge>}
            </div>
            <p className="text-base text-ink-900 dark:text-ink-100">{last.ai.message}</p>
            {last.ai.escalation_needed && <EscalationPrompt risk="high" />}
            {last.ai.distortion && <CBTReframe distortion={last.ai.distortion} />}
            {last.ai.silent_distress && (
              <div className="mt-3 text-sm text-amber-700 dark:text-amber-300 border-l-4 border-amber-500 pl-3">
                {t("voice.silentDistress")}
              </div>
            )}
          </Card>
        )}

        {turns.length >= 5 && (
          <Button variant="secondary" onClick={() => setShowSummary(true)}>{t("voice.sessionSummary")}</Button>
        )}
      </div>

      <Modal open={showInterv} onClose={() => setShowInterv(false)} title={last?.ai.intervention?.type ?? "Intervention"}>
        {last?.ai.intervention?.type === "breathing" ? (
          <BreathingExercise onClose={() => setShowInterv(false)} />
        ) : (
          <p className="text-sm text-ink-700 dark:text-ink-200">{last?.ai.intervention?.prompt}</p>
        )}
      </Modal>

      <Modal open={showSummary} onClose={() => setShowSummary(false)} title={t("voice.sessionSummary")}>
        <ul className="space-y-2 text-sm">
          {turns.map((tn, i) => (
            <li key={i} className="border-b border-ink-100 dark:border-ink-800 pb-2">
              <div className="text-ink-400 text-xs">You: {tn.user}</div>
              <div>{tn.ai.emotion_detected} · stress {tn.ai.stress_level}{tn.ai.distortion ? ` · ${tn.ai.distortion.type}` : ""}</div>
            </li>
          ))}
        </ul>
      </Modal>
    </AppShell>
  );
}
