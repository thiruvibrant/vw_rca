/**
 * One rule for who carries how much of a published year: a clinic's goal is its baseline x the period factor x its state's
 * weight. The weight is the state's published goal over its baseline, set so the company total does not change. Reps and
 * teams are sums of clinics, so each gets its share of every state it works in.
 */
import { placeOf } from "./growthStates";
import type { PlaceGoal } from "./goalsYear";

export type WeightClinic = { clinic: string; state: string; country?: string; rev: number[] };

export function stateWeights(clinics: WeightClinic[], places: Record<string, PlaceGoal> | undefined): (clinic: string) => number {
  const rows = clinics.map(c => ({ id: c.clinic, place: placeOf({ state: c.state, country: c.country ?? "" }), base: c.rev.reduce((t, x) => t + x, 0) }));
  const base = new Map<string, number>();
  for (const r of rows) base.set(r.place, (base.get(r.place) ?? 0) + r.base);
  const ratio = new Map<string, number>();
  let goals = 0, under = 0;
  for (const [place, b] of base) {
    const goal = places?.[place]?.rev;
    if (!goal || b <= 0) continue;
    ratio.set(place, goal / b);
    goals += goal;
    under += b;
  }
  if (under <= 0) return () => 1;
  const average = goals / under, of = (place: string) => ratio.get(place) ?? average;
  const norm = rows.reduce((t, r) => t + r.base * of(r.place), 0) / rows.reduce((t, r) => t + r.base, 0);
  const weight = new Map(rows.map(r => [r.id, of(r.place) / norm]));
  return id => weight.get(id) ?? 1;
}
