/**
 * What "Publish 2027 goals" sends to the other pages: the full-year plan, by state. Revenue, orders of each product sold alone
 * and in a bundle, and new providers to bring to a first order. Read by analytics/goalsYear.ts and analytics/goals.ts.
 */
import { PlannerModel, QS, evaluate } from "./growthPlanner";
import { splitPlan, stateModel, type Places } from "./stateSplit";
import type { YearGoals } from "../../analytics/goalsYear";

/** key, [alone, bundled] asked, all now, bundled now */
type Product = [string, [number, number], number, number];

export function publishGoals(company: PlannerModel, places: Places): YearGoals {
  const m = new PlannerModel({});
  m.state = { ...company.state, qsel: QS, period: "both" };
  const on = m.state.on;
  const volumes = (model: PlannerModel) => {
    const e = evaluate(model);
    const products: Product[] = e.out.products.fam.map((x: any) => [x.key, [x.sBase + (on.products ? x.sExtra : 0), x.bBase + (on.bundle ? x.bExtra : 0)], x.sBase + x.bBase, x.bBase]);
    return { e, products };
  };
  const total = volumes(m);
  const share = (bundled: number, all: number) => (all > 0 ? bundled / all : 0);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const goalShare = share(sum(total.products.map(p => p[1][1])), sum(total.products.map(p => p[1][0] + p[1][1])));
  const nowShare = share(sum(total.products.map(p => p[3])), sum(total.products.map(p => p[2])));
  const rows = splitPlan(m, places);
  return {
    year: m.state.inp.planYear,
    annualTarget: Math.round(total.e.pl.pTarget),
    bundlePenPoints: Math.max(0, Math.round((goalShare - nowShare) * 1000) / 10),
    places: Object.fromEntries(Object.keys(places).map(place => {
      const model = stateModel(m, places, place), { e, products } = volumes(model), { inp, f } = model.state;
      const signups = inp.funnelDays > 0 ? (inp.signups / inp.funnelDays) * e.eff.days : 0;
      const first = inp.signups > 0 ? Math.min(1, (inp.o1 / inp.signups) * (1 + (on.funnel ? f.o1 / 100 : 0))) : 0;
      return [place, {
        rev: Math.round(rows[place].target),
        newProviders: Math.round(signups * first),
        products: Object.fromEntries(products.map(([key, goal]) => [key, [Math.round(goal[0]), Math.round(goal[1])] as [number, number]])),
      }];
    })),
  };
}
