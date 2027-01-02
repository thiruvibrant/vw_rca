// The New Business matrix cells: sign-ups in a tab's window and how many have not ordered. Run: npx tsx scripts/signup-cells.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { signupCounts } from "../analytics/survey.ts";

const leads = [
  { date: "2027-01-04", firstOrder: "2027-01-06" },
  { date: "2027-01-05" },
  { date: "2027-01-05", firstOrder: "2027-02-01" }, // ordered after the window: still unconverted for it
  { date: "2026-12-30" }, // signed up before the window
];

test("only the window's sign-ups count, and an order after the window does not", () => {
  assert.deepEqual(signupCounts(leads, "2027-01-01", "2027-01-31"), { signups: 3, noOrder: 2 });
  assert.deepEqual(signupCounts(leads, "2027-03-01", "2027-03-31"), { signups: 0, noOrder: 0 });
});
