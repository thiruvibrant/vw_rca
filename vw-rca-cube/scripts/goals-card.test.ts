// The "2027 goals" card as a rep sees it. Run: npx tsx scripts/goals-card.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GoalsCard, pace } from "../src/pages/GoalsCard.tsx";
import type { GoalSummary } from "../analytics/goalsSummary.ts";

// tsx compiles page components to React.createElement, which expects React in scope.
Object.assign(globalThis, { React });

const summary: GoalSummary = {
  year: 2027, dataThrough: "2027-03-31", weekdays: 260, elapsed: 65,
  revenue: { goal: 4_000_000, actual: 1_000_000 }, bundleShare: { goal: 0.4, actual: 0.3 }, newProviders: { goal: 40, actual: 4 },
  groups: [
    { group: "In bundles", goal: 400, sold: 100, products: [{ key: "gut", goal: 400, sold: 100 }] },
    { group: "Standalone Zoomers", goal: 800, sold: 150, products: [{ key: "toxin", goal: 800, sold: 150 }] },
    { group: "Baseline tests", goal: 40, sold: 40, products: [] },
    { group: "Other", goal: 0, sold: 0, products: [] },
  ],
};
const text = (s: GoalSummary) => renderToStaticMarkup(React.createElement(GoalsCard, { s })).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");

test("four figures, each with goal, so far and where it is heading", () => {
  const t = text(summary);
  for (const want of ["Revenue", "\\$4.00M", "\\$1.00M", "Bundle share", "40%", "30%", "Standalone orders", "800", "New providers", "On pace", "Behind"]) assert.match(t, new RegExp(want), want);
  assert.match(t, /heading to \$4\.00M/);
});

test("what to sell: goal, sold, still to sell and per week, with empty groups left out", () => {
  const t = text(summary);
  assert.match(t, /What to sell/);
  // 300 still to sell over 39 remaining weeks
  assert.match(t, /In bundles\|400\|100\|300\|8\|/);
  assert.match(t, /Gut Zoomer\|400\|100\|300/);
  assert.match(t, /Baseline tests\|40\|40\|0\|0\|/);
  assert.doesNotMatch(t, /\|Other\|/);
});

test("pace says nothing before the year has enough days", () => {
  assert.equal(pace(0, 100, 0, 260).say, "Starts 1 Jan");
  assert.equal(pace(5, 100, 5, 260).say, "Too early to call");
  assert.equal(pace(25, 100, 65, 260).say, "On pace");
  assert.equal(pace(23, 100, 65, 260).say, "Slightly behind");
  assert.equal(pace(10, 100, 65, 260).say, "Behind");
});
