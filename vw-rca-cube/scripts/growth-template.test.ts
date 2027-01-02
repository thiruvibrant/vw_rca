// The Growth page drops the blocks of the generated planner markup that repeated other figures. Run: npx tsx scripts/growth-template.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { trimTemplate } from "../src/pages/growthplan/trimTemplate";

const raw = readFileSync(new URL("../src/pages/growthplan/template.html", import.meta.url), "utf8");
const out = trimTemplate(raw);
for (const gone of ["{{ context }}", "{{ residualNote }}", "onToggleQna", "{{ familiesNote }}", "{{ overlapNote }}"]) {
  assert.ok(raw.includes(gone), `the planner markup no longer has ${gone}: update trimTemplate`);
  assert.ok(!out.includes(gone), `${gone} is still on the page`);
}
for (const kept of ['data-slot="stateGoals"', "{{ onSolve }}", "{{ lever.name }}", "{{ fam.name }}", "{{ stickyStyle }}", "{{ onGrowth }}"]) assert.ok(out.includes(kept), `${kept} went missing`);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
for (const tag of ["div", "sc-if", "sc-for"]) assert.equal(count(out, new RegExp(`<${tag}[\\s>]`, "g")), count(out, new RegExp(`</${tag}>`, "g")), `<${tag}> unbalanced`);
assert.throws(() => trimTemplate("<div></div>"), /planner markup/);
console.log("PASS growth-template");
