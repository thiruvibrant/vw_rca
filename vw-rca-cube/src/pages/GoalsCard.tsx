/**
 * "2027 goals": four figures and what to sell, for a rep, a team or the company. The figures come from
 * analytics/goalsSummary.ts. Progress is by weekdays: expected by now = goal × weekdays gone ÷ weekdays in the year.
 */
import { Fragment, useState, type CSSProperties } from "react";
import type { GoalSummary } from "../../analytics/goalsSummary";
import { PRODUCTS } from "../lib/growthPlanner";

const INK = "#161616", GREY = "#6B6B6B", LINE = "#E4E4E4", BLUE = "#0142E2";
const TONE = { good: "#1A7F4B", watch: "#8A5A00", bad: "#B42318", none: GREY };
const NAMES = new Map(PRODUCTS.map(p => [p.key, p.name]));
const EXTRA: Record<string, string> = { nonzoomer: "Non Zoomer", tickborne: "Tick Borne" };

const int = (v: number) => Math.round(v).toLocaleString("en-US");
const usd = (v: number) => (v === 0 ? "$0" : Math.abs(v) >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : `$${int(v / 1e3)}K`);
const pct = (v: number) => `${Math.round(v * 100)}%`;

const toned = (ratio: number) => (ratio >= 1 ? { say: "On pace", tone: "good" as const } : ratio >= 0.9 ? { say: "Slightly behind", tone: "watch" as const } : { say: "Behind", tone: "bad" as const });
/** Status of a running total against the share of the year that has gone. */
export function pace(actual: number, goal: number, elapsed: number, weekdays: number): { say: string; tone: keyof typeof TONE; heading: number | null } {
  if (elapsed <= 0) return { say: "Starts 1 Jan", tone: "none", heading: null };
  // shortcut: a straight weekday pace, no holidays or season; use the goal curve if the early months mislead
  if (elapsed < 10 || goal <= 0) return { say: "Too early to call", tone: "none", heading: null };
  return { ...toned(actual / (goal * (elapsed / weekdays))), heading: (actual / elapsed) * weekdays };
}

type Tile = { name: string; goal: string; now: string; done: number | null; due: number | null; say: string; tone: keyof typeof TONE };

export function GoalsCard({ s }: { s: GoalSummary }) {
  const [open, setOpen] = useState<string | null>(null);
  const alone = s.groups.find(g => g.group === "Standalone Zoomers")!;
  const running = (name: string, actual: number, goal: number, fmt: (v: number) => string): Tile => {
    const p = pace(actual, goal, s.elapsed, s.weekdays);
    return { name, goal: fmt(goal), now: `${fmt(actual)} so far${p.heading == null ? "" : `, heading to ${fmt(p.heading)}`}`, done: goal > 0 ? actual / goal : 0, due: s.elapsed / s.weekdays, say: p.say, tone: p.tone };
  };
  const { goal: share, actual: shareNow } = s.bundleShare;
  const rate = share != null && shareNow != null && s.elapsed >= 10 ? toned(shareNow / share) : { say: s.elapsed > 0 ? "Too early to call" : "Starts 1 Jan", tone: "none" as const };
  const tiles: Tile[] = [
    running("Revenue", s.revenue.actual, s.revenue.goal, usd),
    { name: "Bundle share", goal: share == null ? "—" : pct(share), now: shareNow == null ? "no orders yet" : `${pct(shareNow)} so far`, done: share && shareNow != null ? shareNow / share : 0, due: null, ...rate },
    running("Standalone orders", alone.sold, alone.goal, int),
    running("New providers", s.newProviders.actual, s.newProviders.goal, int),
  ];
  const weeksLeft = Math.max(1, (s.weekdays - s.elapsed) / 5);
  const cells = (goal: number, sold: number) => [goal, sold, Math.max(0, goal - sold), Math.max(0, goal - sold) / weeksLeft].map((v, i) => <td key={i} style={td}>{int(v)}</td>);
  const td: CSSProperties = { textAlign: "right", padding: "5px 8px", borderTop: `1px solid ${LINE}` };

  return (
    <section aria-label={`${s.year} goals`} style={{ background: "#FFFFFF", border: `1px solid ${LINE}`, padding: "12px 16px", marginBottom: 16, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
        <b style={{ fontSize: 14 }}>{s.year} goals</b>
        <span style={{ fontSize: 11.5, color: GREY }}>From each state’s goal · data through {s.dataThrough}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12 }}>
        {tiles.map(t => (
          <div key={t.name}>
            <div style={{ fontSize: 11, color: GREY }}>{t.name}</div>
            <div style={{ fontSize: 20, fontWeight: 600 }}>{t.goal}</div>
            <div style={{ position: "relative", height: 5, background: "#EEF1FA", margin: "4px 0" }} aria-hidden="true">
              <div style={{ width: `${Math.min(100, (t.done ?? 0) * 100)}%`, height: "100%", background: BLUE }} />
              {t.due != null && t.due > 0 ? <div style={{ position: "absolute", left: `${Math.min(100, t.due * 100)}%`, top: -2, width: 2, height: 9, background: INK }} /> : null}
            </div>
            <div style={{ fontSize: 11.5, color: GREY }}>{t.now}</div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: TONE[t.tone] }}>{t.say}</div>
          </div>
        ))}
      </div>
      <details style={{ marginTop: 10 }}>
        <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 600 }}>What to sell</summary>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginTop: 6 }}>
            <thead>
              <tr style={{ color: GREY, fontSize: 11 }}>{["Orders", "Goal", "Sold", "Still to sell", "Per week"].map((h, i) => <th key={h} style={{ textAlign: i ? "right" : "left", padding: "2px 8px", fontWeight: 500 }}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {s.groups.filter(g => g.goal > 0 || g.sold > 0).map(g => (
                <Fragment key={g.group}>
                  <tr>
                    <td style={{ ...td, textAlign: "left" }}>
                      <button type="button" aria-expanded={open === g.group} onClick={() => setOpen(open === g.group ? null : g.group)} style={{ border: "none", background: "none", padding: 0, font: "inherit", textAlign: "left", fontWeight: 600, cursor: "pointer" }}>{g.group}</button>
                    </td>
                    {cells(g.goal, g.sold)}
                  </tr>
                  {g.products.map(p => (
                    <tr key={p.key} hidden={open !== g.group} style={{ color: GREY }}>
                      <td style={{ ...td, textAlign: "left", paddingLeft: 22 }}>{NAMES.get(p.key) ?? EXTRA[p.key] ?? p.key}</td>
                      {cells(p.goal, p.sold)}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
