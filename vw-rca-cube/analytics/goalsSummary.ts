/**
 * The "2027 goals" card. A scope's goal is its share of each state's published goal, shares being by baseline (the same
 * clinic rates every other goal uses); reps add up to the company. Sold figures read product families the way the Growth
 * plan does. Pure: analytics/goals.ts supplies the rows, scripts/goals-summary.test.ts covers it.
 */
import { isBundled, productKeys } from "./growthPlan";
import { placeOf } from "./growthStates";
import type { YearGoals } from "./goalsYear";
import { isTeamScope, teamOf, isCompanyLead } from "./scope";
import { stateWeights } from "./stateWeights";
import { eachDay, isWeekday } from "./dateUtils";

export type GoalClinic = { clinic: string; state: string; country?: string; sales: string; teamLead?: string; rev: number[]; firstOrder?: string };
export type OrderRow = { clinic: string; fam: string; n: number; rev: number; bord: number };
export type Group = { group: string; goal: number; sold: number; products: Array<{ key: string; goal: number; sold: number }> };

const GROUPS = ["In bundles", "Standalone Zoomers", "Baseline tests", "Other"] as const;
const OTHER = new Set(["nonzoomer", "tickborne", "gutorigins", "toxorigins"]);
const groupOf = (key: string, bundled: boolean) => (key.endsWith("base") ? "Baseline tests" : OTHER.has(key) ? "Other" : bundled ? "In bundles" : "Standalone Zoomers");
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function goalSummary(a: { published: YearGoals; clinics: GoalClinic[]; last: OrderRow[]; now: OrderRow[]; dataThrough: string; scope: { sales?: string; teamLead?: string } }) {
  const { published, clinics, scope, dataThrough } = a, year = published.year;
  const lead = scope.teamLead ?? (isTeamScope(scope.sales) ? teamOf(scope.sales) : undefined);
  const company = lead ? isCompanyLead(lead) : !scope.sales;
  const mine = company ? clinics : clinics.filter(c => (lead ? c.teamLead === lead : c.sales === scope.sales));
  // shortcut: sales of a clinic the snapshot does not hold count for the company only; holds while the window starts by 1 January of the plan year
  const ids = new Set(mine.map(c => c.clinic));
  const inScope = (rows: OrderRow[]) => (company ? rows : rows.filter(r => ids.has(r.clinic)));

  const base = (c: GoalClinic) => sum(c.rev);
  const placeName = (c: GoalClinic) => placeOf({ state: c.state, country: c.country ?? "" });
  const byPlace = (list: GoalClinic[]) => list.reduce((m, c) => m.set(placeName(c), (m.get(placeName(c)) ?? 0) + base(c)), new Map<string, number>());
  const all = byPlace(clinics), own = byPlace(mine);
  const shares = Object.entries(published.places).map(([place, goal]) => [company ? 1 : (all.get(place) ?? 0) > 0 ? (own.get(place) ?? 0) / all.get(place)! : 0, goal] as const).filter(([s]) => s > 0);

  const weight = stateWeights(clinics, published.places);
  const total = sum(clinics.map(base));
  const revenueShare = company ? 1 : total > 0 ? sum(mine.map(c => base(c) * weight(c.clinic))) / total : 0;

  const groups = new Map(GROUPS.map(g => [g as string, new Map<string, { goal: number; sold: number }>()]));
  const cell = (key: string, bundled: boolean) => {
    const g = groups.get(groupOf(key, bundled))!;
    return g.get(key) ?? g.set(key, { goal: 0, sold: 0 }).get(key)!;
  };
  for (const [share, goal] of shares) {
    for (const [key, [alone, bundled]] of Object.entries(goal.products)) {
      if (alone > 0) cell(key, false).goal += alone * share;
      if (bundled > 0) cell(key, true).goal += bundled * share;
    }
  }
  const inYear = dataThrough >= `${year}-01-01`;
  const now = inYear ? inScope(a.now) : [];
  for (const r of now) {
    const { keys, multi } = productKeys(r.fam);
    for (const key of keys) cell(key, isBundled(key, multi)).sold += r.n;
  }
  const share = (rows: OrderRow[]) => { const n = sum(rows.map(r => r.n)); return n > 0 ? sum(rows.map(r => r.bord)) / n : null; };
  const before = share(inScope(a.last));
  const days = eachDay(`${year}-01-01`, `${year}-12-31`).filter(isWeekday);

  return {
    year, dataThrough,
    weekdays: days.length,
    elapsed: days.filter(d => d <= dataThrough).length,
    revenue: { goal: published.annualTarget * revenueShare, actual: sum(now.map(r => r.rev)) },
    bundleShare: { goal: before == null ? null : Math.min(1, before + published.bundlePenPoints / 100), actual: share(now) },
    newProviders: {
      goal: Math.round(sum(shares.map(([s, g]) => s * g.newProviders))),
      actual: inYear ? mine.filter(c => c.firstOrder && c.firstOrder >= `${year}-01-01` && c.firstOrder <= dataThrough).length : 0,
    },
    groups: GROUPS.map((group): Group => {
      const products = [...groups.get(group)!].map(([key, v]) => ({ key, goal: Math.round(v.goal), sold: v.sold })).sort((x, y) => y.goal - x.goal);
      return { group, goal: sum(products.map(p => p.goal)), sold: sum(products.map(p => p.sold)), products };
    }),
  };
}
export type GoalSummary = ReturnType<typeof goalSummary>;
