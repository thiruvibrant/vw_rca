/**
 * The generated planner markup repeats figures shown higher up (five summary boxes, a second "still to find", a Q&A that
 * restates the plan) and ends the product cards with long notes. The page drops them here, so template.html stays as generated.
 * The state goals take the place of the five boxes.
 */
const block = (marker: string) => new RegExp(`^  <div(?![^\\n]*</div>)(?:(?!\\n  </div>)[\\s\\S])*?${marker}[\\s\\S]*?\\n  </div>\\n`, "m");
const line = (marker: string) => new RegExp(`^ *<div[^\\n]*${marker}[^\\n]*</div>\\n`, "m");

const CUTS: Array<[string, RegExp, string]> = [
  ["summary boxes", block('list="\\{\\{ context \\}\\}"'), '  <div data-slot="stateGoals"></div>\n'],
  ["still to find", block("\\{\\{ residualNote \\}\\}"), ""],
  ["five questions", block("onToggleQna"), ""],
  ["family notes", line("\\{\\{ familiesNote \\}\\}"), ""],
  ["overlap note", line("\\{\\{ overlapNote \\}\\}"), ""],
];

export function trimTemplate(raw: string): string {
  return CUTS.reduce((t, [what, re, instead]) => {
    if (!re.test(t)) throw new Error(`The planner markup has no ${what} block: update trimTemplate.ts`);
    return t.replace(re, instead);
  }, raw);
}
