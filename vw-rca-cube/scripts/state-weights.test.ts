// Rep and clinic goals follow their state's published goal. Run: npx tsx scripts/state-weights.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { stateWeights } from "../analytics/stateWeights.ts";

const clinic = (id: string, state: string, weekly: number, country = "US") => ({ clinic: id, state, country, rev: [0, weekly, 0, 0, 0, 0, 0] });
const clinics = [clinic("a", "CA", 100), clinic("b", "CA", 300), clinic("c", "TX", 400), clinic("d", "??", 200, "Canada"), clinic("e", "WY", 50)];
const place = (rev: number) => ({ rev, newProviders: 0, products: {} });
const places = { CA: place(8000), TX: place(4000), intl: place(2000) };
const total = (w: (id: string) => number, ids: string[]) => ids.reduce((t, id) => t + w(id) * clinics.find(c => c.clinic === id)!.rev[1], 0);
const all = clinics.map(c => c.clinic);

test("states are weighted by their goals, and the company total does not change", () => {
  const w = stateWeights(clinics, places);
  assert.ok(Math.abs(total(w, all) - total(() => 1, all)) < 1e-9, "company");
  assert.ok(Math.abs(total(w, ["a", "b"]) / total(w, ["c"]) - 8000 / 4000) < 1e-9, "CA against TX");
  assert.ok(Math.abs(total(w, ["d"]) / total(w, ["c"]) - 2000 / 4000) < 1e-9, "international against TX");
  assert.equal(w("a"), w("b"), "one weight per state");
});

test("a state with no goal gets the average, and no goals at all changes nothing", () => {
  const w = stateWeights(clinics, places);
  assert.ok(w("e") > Math.min(w("a"), w("c")) && w("e") < Math.max(w("a"), w("c")));
  assert.equal(w("unknown"), 1);
  for (const none of [stateWeights(clinics, undefined), stateWeights(clinics, {})]) assert.ok(all.every(id => none(id) === 1));
});
