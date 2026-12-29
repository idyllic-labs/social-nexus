/* Using it from a program. */
import { fate, latest, needsYou, parseDay, parseNotes, run } from "social-nexus";

const log = parseNotes(await Bun.file(new URL("neighbours.txt", import.meta.url)).text());
const today = parseDay("2026-10-23")!;

const before = run(log, "Wren", today);
for (const m of before.matches.filter(needsYou)) console.log(m.request.who, "and", m.answer.who, latest(m).checks.map((c) => c.verdict).join(" "));

// Teach it a phrase. The same notes now mean more than they did.
const after = run([...log, { at: today, type: "rule", rule: { phrase: "if you ever need", means: "gives" } }], "Wren", today);
for (const m of after.matches.filter(needsYou)) console.log(m.request.who, "and", m.answer.who, "·", m.answer.text);
console.log(after.items.filter((i) => i.waits && fate(after, i) === "waiting").map((i) => i.who).join(", "), "still waiting");
