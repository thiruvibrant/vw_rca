/** Loads the "2027 goals" card for a rep, a team or the company. Nothing is shown until the goals are published. */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRcaAction } from "@/lib/rca";
import type { GoalSummary } from "../../analytics/goalsSummary";
import { GoalsCard } from "./GoalsCard";
import { pw } from "./gatePw";

export function Goals2027({ sales, teamLead }: { sales?: string; teamLead?: string }) {
  const run = useRcaAction(api.goals.summary);
  const [s, setS] = useState<GoalSummary | null>(null);
  useEffect(() => {
    let live = true;
    setS(null);
    run({ password: pw(), ...(sales ? { sales } : {}), ...(teamLead ? { teamLead } : {}) })
      // an engine without the goals function yet, or a failed load, just leaves the card out
      .then(d => live && setS(d.ready ? d : null), e => console.warn("2027 goals not loaded:", e?.message ?? e));
    return () => { live = false; };
  }, [run, sales, teamLead]);
  return s ? <GoalsCard s={s} /> : null;
}
