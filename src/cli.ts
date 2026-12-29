#!/usr/bin/env bun
/* nexus notes.txt [--me Wren] [--as-of 2026-10-23] [--why] [--watch] [--json] */
import { existsSync, readFileSync, statSync } from "node:fs";
import { parseArgs } from "node:util";
import { isoDay, parseDay } from "./dates";
import { NotesError, parseNotes } from "./notes";
import { report } from "./report";
import { fate, run } from "./world";

const help = `Keeps every request in a file of notes open, and matches it when a later
note answers it. Prints the matches that need you, the ones it held back and
why, and the requests still waiting.

  nexus <file> [options]          or, from a clone: bun nexus <file> [options]

  --me NAME         your name in the notes. Your own lines are never read as a
                    request. Default: Me
  --as-of DATE      the state on an earlier day, like 2026-10-20.
                    Default: the date of the last line
  --why             show all five checks for refusals too
  --watch           print again whenever the file is saved
  --json            print the whole state as JSON

A note is one line: 2026-10-02 Kai: I'm looking for a room to rehearse in.
Try it: bun nexus examples/neighbours.txt --me Wren`;

const fail = (message: string): never => { console.error(message); process.exit(1); };
let args;
try {
  args = parseArgs({ allowPositionals: true, options: { me: { type: "string", default: "Me" }, "as-of": { type: "string" }, why: { type: "boolean" }, watch: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" } } });
} catch (e) { fail(`${(e as Error).message}\n\n${help}`); throw e; }
const { values: v, positionals: [file, extra] } = args;
if (v.help || !file) { console.log(help); process.exit(v.help ? 0 : 1); }
if (extra) fail(`One file at a time. The second one was ${extra}.`);
if (!existsSync(file) || !statSync(file).isFile()) fail(`There is no file at ${file}.`);
const asOf = v["as-of"] === undefined ? null : parseDay(v["as-of"]) ?? fail(`--as-of needs a real date like 2026-10-20, not “${v["as-of"]}”.`);

function show() {
  const log = parseNotes(readFileSync(file, "utf8"));
  if (!log.length) throw new Error(`${file} has no notes in it yet. A note is one line: 2026-10-02 Kai: I'm looking for a room.`);
  const day = asOf ?? log.reduce((d, e) => Math.max(d, e.at), -Infinity);
  const w = run(log, v.me!, day);
  if (v.json) return JSON.stringify({ day: isoDay(day), requests: w.items.filter((i) => i.waits).map((i) => ({ ...i, day: isoDay(i.day), fate: fate(w, i) })), matches: w.matches }, null, 2);
  return report(w, { colour: !!process.stdout.isTTY && !process.env.NO_COLOR, width: Math.min(process.stdout.columns || 80, 100), why: v.why });
}
const say = (e: unknown) => (e instanceof NotesError ? `${file}, line ${e.line}: ${e.message}` : (e as Error).message);
if (!v.watch) { try { console.log(show()); } catch (e) { fail(say(e)); } }
else {
  let last = -1;
  const look = () => {
    const at = existsSync(file) ? statSync(file).mtimeMs : -1;
    if (at === last || at < 0) return;
    last = at;
    if (process.stdout.isTTY) process.stdout.write("\x1b[2J\x1b[H");
    try { console.log(show()); } catch (e) { console.log(say(e)); }
  };
  look();
  setInterval(look, 300);
}
