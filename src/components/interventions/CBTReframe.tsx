import { DISTORTION_LABELS } from "../../constants/distortions";

interface Props {
  distortion: { type: string; quote: string; reframe: string };
}

export function CBTReframe({ distortion }: Props) {
  const label = DISTORTION_LABELS[distortion.type] ?? distortion.type;
  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-900/20 p-3 mt-2">
      <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wide">
        I noticed: {label}
      </div>
      <blockquote className="text-sm italic mt-1.5 text-ink-800 dark:text-ink-100">"{distortion.quote}"</blockquote>
      <div className="text-sm mt-2 text-ink-600 dark:text-ink-400">
        <span className="font-semibold">Try:</span> {distortion.reframe}
      </div>
    </div>
  );
}
