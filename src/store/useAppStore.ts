import { create } from "zustand";
import { persist } from "zustand/middleware";
import { AppSettings, Baseline, ChatMessage, DriftScore, Language, Trajectory, Trigger } from "../types/mental";
import { FHIRService } from "../services/fhir";
import { buildBaseline, computeDrift, predictTrajectory } from "../services/analysis";
import { findTopTriggers } from "../services/patterns";

interface AppState {
  hasOnboarded: boolean;
  settings: AppSettings;
  baseline: Baseline | null;
  drift: DriftScore | null;
  trajectory: Trajectory | null;
  triggers: Trigger[];
  chatHistory: ChatMessage[];

  setHasOnboarded: (v: boolean) => void;
  updateSettings: (p: Partial<AppSettings>) => void;
  setLanguage: (lang: Language) => void;
  toggleDarkMode: () => void;
  setChatHistory: (h: ChatMessage[]) => void;
  appendChatMessage: (m: ChatMessage) => void;
  recompute: () => void;
  resetBaseline: () => void;
  hardReset: () => void;
}

const defaultSettings: AppSettings = {
  language: "en",
  darkMode: false,
  aiPersonality: "calm",
  dailyCheckInTime: "09:00",
  weeklyReportDay: "Sunday",
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hasOnboarded: false,
      settings: defaultSettings,
      baseline: null,
      drift: null,
      trajectory: null,
      triggers: [],
      chatHistory: [],

      setHasOnboarded: (v) => set({ hasOnboarded: v }),
      updateSettings: (p) => set({ settings: { ...get().settings, ...p } }),
      setLanguage: (lang) => set({ settings: { ...get().settings, language: lang } }),
      toggleDarkMode: () => {
        const next = !get().settings.darkMode;
        set({ settings: { ...get().settings, darkMode: next } });
        if (next) document.documentElement.classList.add("dark");
        else document.documentElement.classList.remove("dark");
      },
      setChatHistory: (h) => set({ chatHistory: h }),
      appendChatMessage: (m) => set({ chatHistory: [...get().chatHistory, m] }),
      recompute: () => {
        const baseline = buildBaseline();
        const drift = computeDrift(baseline);
        const trajectory = predictTrajectory(baseline);
        const triggers = findTopTriggers();
        set({ baseline, drift, trajectory, triggers });
      },
      resetBaseline: () => {
        const baseline = buildBaseline();
        set({ baseline });
      },
      hardReset: () => {
        FHIRService.reset();
        set({
          hasOnboarded: false,
          baseline: null,
          drift: null,
          trajectory: null,
          triggers: [],
          chatHistory: [],
          settings: defaultSettings,
        });
      },
    }),
    {
      name: "mindguardian_app_state",
      partialize: (s) => ({
        hasOnboarded: s.hasOnboarded,
        settings: s.settings,
        chatHistory: s.chatHistory,
      }),
    },
  ),
);
