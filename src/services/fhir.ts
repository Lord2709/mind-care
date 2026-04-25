import { v4 as uuidv4 } from "uuid";
import {
  AnyResource,
  BaseResource,
  Bundle,
  CarePlan,
  Communication,
  CommunicationPayload,
  Condition,
  MG_CODES,
  MGCodeKey,
  Observation,
  ObservationComponent,
  Patient,
  VoiceBiomarker,
} from "../types/fhir";

const STORE_KEY = "mindguardian_fhir_store";

interface FHIRStore {
  patientId: string | null;
  resources: AnyResource[];
}

function readStore(): FHIRStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { patientId: null, resources: [] };
    return JSON.parse(raw) as FHIRStore;
  } catch {
    return { patientId: null, resources: [] };
  }
}

function writeStore(store: FHIRStore) {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

export class FHIRService {
  static getStore(): FHIRStore {
    return readStore();
  }

  static reset() {
    localStorage.removeItem(STORE_KEY);
  }

  static replaceAll(store: FHIRStore) {
    writeStore(store);
  }

  static getPatient(): Patient | null {
    const store = readStore();
    if (!store.patientId) return null;
    return (store.resources.find(
      (r) => r.resourceType === "Patient" && r.id === store.patientId,
    ) as Patient) || null;
  }

  static createPatient(input: { name: string; language: string; aiPersonality?: "calm" | "direct" | "gentle" }): Patient {
    const id = uuidv4();
    const patient: Patient = {
      resourceType: "Patient",
      id,
      name: [{ given: [input.name] }],
      communication: [
        {
          language: { coding: [{ system: "urn:ietf:bcp:47", code: input.language }] },
          preferred: true,
        },
      ],
      onboardingDate: new Date().toISOString(),
      aiPersonality: input.aiPersonality ?? "calm",
      meta: { lastUpdated: new Date().toISOString() },
    };
    const store = readStore();
    store.patientId = id;
    store.resources.push(patient);
    writeStore(store);
    return patient;
  }

  static updatePatient(updates: Partial<Patient>): Patient | null {
    const store = readStore();
    if (!store.patientId) return null;
    const idx = store.resources.findIndex((r) => r.id === store.patientId);
    if (idx === -1) return null;
    store.resources[idx] = { ...store.resources[idx], ...updates, meta: { lastUpdated: new Date().toISOString() } } as Patient;
    writeStore(store);
    return store.resources[idx] as Patient;
  }

  static subjectRef(): { reference: string } {
    const store = readStore();
    return { reference: `Patient/${store.patientId ?? "unknown"}` };
  }

  static createObservation(params: {
    code: MGCodeKey;
    value?: number;
    valueString?: string;
    unit?: string;
    components?: { code: string; value: number; unit?: string }[];
    effectiveDateTime?: string;
    note?: string;
  }): Observation {
    const coding = MG_CODES[params.code];
    const obs: Observation = {
      resourceType: "Observation",
      id: uuidv4(),
      status: "final",
      code: { coding: [coding], text: coding.display },
      subject: this.subjectRef(),
      effectiveDateTime: params.effectiveDateTime ?? new Date().toISOString(),
    };
    if (params.value !== undefined) {
      obs.valueQuantity = { value: params.value, unit: params.unit };
    }
    if (params.valueString) obs.valueString = params.valueString;
    if (params.components) {
      obs.component = params.components.map<ObservationComponent>((c) => ({
        code: { coding: [{ system: "https://mindguardian.ai/codes", code: c.code }] },
        valueQuantity: { value: c.value, unit: c.unit },
      }));
    }
    if (params.note) obs.note = [{ text: params.note }];
    const store = readStore();
    store.resources.push(obs);
    writeStore(store);
    return obs;
  }

  static createVoiceBiomarkerObservation(bio: VoiceBiomarker, effectiveDateTime?: string): Observation {
    return this.createObservation({
      code: "VOICE_BIO",
      effectiveDateTime,
      components: [
        { code: "pitch_variability", value: bio.pitch_variability },
        { code: "speech_rate", value: bio.speech_rate, unit: "wpm" },
        { code: "pause_frequency", value: bio.pause_frequency },
        { code: "energy_level", value: bio.energy_level },
      ],
    });
  }

  static createCommunication(params: {
    messages: CommunicationPayload[];
    channel: "voice" | "chat";
    summary?: string;
    voiceBiomarker?: VoiceBiomarker;
  }): Communication {
    const comm: Communication = {
      resourceType: "Communication",
      id: uuidv4(),
      status: "completed",
      subject: this.subjectRef(),
      sent: new Date().toISOString(),
      channel: params.channel,
      summary: params.summary,
      voiceBiomarker: params.voiceBiomarker,
      payload: params.messages,
      medium: [
        {
          coding: [
            {
              system: "https://mindguardian.ai/codes",
              code: params.channel,
              display: params.channel === "voice" ? "Voice session" : "Text chat",
            },
          ],
        },
      ],
    };
    const store = readStore();
    store.resources.push(comm);
    writeStore(store);
    return comm;
  }

  static createCondition(params: { code: string; severity: "mild" | "moderate" | "severe"; display: string }): Condition {
    const cond: Condition = {
      resourceType: "Condition",
      id: uuidv4(),
      clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
      severity: { coding: [{ system: "https://mindguardian.ai/codes", code: params.severity, display: params.severity }] },
      code: { coding: [{ system: "https://mindguardian.ai/codes", code: params.code, display: params.display }] },
      subject: this.subjectRef(),
      recordedDate: new Date().toISOString(),
    };
    const store = readStore();
    store.resources.push(cond);
    writeStore(store);
    return cond;
  }

  static createCarePlan(params: { title: string; description?: string; activities?: string[] }): CarePlan {
    const plan: CarePlan = {
      resourceType: "CarePlan",
      id: uuidv4(),
      status: "active",
      intent: "plan",
      subject: this.subjectRef(),
      created: new Date().toISOString(),
      title: params.title,
      description: params.description,
      activity: params.activities?.map((a) => ({ detail: { description: a, status: "scheduled" } })),
    };
    const store = readStore();
    store.resources.push(plan);
    writeStore(store);
    return plan;
  }

  static getResourcesByType<T extends BaseResource>(type: T["resourceType"]): T[] {
    const store = readStore();
    return store.resources.filter((r) => r.resourceType === type) as T[];
  }

  static getObservationsByCode(code: MGCodeKey, dateRange?: { from: Date; to: Date }): Observation[] {
    const obs = this.getResourcesByType<Observation>("Observation");
    return obs
      .filter((o) => o.code.coding[0]?.code === MG_CODES[code].code)
      .filter((o) => {
        if (!dateRange) return true;
        const t = new Date(o.effectiveDateTime).getTime();
        return t >= dateRange.from.getTime() && t <= dateRange.to.getTime();
      })
      .sort((a, b) => new Date(a.effectiveDateTime).getTime() - new Date(b.effectiveDateTime).getTime());
  }

  static getCommunications(channel?: "voice" | "chat", limit?: number): Communication[] {
    const all = this.getResourcesByType<Communication>("Communication");
    const filtered = channel ? all.filter((c) => c.channel === channel) : all;
    const sorted = filtered.sort((a, b) => new Date(b.sent).getTime() - new Date(a.sent).getTime());
    return limit ? sorted.slice(0, limit) : sorted;
  }

  static getConditions(): Condition[] {
    return this.getResourcesByType<Condition>("Condition");
  }

  static getWeeklySummary(): Bundle {
    const now = new Date();
    const from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const all: AnyResource[] = readStore().resources;
    const within = all.filter((r) => {
      const t = (r as Observation).effectiveDateTime || (r as Communication).sent || (r as Condition).recordedDate;
      if (!t) return true;
      return new Date(t).getTime() >= from.getTime();
    });
    const bundle: Bundle = {
      resourceType: "Bundle",
      id: uuidv4(),
      type: "collection",
      total: within.length,
      entry: within.map((r) => ({ fullUrl: `urn:uuid:${r.id}`, resource: r })),
    };
    return bundle;
  }

  static exportFHIRBundle(): Bundle {
    const all = readStore().resources;
    return {
      resourceType: "Bundle",
      id: uuidv4(),
      type: "collection",
      total: all.length,
      entry: all.map((r) => ({ fullUrl: `urn:uuid:${r.id}`, resource: r })),
    };
  }

  /** Compact summary used as AI context - last 7 days, never raw audio. */
  static getContextSummary() {
    const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const range = { from, to: new Date() };
    const moods = this.getObservationsByCode("MOOD", range).map((o) => ({
      d: o.effectiveDateTime.slice(0, 10),
      v: o.valueQuantity?.value,
    }));
    const stress = this.getObservationsByCode("STRESS", range).map((o) => ({
      d: o.effectiveDateTime.slice(0, 10),
      v: o.valueQuantity?.value,
    }));
    const sleep = this.getObservationsByCode("SLEEP", range).map((o) => ({
      d: o.effectiveDateTime.slice(0, 10),
      v: o.valueQuantity?.value,
    }));
    const energy = this.getObservationsByCode("ENERGY", range).map((o) => ({
      d: o.effectiveDateTime.slice(0, 10),
      v: o.valueQuantity?.value,
    }));
    const distortions = this.getObservationsByCode("COGNITION", range).map((o) => ({
      d: o.effectiveDateTime.slice(0, 10),
      type: o.valueString,
    }));
    return {
      patient: this.getPatient()?.name?.[0]?.given?.[0] ?? "User",
      last7d: { moods, stress, sleep, energy, distortions },
    };
  }
}
