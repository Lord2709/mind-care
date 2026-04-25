import { Language } from "../types/mental";
import { VoiceBiomarker } from "../types/fhir";

export const LANG_BCP47: Record<Language, string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  hi: "hi-IN",
  ar: "ar-SA",
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence: number };
  }>;
};

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function getSpeechRecognition(): SpeechRecognitionLike | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Cls = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Cls) return null;
  return new Cls();
}

export function speak(text: string, language: Language = "en", onEnd?: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANG_BCP47[language];
  const voices = window.speechSynthesis.getVoices();
  const langPrefix = LANG_BCP47[language].split("-")[0];
  const matchingVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  const preferredVoice = matchingVoices.find((v) =>
    /samantha|ava|allison|susan|victoria|karen|moira|serena|zira|jenny|aria|natural|neural|google/i.test(v.name),
  ) ?? matchingVoices[0];

  if (preferredVoice) {
    u.voice = preferredVoice;
  }
  u.rate = 0.78;
  u.pitch = 0.92;
  u.volume = 0.82;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();

  // Some browsers populate voices shortly after first use. Retry once so the
  // first spoken response can still get a calmer voice instead of the default.
  if (!voices.length) {
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.onvoiceschanged = null;
      speak(text, language, onEnd);
    };
    window.setTimeout(() => {
      if (!window.speechSynthesis.speaking) window.speechSynthesis.speak(u);
    }, 150);
    return;
  }

  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Wraps mic + AnalyserNode for live waveform + biomarker capture.
 * Audio data is NEVER persisted — only derived numeric features.
 */
export class AudioBiomarkerStream {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private rmsSamples: number[] = [];
  private pitchSamples: number[] = [];
  private pauseCount = 0;
  private lastNonSilentT = performance.now();
  private startedAt = 0;

  async start(): Promise<MediaStream> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const Ctx =
      (window as unknown as { AudioContext: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx!();
    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.source.connect(this.analyser);
    this.startedAt = performance.now();
    this.tick();
    return this.stream;
  }

  private tick = () => {
    if (!this.analyser) return;
    const buf = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    this.rmsSamples.push(rms);

    // pause detection
    const now = performance.now();
    if (rms < 0.02) {
      if (now - this.lastNonSilentT > 500) {
        this.pauseCount++;
        this.lastNonSilentT = now; // count once per pause window
      }
    } else {
      this.lastNonSilentT = now;
    }

    // dominant frequency (rough pitch proxy)
    const freq = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(freq);
    let maxIdx = 0;
    let maxVal = 0;
    for (let i = 0; i < freq.length; i++) {
      if (freq[i] > maxVal) {
        maxVal = freq[i];
        maxIdx = i;
      }
    }
    if (maxVal > 30 && this.ctx) {
      const hz = (maxIdx * this.ctx.sampleRate) / this.analyser.fftSize;
      if (hz > 60 && hz < 600) this.pitchSamples.push(hz);
    }

    if (this.ctx) requestAnimationFrame(this.tick);
  };

  /** Returns AnalyserNode for waveform visualization (if any). */
  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  stop(transcriptWordCount = 0): VoiceBiomarker {
    const durSec = Math.max(1, (performance.now() - this.startedAt) / 1000);
    const energy = this.rmsSamples.length
      ? this.rmsSamples.reduce((a, b) => a + b, 0) / this.rmsSamples.length
      : 0;
    const meanPitch = this.pitchSamples.length
      ? this.pitchSamples.reduce((a, b) => a + b, 0) / this.pitchSamples.length
      : 0;
    const pitchVar = this.pitchSamples.length
      ? Math.sqrt(
          this.pitchSamples.reduce((a, p) => a + Math.pow(p - meanPitch, 2), 0) / this.pitchSamples.length,
        )
      : 0;
    const wpm = (transcriptWordCount / durSec) * 60;
    const pauseFreq = this.pauseCount / (durSec / 60); // pauses per minute

    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
    this.ctx = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;

    return {
      pitch_variability: Number((pitchVar / 50).toFixed(2)), // scaled to ~0-10 ish
      speech_rate: Number(wpm.toFixed(1)),
      pause_frequency: Number(pauseFreq.toFixed(1)),
      energy_level: Number((energy * 100).toFixed(1)),
    };
  }
}
