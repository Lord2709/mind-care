// FHIR R4 minimal type definitions for MindGuardian

export type ResourceType =
  | "Patient"
  | "Observation"
  | "Condition"
  | "CarePlan"
  | "Communication"
  | "Bundle";

export interface Reference {
  reference: string;
  display?: string;
}

export interface Coding {
  system: string;
  code: string;
  display?: string;
}

export interface CodeableConcept {
  coding: Coding[];
  text?: string;
}

export interface Quantity {
  value: number;
  unit?: string;
  system?: string;
  code?: string;
}

export interface BaseResource {
  resourceType: ResourceType;
  id: string;
  status?: string;
  meta?: { lastUpdated?: string; source?: string };
}

export interface Patient extends BaseResource {
  resourceType: "Patient";
  name?: { given: string[]; family?: string }[];
  gender?: "male" | "female" | "other" | "unknown";
  birthDate?: string;
  communication?: { language: CodeableConcept; preferred: boolean }[];
  // MG extension
  onboardingDate?: string;
  aiPersonality?: "calm" | "direct" | "gentle";
  emergencyContact?: { name: string; phone: string };
  therapist?: { name: string; phone: string };
}

export interface ObservationComponent {
  code: CodeableConcept;
  valueQuantity?: Quantity;
  valueString?: string;
  valueBoolean?: boolean;
}

export interface Observation extends BaseResource {
  resourceType: "Observation";
  status: "final" | "preliminary" | "registered" | "amended";
  code: CodeableConcept;
  subject: Reference;
  effectiveDateTime: string;
  valueQuantity?: Quantity;
  valueString?: string;
  component?: ObservationComponent[];
  note?: { text: string }[];
}

export interface Condition extends BaseResource {
  resourceType: "Condition";
  clinicalStatus?: CodeableConcept;
  verificationStatus?: CodeableConcept;
  severity?: CodeableConcept;
  code: CodeableConcept;
  subject: Reference;
  recordedDate: string;
}

export interface CarePlan extends BaseResource {
  resourceType: "CarePlan";
  status: "active" | "completed" | "draft" | "revoked";
  intent: "plan" | "order" | "proposal";
  subject: Reference;
  created: string;
  title: string;
  description?: string;
  activity?: { detail: { description: string; status: string } }[];
}

export interface CommunicationPayload {
  contentString: string;
  // MG extension
  speaker?: "user" | "ai";
  emotion?: string;
  stress?: number;
  distortion?: { type: string; quote: string; reframe: string } | null;
  responseSource?: "live" | "fallback";
  escalationNeeded?: boolean;
  silentDistress?: boolean;
  timestamp?: string;
}

export interface Communication extends BaseResource {
  resourceType: "Communication";
  status: "completed" | "in-progress" | "preparation";
  subject: Reference;
  sent: string;
  // MG: 'voice' | 'chat'
  medium?: CodeableConcept[];
  payload: CommunicationPayload[];
  // MG extension - session metadata
  channel?: "voice" | "chat";
  summary?: string;
  voiceBiomarker?: VoiceBiomarker;
}

export interface VoiceBiomarker {
  pitch_variability: number;
  speech_rate: number;
  pause_frequency: number;
  energy_level: number;
}

export interface Bundle extends BaseResource {
  resourceType: "Bundle";
  type: "collection" | "transaction" | "searchset";
  total?: number;
  entry: { fullUrl?: string; resource: BaseResource }[];
}

export type AnyResource =
  | Patient
  | Observation
  | Condition
  | CarePlan
  | Communication;

// LOINC + custom MindGuardian codes
export const MG_CODES = {
  MOOD: { system: "http://loinc.org", code: "72133-2", display: "Mood score" },
  STRESS: { system: "http://loinc.org", code: "73831-0", display: "Stress level" },
  SLEEP: { system: "http://loinc.org", code: "93832-4", display: "Sleep duration" },
  ENERGY: { system: "https://mindguardian.ai/codes", code: "MG-ENERGY", display: "Energy level" },
  VOICE_BIO: { system: "https://mindguardian.ai/codes", code: "MG-VOICE-BIO", display: "Voice biomarker" },
  COGNITION: { system: "https://mindguardian.ai/codes", code: "MG-COGNITION", display: "Cognitive distortion" },
  DRIFT: { system: "https://mindguardian.ai/codes", code: "MG-DRIFT", display: "Behavioral drift score" },
} as const;

export type MGCodeKey = keyof typeof MG_CODES;
