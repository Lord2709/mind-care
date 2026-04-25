export const BREATHING_PATTERNS = {
  box: { inhale: 4, hold1: 4, exhale: 4, hold2: 4, label: "Box Breathing (4-4-4-4)" },
  calm: { inhale: 4, hold1: 7, exhale: 8, hold2: 0, label: "4-7-8 Calming" },
} as const;

export const GROUNDING_STEPS = [
  "Name 5 things you can see.",
  "Name 4 things you can touch.",
  "Name 3 things you can hear.",
  "Name 2 things you can smell.",
  "Name 1 thing you can taste.",
];

export const CRISIS_LINES: Record<string, { country: string; text: string; phone: string }[]> = {
  en: [
    { country: "US", text: "Text HOME to 741741", phone: "988 (Suicide & Crisis Lifeline)" },
    { country: "UK", text: "Text SHOUT to 85258", phone: "116 123 (Samaritans)" },
    { country: "International", text: "findahelpline.com", phone: "Visit findahelpline.com" },
  ],
  es: [
    { country: "España", text: "Línea 024", phone: "024" },
    { country: "México", text: "SAPTEL", phone: "55 5259-8121" },
  ],
  fr: [{ country: "France", text: "3114 (numéro national)", phone: "3114" }],
  hi: [{ country: "India", text: "iCall", phone: "9152987821" }],
  ar: [{ country: "KSA", text: "النجدة النفسية", phone: "920033360" }],
};
