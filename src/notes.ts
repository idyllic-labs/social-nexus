/* The file format. One note on a line, with a date and a name:

     2026-10-02 Kai: I'd love to play live music for a silent film.

   A line that starts with spaces belongs to the note above it, so a note can
   hold a conversation. Brackets after the date say where it was. Lines that
   start with # are ignored. Three more kinds of line record what you did:

     2026-10-23 > teach "if you ever need" as an offer
     2026-10-23 > write Kai, Rae
     2026-10-23 > leave Kai, Rae                                             */
import { parseDay } from "./dates";
import type { Entry } from "./world";

export class NotesError extends Error {
  constructor(public line: number, message: string) { super(message); this.name = "NotesError"; }
}

export function parseNotes(text: string): Entry[] {
  const log: Entry[] = [];
  for (const [i, raw] of text.replace(/^\uFEFF/, "").split(/\r?\n/).entries()) {
    const line = i + 1;
    if (!raw.trim() || raw.startsWith("#")) continue;
    if (/^\s/.test(raw)) {
      const last = log.at(-1);
      if (last?.type !== "note") throw new NotesError(line, "An indented line continues the note above it, and there is no note there.");
      if (!/^\s+[^:]{1,30}:\s*\S/.test(raw)) throw new NotesError(line, "Say who is speaking, for example “  Kai: I'm free on the 30th.”");
      last.note.text += "\n" + raw.trim();
      continue;
    }
    const m = /^(\S+)\s*(.*)$/.exec(raw)!, at = parseDay(m[1]);
    if (at === null) throw new NotesError(line, `A note starts with a real date like 2026-10-02. This one starts with “${m[1]}”.`);
    log.push(m[2].startsWith(">") ? { at, ...command(m[2].slice(1).trim(), line) } : { at, type: "note", note: { id: `n${line}`, day: at, ...said(m[2], line) } });
  }
  return log;
}

function said(rest: string, line: number) {
  const m = /^(?:\(([^)]*)\)\s*)?([^:()]{1,30}:\s*\S.*)$/.exec(rest);
  if (!m) throw new NotesError(line, "After the date, say who is speaking, for example “Kai: I'm free on the 30th.” A place goes in brackets before the name.");
  return { ...(m[1] ? { where: m[1] } : {}), text: m[2].trim() };
}
function command(rest: string, line: number) {
  const teach = /^teach\s+["“](.+?)["”]\s+as\s+(?:an?\s+)?(offer|need)\.?$/i.exec(rest);
  if (teach) {
    if (teach[1].trim().length < 3) throw new NotesError(line, "A phrase needs at least three characters.");
    return { type: "rule" as const, rule: { phrase: teach[1].trim(), means: teach[2].toLowerCase() === "offer" ? "gives" as const : "needs" as const } };
  }
  const pair = /^(write|leave)\s+([^,]+),\s*([^,]+)$/i.exec(rest);
  if (pair) return { type: "decide" as const, match: [pair[2].trim(), pair[3].trim()] as [string, string], answer: pair[1].toLowerCase() === "write" ? "ask" as const : "leave" as const };
  throw new NotesError(line, "After > write one of: teach \"a phrase\" as an offer, teach \"a phrase\" as a need, write Name, Name, or leave Name, Name.");
}
