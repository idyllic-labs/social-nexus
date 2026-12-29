/* Five checks on one possible match. Each returns the sentence it relied on. */
import { ago, datesIn, dayName } from "./dates";
import { closes, mentions, plain, sentences, words, type Item, type Note, type Sentence } from "./read";

/** "ask" means the notes cannot settle it, so a person has to. */
export type Verdict = "yes" | "no" | "ask";
export type Check = { id: "asked" | "date" | "place" | "open" | "introduction"; verdict: Verdict; says: string; quote?: Sentence;  /** Only the date going by. */ gone?: true; /** Only the age of the note. */ old?: true };

const AWAY = /\b(?:not (?:free|available|around)|unavailable|busy|booked|away|out of town|can't (?:make|do|play|come))\b/;
const FREE = /\b(?:(?:i'm|i am|we're|we are|it's|it is) (?:still )?(?:free|available|around)|(?:free|available) on the|can (?:make|do|play))\b/;
const MUST = /\b(?:all (?:i|we|it) needs? is|(?:it|they) (?:has|have) to (?:be|have)|only works? (?:on|with)) (.+)/;
const NONE = /\b(?:no|without|isn't|not|can't|cannot|won't|never)\b/;
const OLD = 60;

/** The notes, ready to be looked up by name. */
export class Book {
  notes = new Map<string, Note>();
  private said = new Map<string, Sentence[]>();
  private over = new Map<string, Sentence[]>();
  constructor(notes: Note[] = []) { notes.forEach((n) => this.add(n)); }
  add(note: Note) {
    this.notes.set(note.id, note);
    for (const s of sentences(note))
      for (const m of closes(s.text) ? [this.said, this.over] : [this.said]) { const l = m.get(s.who); if (l) l.push(s); else m.set(s.who, [s]); }
  }
  by(who: string) { return this.said.get(who) ?? []; }
  /** The sentences in which somebody takes something back. */
  closing(who: string) { return this.over.get(who) ?? []; }
}

const dated = new WeakMap<Sentence, number[]>();
const daysIn = (s: Sentence) => { let d = dated.get(s); if (!d) dated.set(s, (d = datesIn(s.text, s.day))); return d; };

/** The dates that matter to an item: its own sentence first, then the rest of that note. */
export function datesOf(item: Item, book: Book) {
  const own = daysIn(item);
  if (own.length) return own;
  const note = book.notes.get(item.note);
  return note ? sentences(note).filter((s) => s.who === item.who && !AWAY.test(plain(s.text))).flatMap(daysIn) : [];
}

export function check(request: Item, answer: Item | Sentence, book: Book, day: number): Check[] {
  const real = "side" in answer ? answer : null;
  const both = [...book.by(request.who), ...book.by(answer.who)];

  const asked: Check = real
    ? { id: "asked", verdict: "yes", quote: answer, says: `${answer.who} ${real.waits ? "asked" : "offered"}` }
    : { id: "asked", verdict: "no", quote: answer, says: `${answer.who} only mentions it` };

  const name = (d: number) => dayName(d, day).replace(/^t/, "T");
  const dates = [...new Set([...datesOf(request, book), ...(real ? datesOf(real, book) : [])])];
  const date = ((): Check => {
    if (!dates.length) return { id: "date", verdict: "yes", says: "No date to keep" };
    const past = dates.find((d) => d < day);
    if (past) return { id: "date", verdict: "no", says: `${name(past)} has gone`, gone: true };
    let free: Sentence | undefined;
    for (const d of dates) {
      // The latest word on a date wins, so a booking can replace "I'm free".
      const said = both.filter((s) => daysIn(s).includes(d) && (AWAY.test(plain(s.text)) || FREE.test(plain(s.text)))).sort((a, b) => a.day - b.day);
      for (const who of [request.who, answer.who]) {
        const last = said.filter((s) => s.who === who).at(-1);
        if (last && AWAY.test(plain(last.text))) return { id: "date", verdict: "no", quote: last, says: `${who} rules out ${dayName(d, day)}` };
        free = last ?? free;
      }
    }
    return free
      ? { id: "date", verdict: "yes", quote: free, says: `${free.who} is free on ${dayName(dates[0], day)}` }
      : { id: "date", verdict: "ask", says: `Nobody has mentioned ${dayName(dates[0], day)}` };
  })();

  const place = ((): Check => {
    for (const [who, other] of [[request, answer], [answer, request]]) {
      const note = book.notes.get(who.note);
      const must = note && sentences(note).find((s) => s.who === who.who && MUST.test(plain(s.text)));
      if (!must) continue;
      const wanted = words(MUST.exec(plain(must.text))![1]).filter((w) => !["a", "an", "one", "on", "the", "in"].includes(w));
      const reply = book.by(other.who).findLast((s) => (s.note === other.note || s.day > other.day) && wanted.every((w) => words(s.text).includes(w)));
      if (!reply) return { id: "place", verdict: "ask", quote: must, says: `${who.who} has a condition nobody has answered` };
      if (NONE.test(plain(reply.text))) return { id: "place", verdict: "no", quote: reply, says: `${who.who} needs what ${other.who} does not have` };
      return { id: "place", verdict: "yes", quote: reply, says: `${who.who}’s condition is met` };
    }
    return { id: "place", verdict: "yes", says: "No conditions given" };
  })();

  const open = ((): Check => {
    const over = real && book.closing(answer.who).find((s) => s.day >= answer.day && mentions(s.text, real));
    const back = book.closing(request.who).find((s) => s.day >= request.day && mentions(s.text, request));
    if (back) return { id: "open", verdict: "no", quote: back, says: `${request.who} has taken it back` };
    if (over) return { id: "open", verdict: "no", quote: over, says: `${answer.who} has settled it already` };
    if (day - answer.day > OLD) return { id: "open", verdict: "ask", quote: answer, says: `${answer.who} said this ${ago(day - answer.day)}`, old: true };
    return { id: "open", verdict: "yes", says: "Nobody has taken it yet" };
  })();

  const first = both.find((s) => /\bask me first\b/.test(plain(s.text)));
  const introduction: Check = { id: "introduction", verdict: "ask", quote: first, says: first ? `${first.who} wants to be asked first` : `Neither has agreed to meet` };

  return [asked, date, place, open, introduction];
}
