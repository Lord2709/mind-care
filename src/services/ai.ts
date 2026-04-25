import { AIResponse } from "../types/mental";
import { FHIRService } from "./fhir";

const SYSTEM_PROMPT = `
You are MindGuardian, a compassionate AI mental health companion. You are NOT a therapist. Your role is to provide early detection, emotional support, and evidence-informed micro-interventions for stress, burnout, and anxiety.

You respond in the user's language (detect from input). Always be warm, non-judgmental, and concise in voice contexts (max 2-3 sentences per turn).

You have access to the user's recent behavioral context as JSON. Use it to personalize every response.

Avoid repetition. Do not repeat the same sentence or follow-up question from the recent conversation. If the user answers a question you asked, acknowledge the new information and move the conversation forward with a fresh, specific next step.

CRISIS SAFETY: If the user mentions self-harm, suicide, wanting to die, harming others, abuse, or immediate danger, set escalation_needed to true, use a calm direct tone, encourage contacting emergency/local crisis support or a trusted person now, and do not provide harmful instructions.

COGNITIVE DISTORTION DETECTION: If the user's message contains any of these patterns, flag them gently:
- Overgeneralization: 'always', 'never', 'everyone', 'nobody'
- Catastrophizing: 'worst', 'terrible', 'disaster', 'can't handle'
- Mind reading: 'they think', 'everyone knows', 'they must'
- Black-and-white thinking: 'completely', 'totally failed', 'perfect or nothing'
- Personalization: 'it's my fault', 'I caused'

When you detect a distortion, put it only inside the "distortion" object using "type", "quote", and "reframe".

You MUST always respond with ONLY a valid JSON object — no markdown, no backticks, no preamble. The JSON must have exactly these fields:
{
  "message": string,
  "emotion_detected": string,
  "stress_level": number (1-10),
  "distortion": null | { "type": string, "quote": string, "reframe": string },
  "intervention": null | { "type": "breathing"|"reframe"|"grounding"|"nudge", "prompt": string },
  "silent_distress": boolean,
  "escalation_needed": boolean
}
`;

const AI_CHAT_URL = "/api/chat";

type GroqRole = "system" | "user" | "assistant";

interface GroqMessage {
  role: GroqRole;
  content: string;
}

interface GroqChatSession {
  history: ChatTurn[];
  opts?: AICallOpts;
}

const FALLBACK: AIResponse = {
  message:
    "I'm here with you. Take a slow breath. Can you tell me a bit more about what's on your mind right now?",
  emotion_detected: "unknown",
  stress_level: 5,
  distortion: null,
  intervention: null,
  silent_distress: false,
  escalation_needed: false,
  response_source: "fallback",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasCrisisSignal(text: string): boolean {
  return /\b(kill myself|suicide|suicidal|end my life|want to die|don't want to live|dont want to live|self[- ]?harm|hurt myself|harm myself|hurt someone|kill someone|abused|abuse|unsafe right now)\b/i.test(text);
}

function withSafety(userMessage: string, response: AIResponse): AIResponse {
  if (!hasCrisisSignal(userMessage)) return response;
  return {
    ...response,
    message:
      "I am really glad you said that. If you might hurt yourself or someone else, call emergency services or a crisis line now, and if you can, move near another person you trust.",
    emotion_detected: response.emotion_detected === "neutral" ? "crisis" : response.emotion_detected,
    stress_level: Math.max(response.stress_level, 9),
    escalation_needed: true,
    intervention: { type: "nudge", prompt: "Contact emergency support or a trusted person now." },
  };
}

function fallbackForMessage(userMessage: string): AIResponse {
  const text = userMessage.toLowerCase();
  const cleanMessage = userMessage.trim();
  const shortEcho = cleanMessage
    ? `"${cleanMessage.slice(0, 80)}${cleanMessage.length > 80 ? "..." : ""}"`
    : "that";
  const fallbackPrompts = [
    `I hear ${shortEcho}. Let's make this smaller: what is one part of it you can name clearly?`,
    `That sounds worth slowing down for. What changed today that made this feel more present?`,
    `I am with you. Before we solve it, try naming the main feeling in one word.`,
    `That makes sense to bring here. What would feel like a little relief in the next 10 minutes?`,
    `I hear you. Let's focus on the next step: what is one thing you do not want to carry alone right now?`,
  ];
  const promptIndex = [...cleanMessage].reduce((sum, ch) => sum + ch.charCodeAt(0), cleanMessage.length) % fallbackPrompts.length;

  if (/\b(panic|anxious|anxiety|overwhelmed|can't breathe|cant breathe)\b/.test(text)) {
    return withSafety(userMessage, {
      ...FALLBACK,
      message: "That sounds really intense. Try one slow inhale for 4 counts and an exhale for 6, then name one thing you can do in the next two minutes.",
      emotion_detected: "anxious",
      stress_level: 7,
      intervention: { type: "breathing", prompt: "Breathe in for 4, out for 6, for one minute." },
    });
  }

  if (/\b(sad|empty|lonely|depressed|hopeless)\b/.test(text)) {
    return withSafety(userMessage, {
      ...FALLBACK,
      message: "I hear a lot of heaviness in that. What is one small, low-effort thing that would make the next hour a little less hard?",
      emotion_detected: "sad",
      stress_level: 6,
      intervention: { type: "nudge", prompt: "Choose one tiny supportive action for the next hour." },
    });
  }

  if (/\b(angry|mad|furious|irritated|annoyed)\b/.test(text)) {
    return withSafety(userMessage, {
      ...FALLBACK,
      message: `That frustration makes sense. Before responding to anyone, try putting the feeling into one sentence: "I'm angry because..."`,
      emotion_detected: "anger",
      stress_level: 6,
      intervention: { type: "grounding", prompt: "Name the feeling and the unmet need underneath it." },
    });
  }

  return withSafety(userMessage, {
    ...FALLBACK,
    message: fallbackPrompts[promptIndex],
  });
}

function asJsonResponse(message: string) {
  return JSON.stringify({
    ...FALLBACK,
    message,
  });
}

function parseDistortion(value: unknown): AIResponse["distortion"] {
  if (!isRecord(value)) return null;
  const type = value.type;
  const quote = value.quote;
  const reframe = value.reframe;
  if (typeof type !== "string" || typeof quote !== "string" || typeof reframe !== "string") return null;
  return { type, quote, reframe };
}

function parseIntervention(value: unknown): AIResponse["intervention"] {
  if (!isRecord(value)) return null;
  const type = value.type;
  const prompt = value.prompt;
  if (
    (type !== "breathing" && type !== "reframe" && type !== "grounding" && type !== "nudge") ||
    typeof prompt !== "string"
  ) {
    return null;
  }
  return { type, prompt };
}

function safeParse(text: string, userMessage: string): AIResponse {
  try {
    // Strip code fences if any sneak through
    let cleaned = text
      .replace(/^```json\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    if (!cleaned.startsWith("{")) {
      const match = cleaned.match(/\{[\s\S]*\}/);
      cleaned = match?.[0] ?? cleaned;
    }
    const parsed = JSON.parse(cleaned);
    if (!isRecord(parsed)) return fallbackForMessage(userMessage);
    const stress = Number(parsed.stress_level ?? 5);
    const message = typeof parsed.message === "string" ? parsed.message.trim() : "";
    if (!message) return fallbackForMessage(userMessage);
    return withSafety(userMessage, {
      message: String(parsed.message ?? FALLBACK.message),
      emotion_detected: typeof parsed.emotion_detected === "string" ? parsed.emotion_detected : "neutral",
      stress_level: Number.isFinite(stress) ? Math.min(10, Math.max(1, stress)) : 5,
      distortion: parseDistortion(parsed.distortion),
      intervention: parseIntervention(parsed.intervention),
      silent_distress: Boolean(parsed.silent_distress ?? false),
      escalation_needed: Boolean(parsed.escalation_needed ?? false),
      response_source: "live",
    });
  } catch {
    return fallbackForMessage(userMessage);
  }
}

export interface AICallOpts {
  language?: string;
  personality?: "calm" | "direct" | "gentle";
}

function buildContextPrompt(opts?: AICallOpts) {
  const ctx = FHIRService.getContextSummary();
  const personality =
    opts?.personality === "direct"
      ? "Adopt a Direct Coach tone: clear, actionable, brief."
      : opts?.personality === "gentle"
      ? "Adopt a Gentle Friend tone: tender, casual, encouraging."
      : "Adopt a Calm Therapist tone: grounding, validating, measured.";
  const lang = opts?.language ? `Respond in language code: ${opts.language}.` : "";
  return `${SYSTEM_PROMPT}\n${personality}\n${lang}\n\nUser context (last 7 days):\n${JSON.stringify(ctx)}`;
}

async function callGroq(messages: GroqMessage[], jsonMode = true): Promise<string> {
  const res = await fetch(AI_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages,
      jsonMode,
    }),
  });

  if (!res.ok) {
    const details = await res.text().catch(() => "");
    throw new Error(`Groq API error ${res.status}: ${details}`);
  }

  const data = await res.json();
  const content = data?.content;
  if (typeof content !== "string") {
    throw new Error("AI response did not include message content");
  }
  return content;
}

export async function generateAIResponse(userMessage: string, opts?: AICallOpts): Promise<AIResponse> {
  try {
    const text = await callGroq([
      { role: "system", content: buildContextPrompt(opts) },
      { role: "assistant", content: asJsonResponse("Understood. I am ready to support this user based on their context.") },
      { role: "user", content: userMessage },
    ]);
    return safeParse(text, userMessage);
  } catch (err) {
    console.error("AI error:", err);
    return fallbackForMessage(userMessage);
  }
}

export interface ChatTurn {
  role: "user" | "model";
  text: string;
}

export function startAIChat(history: ChatTurn[], opts?: AICallOpts): GroqChatSession | null {
  return { history, opts };
}

export async function sendChatMessage(chat: GroqChatSession | null, userMessage: string, opts?: AICallOpts): Promise<AIResponse> {
  if (!chat) {
    return generateAIResponse(userMessage, opts);
  }
  try {
    const messages: GroqMessage[] = [
      { role: "system", content: buildContextPrompt(chat.opts ?? opts) },
      { role: "assistant", content: asJsonResponse("Understood. I am ready to support.") },
      ...chat.history.map((t): GroqMessage => ({
        role: t.role === "model" ? "assistant" : "user",
        content: t.role === "model" ? asJsonResponse(t.text) : t.text,
      })),
      { role: "user", content: userMessage },
    ];
    const text = await callGroq(messages);
    return safeParse(text, userMessage);
  } catch (err) {
    console.error("AI chat error:", err);
    return fallbackForMessage(userMessage);
  }
}

/** One-shot helper for short generative explanations (returns plain text, not JSON). */
export async function generateInsightLine(prompt: string): Promise<string> {
  try {
    const ctx = FHIRService.getContextSummary();
    const text = await callGroq(
      [
        {
          role: "user",
          content: `Based on this 7-day context, ${prompt}. Reply with ONE concise sentence, no markdown.\n\n${JSON.stringify(ctx)}`,
        },
      ],
      false,
    );
    return text.trim();
  } catch {
    return "Your patterns are stabilizing - keep tending to the small wins.";
  }
}
