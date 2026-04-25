import { VoiceAgentState } from "../../hooks/useVoiceAgent";

interface Props {
  state: VoiceAgentState;
  onClick: () => void;
  disabled?: boolean;
}

export function VoiceButton({ state, onClick, disabled }: Props) {
  const color =
    state === "listening" ? "bg-emerald-500" :
    state === "speaking" ? "bg-brand-600" :
    state === "thinking" ? "bg-amber-500" :
    "bg-brand-600";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative w-32 h-32 md:w-40 md:h-40 rounded-full ${color} text-white shadow-2xl grid place-items-center text-4xl transition-transform active:scale-95 disabled:opacity-50`}
      aria-label="Voice control"
    >
      {state === "listening" && (
        <span className="absolute inset-0 rounded-full ring-4 ring-emerald-300 animate-pulseRing" aria-hidden />
      )}
      {state === "speaking" && (
        <span className="absolute inset-0 rounded-full ring-4 ring-brand-300 animate-pulseRing" aria-hidden />
      )}
      {state === "thinking" ? "💭" : state === "speaking" ? "🔊" : "🎙️"}
    </button>
  );
}
