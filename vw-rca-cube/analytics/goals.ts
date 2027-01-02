/**
 * Rows for the "2027 goals" card (analytics/goalsSummary.ts does the sums). Goals come from what the Growth plan published;
 * clinics, owners and states from the snapshot; orders from Cube: last year's bundle share, and this year's orders by product.
 */
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalQuery } from "./_generated/server";
import { loadCfg } from "./config";
import { ordersRows } from "./cube";
import { publishedFor, type StoredGoals } from "./goalsYear";
import { goalSummary, type GoalClinic, type GoalSummary, type OrderRow } from "./goalsSummary";
import { scopedAction } from "./gated";
import { familyOf, num, TABLE } from "./powerbi";

const PLAN_YEAR = 2027;

export const context = internalQuery({
  args: {},
  handler: async (ctx): Promise<{ published: StoredGoals | null; dataThrough: string; clinics: GoalClinic[] }> => {
    const cfg = await loadCfg(ctx, "main");
    const published = publishedFor(cfg as any, PLAN_YEAR) ?? null;
    if (!cfg || !published) return { published, dataThrough: "", clinics: [] };
    const metas = await ctx.db.query("clinicMeta").withIndex("by_gen", q => q.eq("gen", cfg.gen ?? 0)).collect();
    return { published, dataThrough: cfg.currentEnd, clinics: metas.map(({ clinic, state, country, sales, teamLead, rev, firstOrder }) => ({ clinic, state, country, sales, teamLead, rev, firstOrder })) };
  },
});

async function cached<V>(ctx: any, key: string, make: () => Promise<V>): Promise<V> {
  const hit: string | null = await ctx.runQuery(internal.ingest.getCache, { key });
  if (hit) return JSON.parse(hit);
  const out = await make();
  await ctx.runMutation(internal.ingest.putCache, { key, payload: JSON.stringify(out) });
  return out;
}

const orders = async (start: string, end: string, family: boolean): Promise<OrderRow[]> =>
  (await ordersRows({ by: ["clinic_id"], family, start, end, m: { n: "orders", rev: "revenue", bord: "bundle_orders" } }))
    .map(r => ({ clinic: String(r[`${TABLE}[clinic_id]`] ?? ""), fam: family ? familyOf(r) : "", n: num(r, "n"), rev: num(r, "rev"), bord: num(r, "bord") }));

/** A rep sees their own book (scopedAction pins `sales`); the team may ask for a rep, a team lead or the company. */
export const summary = scopedAction({
  args: { sales: v.optional(v.string()), teamLead: v.optional(v.string()) },
  handler: async (ctx, args): Promise<({ ready: true } & GoalSummary) | { ready: false }> => {
    const { published, dataThrough, clinics } = await ctx.runQuery(internal.goals.context, {});
    if (!published) return { ready: false };
    const year = published.year, last = year - 1;
    const [before, now] = await Promise.all([
      cached(ctx, `goals-last|${last}|${dataThrough}`, () => orders(`${last}-01-01`, dataThrough < `${last}-12-31` ? dataThrough : `${last}-12-31`, false)),
      dataThrough >= `${year}-01-01` ? cached(ctx, `goals-now|${year}|${dataThrough}`, () => orders(`${year}-01-01`, dataThrough, true)) : Promise.resolve([]),
    ]);
    return { ready: true, ...goalSummary({ published, clinics, last: before, now, dataThrough, scope: args }) };
  },
});
