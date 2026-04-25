import { RiskLevel } from "../../types/mental";
import { Badge } from "./Badge";

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const map = {
    low: { tone: "good" as const, label: "Low" },
    mild: { tone: "good" as const, label: "Mild" },
    moderate: { tone: "warn" as const, label: "Moderate" },
    high: { tone: "bad" as const, label: "High" },
  };
  return <Badge tone={map[risk].tone}>{map[risk].label}</Badge>;
}
