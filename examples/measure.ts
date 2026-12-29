/* How well does the reader do on sentences it was not written for?

     bun run measure            both sets, counts only
     bun run measure a --show   every mistake in set A
     bun run measure speed      how long a replay takes

   Each set has 100 invented sentences and labels, written by a language model
   that had not been shown the rules. The rules were then widened while reading
   set A. Set B was not read until they were finished, so B is the honest
   number. */
import * as first from "./first-rules";
import * as now from "../src/read";
import { run } from "../src/world";

type Row = { text: string; label: "needs" | "wants to give" | "offers" | "withdrawn" | "none"; about: string };
const [which, ...flags] = process.argv.slice(2);

const { words } = now;
if (which === "speed") {
  // A bad case: forty people repeating the same two hundred sentences.
  const rows = (await Promise.all(["a", "b"].map((s) => Bun.file(new URL(`../test/sentences-${s}.json`, import.meta.url)).json()))).flat() as Row[];
  let seed = 3;
  const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (const n of [100, 500, 1000, 2000]) {
    const log = Array.from({ length: n }, (_, i) => ({ at: 20000 + Math.floor(i / 3), type: "note" as const, note: { id: `n${i}`, day: 20000 + Math.floor(i / 3), text: `P${pick(40)}: ${rows[pick(rows.length)].text}` } }));
    const t = performance.now(), w = run(log, "Me", 40000);
    console.log(`${n} notes: ${Math.round(performance.now() - t)} ms, ${w.matches.length} matches checked`);
  }
  process.exit(0);
}
for (const set of which === "a" || which === "b" ? [which] : ["a", "b"]) {
  const rows: Row[] = await Bun.file(new URL(`../test/sentences-${set}.json`, import.meta.url)).json();
  for (const { closes, readSentence } of flags.includes("--show") ? [now] : [first, now]) {
  let real = 0, found = 0, claimed = 0, right = 0, subject = 0;
  const wrong: string[] = [];
  for (const { text, label, about } of rows) {
    const r = readSentence(text), got = closes(text) ? "withdrawn" : !r ? "none" : r.side === "needs" ? "needs" : r.waits ? "wants to give" : "offers";
    // Wanting to give and offering are the same side of a match.
    const same = (x: string) => (x === "wants to give" ? "offers" : x), hit = same(got) === same(label);
    if (label !== "none") { real++; if (hit) found++; }
    if (got !== "none") { claimed++; if (hit) right++; }
    if (hit && r && words(about).some((w) => r.subject.includes(w))) subject++;
    if (!hit) wrong.push(`  ${label.padEnd(14)} read as ${got.padEnd(14)} ${text}`);
    else if (r && !words(about).some((w) => r.subject.includes(w))) wrong.push(`  about ${about.padEnd(8)} read as ${r.subject.join(" ").padEnd(14)} ${text}`);
  }
  console.log(`Set ${set.toUpperCase()}, ${closes === first.closes ? "the first rules" : "the rules now"}: found ${found} of the ${real} requests, offers and withdrawals. ${right} of the ${claimed} it reported were right. In ${subject} the subject included the word we had written down.`);
  if (flags.includes("--show")) console.log(wrong.join("\n") + "\n");
  }
}
