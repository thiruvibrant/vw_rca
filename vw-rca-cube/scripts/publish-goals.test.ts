// What "Publish 2027 goals" sends to the other pages (src/lib/publishGoals.ts). Run: npx tsx scripts/publish-goals.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { STATES } from "../analytics/geoKey.ts";
import type { PlaceMix } from "../analytics/growthStates.ts";
import { mergePlanData } from "../src/lib/growthPlanData.ts";
import { PlannerModel, PRODUCTS, evaluate } from "../src/lib/growthPlanner.ts";
import { publishGoals } from "../src/lib/publishGoals.ts";
import { cleanGoals } from "../analytics/goalsYear.ts";

const names = [...STATES, "other", "intl"];
// volumes that differ by place and by product, so no lever has the same shares as another
const places: Record<string, PlaceMix> = Object.fromEntries(names.map((p, i) => [p, {
  rev: 1e6 + i * 5e4, bundleOrders: 10 + i, signups: 1000 + (i % 7) * 100, o1: 300 + (i % 5) * 10, o2: 90 + (i % 4), o3: 30 + (i % 3),
  fam: Object.fromEntries(PRODUCTS.map((x, k) => [x.key, { alone: ((i * 7 + k) % 11) + 1, bundled: ((i * 3 + k) % 5) + 1 }])),
  combos: { c1: 1 + (i % 3) },
}]));
const company = () => { const m = new PlannerModel({}); m.applyInputs(mergePlanData(null).inp); m.solveTo(0.99); return m; };
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= Math.max(1, Math.abs(b) * 1e-9), `${what}: ${a} != ${b}`);
const total = (rows: Record<string, any>, k: string) => Object.values(rows).reduce((t, r) => t + r[k], 0);

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test("the published year is the full 2027 plan, and the places add up to it, whatever quarter is on screen", () => {
  const m = company(), full = evaluate(m).pl.pTarget;
  m.syncPlan({ qsel: ["q4"] }); m.solveTo(0.99);
  const g = publishGoals(m, places);
  assert.equal(g.year, 2027);
  near(g.annualTarget, Math.round(full), "target");
  assert.ok(Math.abs(sum(Object.values(g.places).map(p => p.rev)) - g.annualTarget) < 60, "places add up");
  assert.equal(Object.keys(g.places).length, 53);
});

test("orders by product add up to the company's tree, bundled and alone", () => {
  const m = company(), g = publishGoals(m, places), fam = evaluate(m).out.products.fam;
  for (const x of fam) {
    const got = Object.values(g.places).map(p => p.products[x.key] ?? [0, 0]);
    assert.ok(Math.abs(sum(got.map(v => v[0])) - (x.sBase + x.sExtra)) < 60, `${x.key} alone`);
    assert.ok(Math.abs(sum(got.map(v => v[1])) - (x.bBase + x.bExtra)) < 60, `${x.key} bundled`);
  }
  const share = (b: (x: any) => number, a: (x: any) => number) => sum(fam.map(b)) / sum(fam.map(a));
  const lift = (share(x => x.bBase + x.bExtra, x => x.sBase + x.sExtra + x.bBase + x.bExtra) - share(x => x.bBase, x => x.sBase + x.bBase)) * 100;
  assert.ok(Math.abs(g.bundlePenPoints - Math.max(0, lift)) < 0.06, `points ${g.bundlePenPoints} against ${lift}`);
  assert.ok(sum(Object.values(g.places).map(p => p.newProviders)) > 0);
});

test("a lever switched off asks for no more than the current pace", () => {
  const m = company();
  m.setState(s => ({ on: { ...s.on, bundle: false, products: false } }));
  const g = publishGoals(m, places), fam = evaluate(m).out.products.fam;
  assert.equal(g.bundlePenPoints, 0);
  for (const x of fam) assert.ok(Math.abs(sum(Object.values(g.places).map(p => p.products[x.key][0])) - x.sBase) < 60, x.key);
});

test("what is stored is cleaned: junk keys, negatives and a missing target are refused", () => {
  const g = publishGoals(company(), places), kept = cleanGoals(g)!;
  assert.equal(kept.annualTarget, g.annualTarget);
  assert.deepEqual(kept.places.TX, g.places.TX);
  const junk = cleanGoals({ ...g, extra: 1, places: { ...g.places, "bad key": g.places.TX, TX: { rev: -5, newProviders: "x", products: { "a b": [1, 2], gut: [1, Number.NaN] } } } })!;
  assert.ok(!("extra" in junk) && !("bad key" in junk.places));
  assert.deepEqual(junk.places.TX, { rev: 0, newProviders: 0, products: {} });
  assert.equal(cleanGoals({ ...g, annualTarget: 0 }), null);
  assert.equal(cleanGoals(null), null);
});
