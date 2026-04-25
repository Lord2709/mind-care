import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { v4 as uuidv4 } from "uuid";
import { AppShell } from "../components/layout/AppShell";
import { Button } from "../components/shared/Button";
import { Spinner } from "../components/shared/Spinner";
import { Badge } from "../components/shared/Badge";
import { CBTReframe } from "../components/interventions/CBTReframe";
import { EscalationPrompt } from "../components/escalation/EscalationPrompt";
import { useAppStore } from "../store/useAppStore";
import { ChatMessage } from "../types/mental";
import { sendChatMessage, startAIChat, ChatTurn } from "../services/ai";
import { FHIRService } from "../services/fhir";
import { getSpeechRecognition, LANG_BCP47, SpeechRecognitionLike } from "../services/voice";

export default function TextChat() {
  const { t } = useTranslation();
  const { settings, chatHistory, appendChatMessage, recompute } = useAppStore();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const [recOn, setRecOn] = useState(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [chatHistory.length, busy]);

  const chatSession = useMemo(() => {
    const history: ChatTurn[] = chatHistory.slice(-20).map((m) => ({
      role: m.role === "user" ? "user" : "model",
      text: m.content,
    }));
    return startAIChat(history, { language: settings.language, personality: settings.aiPersonality });
  }, [chatHistory.length, settings.language, settings.aiPersonality]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    const userMsg: ChatMessage = { id: uuidv4(), role: "user", content: text.trim(), timestamp: new Date().toISOString() };
    appendChatMessage(userMsg);
    setInput("");
    setBusy(true);
    try {
      const ai = await sendChatMessage(chatSession, text.trim(), { language: settings.language, personality: settings.aiPersonality });
      const aiMsg: ChatMessage = {
        id: uuidv4(),
        role: "ai",
        content: ai.message,
        emotion: ai.emotion_detected,
        stress: ai.stress_level,
        distortion: ai.distortion,
        responseSource: ai.response_source,
        escalationNeeded: ai.escalation_needed,
        silentDistress: ai.silent_distress,
        timestamp: new Date().toISOString(),
      };
      appendChatMessage(aiMsg);
      FHIRService.createObservation({ code: "STRESS", value: ai.stress_level });
      if (ai.distortion) {
        FHIRService.createObservation({ code: "COGNITION", valueString: ai.distortion.type, note: `"${ai.distortion.quote}" -> ${ai.distortion.reframe}` });
      }
      FHIRService.createCommunication({
        channel: "chat",
        summary: text.trim().slice(0, 80),
        messages: [
          { speaker: "user", contentString: text.trim(), timestamp: userMsg.timestamp },
          {
            speaker: "ai",
            contentString: ai.message,
            emotion: ai.emotion_detected,
            stress: ai.stress_level,
            distortion: ai.distortion,
            responseSource: ai.response_source,
            escalationNeeded: ai.escalation_needed,
            silentDistress: ai.silent_distress,
            timestamp: aiMsg.timestamp,
          },
        ],
      });
      recompute();
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = () => {
    if (recOn) {
      recRef.current?.stop();
      setRecOn(false);
      return;
    }
    const rec = getSpeechRecognition();
    if (!rec) return;
    rec.lang = LANG_BCP47[settings.language];
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      setInput(text);
    };
    rec.onend = () => setRecOn(false);
    rec.onerror = () => setRecOn(false);
    recRef.current = rec;
    rec.start();
    setRecOn(true);
  };

  const stressDot = (s?: number) => {
    if (s == null) return null;
    const c = s > 7 ? "bg-rose-500" : s > 5 ? "bg-amber-500" : "bg-emerald-500";
    return <span className={`inline-block w-2 h-2 rounded-full ${c}`} />;
  };

  return (
    <AppShell title={t("nav.chat")}>
      <div className="flex flex-col h-[calc(100vh-12rem)] md:h-[calc(100vh-9rem)]">
        <div className="flex items-center justify-between mb-3">
          <h1 className="h1">{t("chat.title")}</h1>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => send(t("chat.explainMood"))}>{t("chat.explainMood")}</Button>
            <Button variant="ghost" onClick={() => send(t("chat.whatNow"))}>{t("chat.whatNow")}</Button>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 px-1">
          {chatHistory.length === 0 && (
            <div className="text-center text-ink-400 text-sm py-12">
              <div className="text-3xl mb-2">👋</div>
              Start a conversation. I'll listen.
            </div>
          )}
          {chatHistory.map((m) => (
            <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] ${m.role === "user" ? "bg-brand-600 text-white" : "bg-white dark:bg-ink-800 border border-ink-200 dark:border-ink-800"} rounded-2xl px-4 py-2.5 shadow-sm`}>
                {m.role === "ai" && (m.emotion || m.stress != null) && (
                  <div className="flex items-center gap-2 mb-1 text-[11px] text-ink-400">
                    {stressDot(m.stress)}
                    {m.emotion && <span className="font-medium">{m.emotion}</span>}
                    {m.stress != null && <span>· stress {m.stress}</span>}
                    {m.responseSource === "fallback" && <Badge tone="warn">offline response</Badge>}
                  </div>
                )}
                <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                {m.role === "ai" && m.escalationNeeded && <EscalationPrompt risk="high" />}
                {m.role === "ai" && m.distortion && <CBTReframe distortion={m.distortion} />}
              </div>
            </div>
          ))}
          {busy && <div className="text-sm text-ink-400 flex items-center gap-2"><Spinner /> Thinking…</div>}
        </div>

        <div className="mt-3 flex items-end gap-2">
          <button onClick={toggleVoice} className={`btn ${recOn ? "bg-rose-500 text-white" : "btn-secondary"} px-3 py-2.5`} aria-label="Voice input">
            {recOn ? "■" : "🎙️"}
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
            placeholder={t("chat.placeholder")}
            rows={1}
            className="flex-1 rounded-xl border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 px-3 py-2.5 text-sm resize-none"
          />
          <Button onClick={() => send(input)} disabled={!input.trim() || busy}>{t("chat.send")}</Button>
        </div>
      </div>
    </AppShell>
  );
}
