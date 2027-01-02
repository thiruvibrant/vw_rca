// The "2027 goals" card on live data: every rep's goals and sales, added up, against the company's.
//
//   cd vw-rca-cube && DATA_DIR=<engine data folder> node --env-file=.env.engine.local --import tsx scripts/goals-reconcile.ts
//
// Publishes nothing: it builds the goals the button would send (planner solved to 99%) and reads this year's sales as a
// stand-in for the plan year's. Reads the engine's snapshot and Cube; writes nothing. Totals only. Exit 1 on a difference.
import { planDataFor } from "../analytics/growthPlan";
import { statesFor } from "../analytics/growthStates";
import { goalSummary, type GoalClinic, type OrderRow } from "../analytics/goalsSummary";
import { ordersRows } from "../analytics/cube";
import { familyOf, num, TABLE } from "../analytics/powerbi";
import { Host, loadExport } from "../engine/host";
import { mergePlanData } from "../src/lib/growthPlanData";
import { PlannerModel } from "../src/lib/growthPlanner";
import { publishGoals } from "../src/lib/publishGoals";

const host = new Host(loadExport(`${process.env.DATA_DIR}/snapshot`));
await host.ready;
const ctx = host.ctx() as any;
const [plan, states] = await Promise.all([planDataFor(ctx), statesFor(ctx)]);
const cfg = await ctx.db.query("config").withIndex("by_key", (q: any) => q.eq("key", "main")).unique();
const metas = await ctx.db.query("clinicMeta").withIndex("by_gen", (q: any) => q.eq("gen", cfg.gen ?? 0)).collect();
const clinics: GoalClinic[] = metas.map(({ clinic, state, country, sales, teamLead, rev, firstOrder }: any) => ({ clinic, state, country, sales, teamLead, rev, firstOrder }));

const m = new PlannerModel({});
m.applyInputs(mergePlanData(plan).inp);
m.syncPlan({ qsel: ["q", "q2", "q3", "q4"] });
m.solveTo(0.99);
const published = publishGoals(m, states.places);

// The snapshot holds clinics that ordered in its analysis window or have a baseline, so the stand-in starts no earlier than
// the window. In the plan year the window covers the year from 1 January.
const year = published.year - 1, start = cfg.currentStart > `${year}-01-01` ? cfg.currentStart : `${year}-01-01`, end = cfg.currentEnd < `${year}-12-31` ? cfg.currentEnd : `${year}-12-31`;
const orders = async (family: boolean): Promise<OrderRow[]> =>
  (await ordersRows({ by: ["clinic_id"], family, start, end, m: { n: "orders", rev: "revenue", bord: "bundle_orders" } }))
    .map(r => ({ clinic: String(r[`${TABLE}[clinic_id]`] ?? ""), fam: family ? familyOf(r) : "", n: num(r, "n"), rev: num(r, "rev"), bord: num(r, "bord") }));
const [last, now] = await Promise.all([orders(false), orders(true)]);
const of = (scope: object) => goalSummary({ published, clinics, last, now, dataThrough: `${published.year}-12-31`, scope });

const company = of({});
const reps = [...new Set(clinics.map(c => c.sales))].map(sales => of({ sales }));
let bad = 0;
const check = (what: string, got: number, want: number, tolerance: number) => {
  const ok = Math.abs(got - want) <= tolerance;
  if (!ok) bad++;
  console.log(`${ok ? "ok " : "BAD"} ${what.padEnd(28)} reps ${got.toFixed(0).padStart(12)}   company ${want.toFixed(0).padStart(12)}`);
};
const sum = (f: (s: typeof company) => number) => reps.reduce((t, s) => t + f(s), 0);
console.log(`${reps.length} reps (including no rep), goals for ${published.year}, sales ${start} to ${end}`);
// places with goals but no clinic baseline reach the company and no rep; a dollar in a thousand covers them
check("revenue goal", sum(s => s.revenue.goal), company.revenue.goal, company.revenue.goal * 0.001);
check("new providers goal", sum(s => s.newProviders.goal), company.newProviders.goal, reps.length);
check("revenue sold", sum(s => s.revenue.actual), company.revenue.actual, company.revenue.actual * 0.001);
for (const [i, g] of company.groups.entries()) {
  // each rep's products are rounded to whole orders
  check(`${g.group} goal`, sum(s => s.groups[i].goal), g.goal, Math.max(g.products.length * reps.length / 2, g.goal * 0.001));
  check(`${g.group} sold`, sum(s => s.groups[i].sold), g.sold, g.sold * 0.001);
}
const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);
console.log(`company bundle share ${pct(company.bundleShare.actual)}, goal ${pct(company.bundleShare.goal)} (+${published.bundlePenPoints} points)`);
process.exit(bad ? 1 : 0);
