import { v4 as uuidv4 } from "uuid";
import { AnyResource, MG_CODES, Observation, Communication, Patient } from "../types/fhir";

const STORE_KEY = "mindguardian_fhir_store";

function obs(code: keyof typeof MG_CODES, value: number, daysAgo: number, hour: number, patientId: string, components?: { code: string; value: number; unit?: string }[], valueString?: string): Observation {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  const c = MG_CODES[code];
  return {
    resourceType: "Observation",
    id: uuidv4(),
    status: "final",
    code: { coding: [c], text: c.display },
    subject: { reference: `Patient/${patientId}` },
    effectiveDateTime: d.toISOString(),
    valueQuantity: valueString ? undefined : { value },
    valueString,
    component: components?.map((x) => ({
      code: { coding: [{ system: "https://mindguardian.ai/codes", code: x.code }] },
      valueQuantity: { value: x.value, unit: x.unit },
    })),
  };
}

function comm(daysAgo: number, hour: number, patientId: string, channel: "voice" | "chat", emotion: string, stress: number, summary: string, distortion?: { type: string; quote: string; reframe: string }): Communication {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return {
    resourceType: "Communication",
    id: uuidv4(),
    status: "completed",
    subject: { reference: `Patient/${patientId}` },
    sent: d.toISOString(),
    channel,
    summary,
    payload: [
      { speaker: "user", contentString: summary, timestamp: d.toISOString() },
      { speaker: "ai", contentString: "I hear you. Let's take a breath together.", emotion, stress, distortion: distortion ?? null, timestamp: d.toISOString() },
    ],
  };
}

export function seedDemoData() {
  // Wipe everything
  localStorage.removeItem(STORE_KEY);
  const patient: Patient = {
    resourceType: "Patient",
    id: uuidv4(),
    name: [{ given: ["Alex"] }],
    communication: [{ language: { coding: [{ system: "urn:ietf:bcp:47", code: "en" }] }, preferred: true }],
    onboardingDate: new Date(Date.now() - 7 * 86400000).toISOString(),
    aiPersonality: "calm",
  };

  const resources: AnyResource[] = [patient];
  // 7-day decline: mood 7→5, sleep 7→5.5
  const moodCurve = [7.5, 7, 6.5, 6, 5.5, 5.2, 5];
  const sleepCurve = [7.2, 7, 6.5, 6.5, 6, 5.8, 5.5];
  const stressCurve = [3, 4, 4.5, 5, 6, 7, 7.5];
  const energyCurve = [7, 6.5, 6, 5.5, 5, 4.5, 4];

  for (let i = 0; i < 7; i++) {
    const day = 6 - i;
    resources.push(obs("MOOD", moodCurve[i], day, 9, patient.id));
    resources.push(obs("SLEEP", sleepCurve[i], day, 7, patient.id, undefined));
    resources.push(obs("STRESS", stressCurve[i], day, 19, patient.id));
    resources.push(obs("ENERGY", energyCurve[i], day, 14, patient.id));

    if (i % 2 === 0) {
      resources.push(
        obs("VOICE_BIO", 0, day, 11, patient.id, [
          { code: "pitch_variability", value: 5 - i * 0.4 },
          { code: "speech_rate", value: 150 - i * 8, unit: "wpm" },
          { code: "pause_frequency", value: 4 + i * 0.5 },
          { code: "energy_level", value: 60 - i * 5 },
        ]),
      );
    }
  }

  // distortions
  resources.push(obs("COGNITION", 0, 5, 20, patient.id, undefined, "overgeneralization"));
  resources.push(obs("COGNITION", 0, 3, 21, patient.id, undefined, "overgeneralization"));
  resources.push(obs("COGNITION", 0, 2, 18, patient.id, undefined, "catastrophizing"));
  resources.push(obs("COGNITION", 0, 1, 22, patient.id, undefined, "personalization"));

  // drift score on day 5
  resources.push(obs("DRIFT", 28, 5, 12, patient.id));

  // communications
  resources.push(comm(6, 10, patient.id, "voice", "calm", 3, "Felt rested this morning."));
  resources.push(comm(5, 21, patient.id, "chat", "frustrated", 6, "Work won't let up.", { type: "overgeneralization", quote: "Nothing ever gets better.", reframe: "Things feel hard right now — this week specifically — but that doesn't mean it's permanent." }));
  resources.push(comm(3, 19, patient.id, "voice", "anxious", 7, "Couldn't sleep again.", { type: "overgeneralization", quote: "I always mess this up.", reframe: "You missed sleep twice this week — what's one thing that helped before?" }));
  resources.push(comm(2, 22, patient.id, "chat", "down", 7, "Feel like everything is falling apart.", { type: "catastrophizing", quote: "Everything is falling apart.", reframe: "Let's name what's actually fragile vs. what's stable." }));
  resources.push(comm(1, 20, patient.id, "voice", "exhausted", 8, "Too tired to think.", { type: "personalization", quote: "It's all my fault.", reframe: "Can you list 3 things outside your control today?" }));
  resources.push(comm(0, 9, patient.id, "voice", "uncertain", 6, "Trying to start the day."));

  const store = { patientId: patient.id, resources };
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}
