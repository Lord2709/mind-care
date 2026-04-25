export interface MentalStateVector {
  mood: number;
  stress: number;
  energy: number;
  sleep: number;
  date: string;
}

export interface Baseline {
  avg_mood: number;
  avg_stress: number;
  avg_energy: number;
  avg_sleep: number;
  avg_speech_rate: number;
  avg_pitch_variability: number;
  typical_session_time: "morning" | "afternoon" | "evening";
  computed_at: string;
  sample_days: number;
}

export type DriftDirection = "improving" | "stable" | "declining" | "critical";
export type RiskLevel = "low" | "mild" | "moderate" | "high";
export type TrajectoryLabel = "stable" | "mild_concern" | "moderate_risk" | "high_risk";

export interface DriftScore {
  drift_score: number;
  mood_drift: number;
  sleep_drift: number;
  voice_drift: number;
  energy_drift: number;
  overall_drift: number;
  drift_direction: DriftDirection;
  risk_level: RiskLevel;
  computed_at: string;
}

export interface Trajectory {
  history: { date: string; drift: number }[];
  forecast: { date: string; drift: number }[];
  burnout_probability: number;
  days_to_critical: number | null;
  label: TrajectoryLabel;
  slope: number;
}

export interface Trigger {
  label: string;
  confidence: number;
  evidence: string;
  suggestion: string;
}

export interface InterventionDef {
  type: "breathing" | "reframe" | "grounding" | "nudge";
  prompt: string;
}

export interface AIResponse {
  message: string;
  emotion_detected: string;
  stress_level: number;
  distortion: { type: string; quote: string; reframe: string } | null;
  intervention: InterventionDef | null;
  silent_distress: boolean;
  escalation_needed: boolean;
  response_source?: "live" | "fallback";
}

export interface ChatMessage {
  id: string;
  role: "user" | "ai";
  content: string;
  emotion?: string;
  stress?: number;
  distortion?: { type: string; quote: string; reframe: string } | null;
  responseSource?: "live" | "fallback";
  escalationNeeded?: boolean;
  silentDistress?: boolean;
  timestamp: string;
}

export type Language = "en" | "es" | "fr" | "hi" | "ar";

export interface AppSettings {
  language: Language;
  darkMode: boolean;
  aiPersonality: "calm" | "direct" | "gentle";
  dailyCheckInTime: string;
  weeklyReportDay: string;
  emergencyContact?: { name: string; phone: string };
  therapist?: { name: string; phone: string };
}
