/**
 * The goals published from the Growth plan, one set per year, kept on the "main" config row. A year with a published set uses
 * it; any other year keeps the Settings fields, so 2026 views do not change when 2027 is published. Pure: used by the engine,
 * the Convex mutation and the page.
 */
export type PlaceGoal = { rev: number; newProviders: number; products: Record<string, [number, number]> };
export type YearGoals = { year: number; annualTarget: number; bundlePenPoints: number; places: Record<string, PlaceGoal> };
export type StoredGoals = YearGoals & { publishedAt: number; publishedBy: string | null };

const PLACE = /^([A-Z]{2}|other|intl)$/, PRODUCT = /^[A-Za-z0-9_]{1,40}$/;
const count = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
const entries = (x: unknown): Array<[string, any]> => (x && typeof x === "object" ? Object.entries(x) : []);

/** Only what the page sends, with finite non-negative numbers; null when there is no usable year or target. */
export function cleanGoals(raw: unknown): YearGoals | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const year = count(r.year), annualTarget = count(r.annualTarget);
  if (!Number.isInteger(year) || year < 2000 || annualTarget <= 0) return null;
  const places = Object.fromEntries(entries(r.places).filter(([k]) => PLACE.test(k)).map(([k, p]) => [k, {
    rev: count(p?.rev),
    newProviders: count(p?.newProviders),
    products: Object.fromEntries(entries(p?.products).filter(([name, v]) => PRODUCT.test(name) && Array.isArray(v) && v.length === 2 && v.every((n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0))) as Record<string, [number, number]>,
  }]));
  return { year, annualTarget, bundlePenPoints: Math.min(100, count(r.bundlePenPoints)), places };
}

type Row = { annualTarget?: number; newBusinessGoal?: number; bundlePenPoints?: number; currentEnd?: string; goals?: Record<string, StoredGoals> } | null | undefined;

/** The published set for the year the data is in, if there is one. */
export const publishedFor = (row: Row, year: number | string = String(row?.currentEnd ?? "").slice(0, 4)): StoredGoals | undefined => row?.goals?.[String(year)];

/** The three figures every page reads, for that year. */
export function goalsForYear(row: Row, year?: number | string) {
  const g = publishedFor(row, year);
  return {
    annualTarget: g?.annualTarget ?? row?.annualTarget,
    newBusinessGoal: row?.newBusinessGoal,
    bundlePenPoints: g?.bundlePenPoints ?? row?.bundlePenPoints,
  };
}
