import { useCallback, useEffect, useRef, useState } from "react";
import { AudioBiomarkerStream, getSpeechRecognition, LANG_BCP47, speak, stopSpeaking, SpeechRecognitionLike } from "../services/voice";
import { Language } from "../types/mental";
import { VoiceBiomarker } from "../types/fhir";

export type VoiceAgentState = "idle" | "listening" | "reviewing" | "thinking" | "speaking";

const SILENCE_SUBMIT_MS = 6000;
const RESTART_DELAY_MS = 250;

export function useVoiceAgent(language: Language) {
  const [state, setState] = useState<VoiceAgentState>("idle");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [supported, setSupported] = useState(() => getSpeechRecognition() !== null);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const bioRef = useRef<AudioBiomarkerStream | null>(null);
  const pendingBioRef = useRef<VoiceBiomarker | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const onFinalRef = useRef<((text: string, bio: VoiceBiomarker) => void) | null>(null);
  const stateRef = useRef<VoiceAgentState>("idle");
  const latestTextRef = useRef("");
  const submittingRef = useRef(false);
  const intentionallyStoppedRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const cleanup = useCallback(async (intentional = true) => {
    intentionallyStoppedRef.current = intentional;
    try {
      recRef.current?.stop();
    } catch {/* ignore */}
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const prepareReview = useCallback(async (text: string) => {
    const cleanText = text.trim();
    if (!cleanText || submittingRef.current) return;

    submittingRef.current = true;
    await cleanup();
    const wc = cleanText.split(/\s+/).filter(Boolean).length;
    const bio = bioRef.current?.stop(wc) ?? { pitch_variability: 0, speech_rate: 0, pause_frequency: 0, energy_level: 0 };
    bioRef.current = null;
    pendingBioRef.current = bio;
    setAnalyser(null);
    setInterim("");
    setTranscript(cleanText);
    latestTextRef.current = cleanText;
    setState("reviewing");
    submittingRef.current = false;
  }, [cleanup]);

  const submitReviewed = useCallback((text?: string) => {
    const cleanText = (text ?? latestTextRef.current).trim();
    if (!cleanText) return;

    const bio = pendingBioRef.current ?? { pitch_variability: 0, speech_rate: 0, pause_frequency: 0, energy_level: 0 };
    pendingBioRef.current = null;
    latestTextRef.current = cleanText;
    setTranscript(cleanText);
    setState("thinking");
    onFinalRef.current?.(cleanText, bio);
  }, []);

  const updateReviewTranscript = useCallback((text: string) => {
    setTranscript(text);
    latestTextRef.current = text;
  }, []);

  const stopAll = useCallback(async () => {
    await cleanup();
    bioRef.current?.stop(0);
    bioRef.current = null;
    pendingBioRef.current = null;
    setAnalyser(null);
    setInterim("");
    setState("idle");
    stopSpeaking();
  }, [cleanup]);

  const startBiomarkers = useCallback(() => {
    const stream = new AudioBiomarkerStream();
    bioRef.current = stream;
    void stream
      .start()
      .then(() => {
        if (bioRef.current === stream) {
          setAnalyser(stream.getAnalyser());
        } else {
          stream.stop(0);
        }
      })
      .catch((e) => {
        console.warn("Mic biomarker permission error", e);
        if (bioRef.current === stream) {
          bioRef.current = null;
          setAnalyser(null);
        }
      });
  }, []);

  const start = useCallback(async (onFinal: (text: string, bio: VoiceBiomarker) => void) => {
    await cleanup();
    stopSpeaking();
    submittingRef.current = false;
    intentionallyStoppedRef.current = false;
    onFinalRef.current = onFinal;
    setTranscript("");
    setInterim("");
    setError(null);
    setAnalyser(null);
    latestTextRef.current = "";
    const rec = getSpeechRecognition();
    if (!rec) {
      setSupported(false);
      setError("Speech recognition is not available in this browser. Try Chrome or Edge.");
      return;
    }
    rec.lang = LANG_BCP47[language];
    rec.continuous = true;
    rec.interimResults = true;

    let finalText = "";
    rec.onresult = (e) => {
      let interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0].transcript;
        if (res.isFinal) finalText += text + " ";
        else interimText += text;
      }
      setInterim(interimText);
      const cleanFinal = finalText.trim();
      latestTextRef.current = cleanFinal || interimText.trim();
      if (cleanFinal) setTranscript(cleanFinal);
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = window.setTimeout(() => {
        // Give people room to pause mid-thought before submitting.
        if (latestTextRef.current.trim()) {
          void prepareReview(latestTextRef.current.trim());
          finalText = "";
        }
      }, SILENCE_SUBMIT_MS);
    };
    rec.onerror = (e) => {
      const message =
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone permission was blocked. Allow microphone access, then tap again."
          : e.error === "audio-capture"
          ? "No microphone was found. Check your input device, then tap again."
          : e.error === "network"
          ? "Speech recognition could not reach the browser speech service. Try again in a moment."
          : null;
      if (message) setError(message);
      void stopAll();
    };
    rec.onend = () => {
      if (!intentionallyStoppedRef.current && stateRef.current === "listening") {
        restartTimerRef.current = window.setTimeout(() => {
          try { rec.start(); } catch {/* ignore */}
        }, RESTART_DELAY_MS);
      }
    };
    recRef.current = rec;
    setState("listening");
    try {
      rec.start();
      startBiomarkers();
    } catch (e) {
      console.warn("Speech recognition start error", e);
      setError("Speech recognition could not start. Try tapping again, or use Chrome/Edge on localhost or HTTPS.");
      void stopAll();
    }
  }, [cleanup, language, prepareReview, startBiomarkers, stopAll]);

  const forceSubmit = useCallback(() => {
    if (latestTextRef.current) void prepareReview(latestTextRef.current);
    else if (transcript) void prepareReview(transcript);
    else if (interim) void prepareReview(interim);
    else stopAll();
  }, [transcript, interim, prepareReview, stopAll]);

  const speakResponse = useCallback((text: string) => {
    setState("speaking");
    speak(text, language, () => setState("idle"));
  }, [language]);

  return {
    state,
    transcript,
    interim,
    analyser,
    supported,
    error,
    start,
    forceSubmit,
    submitReviewed,
    updateReviewTranscript,
    stopAll,
    speakResponse,
    setState,
  };
}
