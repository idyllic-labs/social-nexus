/* The fixed phrases miss a lot. Anything that turns a sentence into a reading
   can take their place, and the matching, the checks and the history stay the
   same. Here the answers come from a list, which is how you would use a
   language model: ask it once per sentence, save what it said, and look the
   answer up. The same sentence must always get the same answer. */
import { parseNotes, readSentence, report, run, parseDay, type Reader, type Reading } from "social-nexus";

const notes = `2026-10-01 Noor: Short of folding chairs for Sunday the 18th, any leads welcome.
2026-10-06 Bea: Forty chairs in the hall cupboard, nobody would miss them for a weekend.`;

const saved: Record<string, Reading> = {
  "Short of folding chairs for Sunday the 18th, any leads welcome.": { side: "needs", subject: ["chair"], waits: true },
  "Forty chairs in the hall cupboard, nobody would miss them for a weekend.": { side: "gives", subject: ["chair"], waits: false },
};
const reader: Reader = (sentence, rules) => saved[sentence] ?? readSentence(sentence, rules);
const today = parseDay("2026-10-06")!;

console.log("With the fixed phrases\n" + report(run(parseNotes(notes), "Me", today)));
console.log("\nWith the saved readings\n" + report(run(parseNotes(notes), "Me", today, reader)));
