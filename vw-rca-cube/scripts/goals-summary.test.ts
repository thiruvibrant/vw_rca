// The "2027 goals" card: a scope's share of each state's published goal against what it has sold. Run: npx tsx scripts/goals-summary.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { goalSummary } from "../analytics/goalsSummary.ts";

const clinic = (id: string, state: string, sales: string, weekly: number, firstOrder?: string) => ({ clinic: id, state, country: "US", sales, teamLead: "L", rev: [0, weekly, 0, 0, 0, 0, 0], firstOrder });
// CA is shared 1:3 between Ann and Bo; TX is Bo's alone
const clinics = [clinic("a", "CA", "Ann", 100), clinic("b", "CA", "Bo", 300, "2027-01-05"), clinic("c", "TX", "Bo", 400)];
const place = (rev: number, n: number, gut: [number, number]) => ({ rev, newProviders: n, products: { gut, gutbase: [n, 0] as [number, number], nonzoomer: [4, 0] as [number, number] } });
const published = { year: 2027, annualTarget: 12000, bundlePenPoints: 5, places: { CA: place(8000, 40, [80, 20]), TX: place(4000, 10, [40, 8]) } };
const row = (id: string, fam: string, n: number, rev: number, bord = 0) => ({ clinic: id, fam, n, rev, bord });
const base = { published, clinics, last: [row("a", "", 10, 0, 1), row("b", "", 10, 0, 3), row("c", "", 20, 0, 4)], dataThrough: "2027-01-29" };
const now = [row("a", "Gut Zoomer", 6, 600), row("a", "Gut Zoomer, Toxin Zoomer", 2, 300, 2), row("b", "Gut Baseline", 5, 250), row("c", "Non Zoomer", 1, 50)];
const of = (scope: object) => goalSummary({ ...base, now, scope });
const line = (s: ReturnType<typeof of>, group: string) => s.groups.find(g => g.group === group)!;

test("a rep gets their share of each state, and the reps add up to the company", () => {
  const ann = of({ sales: "Ann" }), bo = of({ sales: "Bo" }), all = of({});
  assert.equal(line(ann, "Standalone Zoomers").goal, 20);
  assert.equal(line(bo, "Standalone Zoomers").goal, 100);
  assert.equal(line(all, "Standalone Zoomers").goal, 120);
  assert.equal(line(ann, "In bundles").goal + line(bo, "In bundles").goal, 28);
  assert.equal(ann.newProviders.goal, 10);
  assert.ok(Math.abs(ann.revenue.goal + bo.revenue.goal - 12000) < 1e-6, "revenue adds to the published target");
  // revenue by the same state weights the other pages use: Ann has a quarter of CA's 8,000
  assert.ok(Math.abs(ann.revenue.goal - 2000) < 1e-6, `${ann.revenue.goal}`);
});

test("sold so far uses the planner's reading of product families", () => {
  const ann = of({ sales: "Ann" });
  assert.equal(line(ann, "Standalone Zoomers").sold, 6);
  assert.equal(line(ann, "In bundles").sold, 4, "a two-product order counts once for each product");
  assert.deepEqual(line(ann, "In bundles").products.map(p => p.key).sort(), ["gut", "toxin"]);
  assert.equal(ann.revenue.actual, 900);
  assert.equal(line(of({ sales: "Bo" }), "Baseline tests").sold, 5);
  assert.equal(line(of({ sales: "Bo" }), "Other").sold, 1);
});

test("bundle share is last year's plus the published points, and new providers count first orders this year", () => {
  const ann = of({ sales: "Ann" }), bo = of({ sales: "Bo" });
  assert.ok(Math.abs(ann.bundleShare.goal! - (0.1 + 0.05)) < 1e-9);
  assert.equal(ann.bundleShare.actual, 2 / 8);
  assert.equal(bo.newProviders.actual, 1);
  assert.ok(Math.abs(of({ teamLead: "L" }).revenue.goal - of({}).revenue.goal) < 1e-6);
});

test("progress is by weekdays; before the year starts nothing is counted", () => {
  assert.equal(of({}).elapsed, 21);
  assert.equal(of({}).weekdays, 261);
  const early = goalSummary({ ...base, now: [], dataThrough: "2026-12-30", scope: {} });
  assert.equal(early.elapsed, 0);
  assert.equal(early.revenue.actual, 0);
  assert.equal(early.newProviders.actual, 0);
  assert.equal(early.bundleShare.actual, null);
});
