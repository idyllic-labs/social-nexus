/* Only what happened is stored. What it means on a given day is worked out from
   the start each time, so a new lesson can change the meaning of an old note. */
import { Book, check, datesOf, type Check } from "./check";
import { closes, mentions, readNote, sentences, words, type Item, type Note, type Reader, type Rule, type Sentence } from "./read";

/** One thing that happened. The list of these is the whole of the stored state. */
export type Entry = { at: number } & (
  | { type: "note"; note: Note }
  | { type: "rule"; rule: Rule }
  /** `match` is an id, or the names of the two people. */
  | { type: "decide"; match: string | [string, string]; answer: "ask" | "leave" }
);
/** One pass of the checks. A decision belongs to the look it was made on. */
export type Look = { at: number; because: string; checks: Check[]; result: "needs you" | "held back"; reason?: string; decision?: "ask" | "leave" };
export type Match = { id: string; request: Item; answer: Item | Sentence; looks: Look[] };
export type World = { day: number; notes: Note[]; rules: Rule[]; items: Item[]; matches: Match[]; book: Book; /** Decisions about a match that was not waiting for one. */ ignored: Entry[] };

export const latest = (m: Match) => m.looks[m.looks.length - 1];
export const needsYou = (m: Match) => latest(m).result === "needs you" && !latest(m).decision;

/** Replays the log up to a day. `owner` keeps the notes; her own lines are never
    read as a request. */
export function run(log: Entry[], owner: string, day: number, read?: Reader): World {
  const w: World = { day, notes: [], rules: [], items: [], matches: [], book: new Book(), ignored: [] };
  // Array sort is stable, so entries on one day keep the order they were added in.
  const past = log.filter((e) => e.at <= day).sort((a, b) => a.at - b.at);
  let index = indexOf(w, owner, read);
  for (const e of past) {
    if (e.type === "decide") {
      const m = w.matches.findLast((m) => needsYou(m) && (typeof e.match === "string" ? m.id === e.match : e.match.includes(m.request.who) && e.match.includes(m.answer.who)));
      if (m) latest(m).decision = e.answer; else w.ignored.push(e);
      continue;
    }
    if (e.type === "note") {
      w.notes.push(e.note);
      addTo(index, e.note, owner, w.rules, read);
    } else {
      // A new lesson changes how every old note reads, so read them all again.
      w.rules = [...w.rules, e.rule];
      index = indexOf(w, owner, read);
    }
    w.items = index.items;
    w.book = index.book;
    const spoke = e.type === "note" ? new Set(sentences(e.note).map((s) => s.who).filter((n) => n !== owner)) : null;
    look(w, index, e.at, e.type === "rule" ? `the phrase “${e.rule.phrase}”` : `a note from ${[...spoke!][0] ?? owner}`, spoke);
  }
  // A match nobody acted on ends when its day goes by.
  for (const m of w.matches.filter(needsYou)) {
    const checks = check(m.request, m.answer, w.book, day), date = checks.find((c) => c.gone);
    if (date) m.looks.push({ at: day, because: "the date going by", checks, result: "held back", reason: date.says });
  }
  return w;
}

/* Every sentence and every request, by the words in them. */
type Index = { book: Book; items: Item[]; about: Map<string, Item[]>; said: Map<string, Sentence[]> };
const push = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
function addTo(x: Index, note: Note, owner: string, rules: Rule[], read?: Reader) {
  x.book.add(note);
  for (const i of readNote(note, owner, rules, read)) { x.items.push(i); for (const k of new Set(i.subject)) push(x.about, k, i); }
  for (const s of sentences(note)) if (s.who !== owner && !closes(s.text)) for (const k of new Set(words(s.text))) push(x.said, k, s);
}
function indexOf(w: World, owner: string, read?: Reader): Index {
  const x: Index = { book: new Book(), items: [], about: new Map(), said: new Map() };
  for (const n of w.notes) addTo(x, n, owner, w.rules, read);
  return x;
}

/** Checks each pair that is new, or whose people have said something since. */
function look(w: World, x: Index, at: number, because: string, spoke: Set<string> | null) {
  const seen = new Set<string>(), known = new Map(w.matches.map((m) => [m.id, m])), open = new Map<Item, boolean>();
  const isOpen = (r: Item) => { let o = open.get(r); if (o === undefined) open.set(r, (o = ["waiting", "needs you"].includes(fate(w, r, at)))); return o; };
  for (const [request, answer] of pairs(x)) {
    const id = `${request.id} + ${"id" in answer ? answer.id : `${answer.note}/mention`}`;
    if (seen.has(id)) continue;
    seen.add(id);
    let m = known.get(id);
    // A passing mention was never an answer, and later notes cannot make it one.
    if (m && !("side" in answer)) continue;
    if (m && spoke && !spoke.has(request.who) && !spoke.has(answer.who)) continue;
    if (!m && !isOpen(request)) continue;
    const checks = check(request, answer, w.book, at);
    // A match already looked at needs new evidence. A date going by is not evidence.
    if (m && (checks.some((c) => c.gone) || evidence(latest(m).checks) === evidence(checks))) continue;
    if (!m) w.matches.push((m = { id, request, answer, looks: [] }));
    Object.assign(m, { request, answer });
    const no = checks.find((c) => c.verdict === "no");
    m.looks.push({ at, because, checks, result: no ? "held back" : "needs you", reason: no?.says });
  }
}
const evidence = (checks: Check[]) => JSON.stringify(checks.map((c) => [c.id, c.old ? "yes" : c.verdict, c.old ? undefined : c.quote?.text]));

/** Opposite sides of the same subject, said by different people. */
function* pairs(x: Index): Generator<[Item, Item | Sentence]> {
  for (const r of x.items) {
    if (!r.waits) continue;
    const head = r.subject[r.subject.length - 1], same = new Set<Item>(x.about.get(head));
    for (const k of r.subject) for (const a of x.about.get(k) ?? []) if (a.subject[a.subject.length - 1] === k) same.add(a);
    for (const a of same) {
      if (a.who === r.who || a.side === r.side) continue;
      // When both people are asking, the one who asked first owns the match.
      if (a.waits && (a.day < r.day || (a.day === r.day && a.id < r.id))) continue;
      yield [r, a];
    }
    for (const s of x.said.get(head) ?? [])
      if (s.day > r.day && s.who !== r.who && ![...same].some((i) => i.note === s.note && i.who === s.who)) yield [r, s];
  }
}

export type Fate = "waiting" | "needs you" | "asked" | "closed" | "too late";
/** What has become of one request by the given day. */
export function fate(w: World, r: Item, day = w.day): Fate {
  const mine = w.matches.filter((m) => m.request.id === r.id || ("id" in m.answer && m.answer.id === r.id));
  if (mine.some((m) => latest(m).decision === "ask")) return "asked";
  if (closed(w, r)) return "closed";
  const dates = datesOf(r, w.book);
  if (dates.length && dates.every((d) => d < day)) return "too late";
  return mine.some(needsYou) ? "needs you" : "waiting";
}
const closed = (w: World, r: Item) => w.book.closing(r.who).some((s) => s.day >= r.day && mentions(s.text, r));

/** A private message to look over. Nothing here can send it. */
export function draft(m: Match): string {
  const { request: r, answer: a } = m;
  if ("rule" in a && a.rule)
    return `${a.who}, you once told me “${a.text}” Does that still stand? I know someone who is looking. I have not mentioned you.`;
  const first = latest(m).checks.find((c) => c.id === "introduction")?.quote?.who ?? r.who;
  const [me, them] = first === a.who ? [a, r] : [r, a];
  const date = latest(m).checks.find((c) => c.id === "date" && c.verdict === "ask") ? " I do not know if the date suits you." : "";
  return `${me.who}, you told me “${me.text}” ${them.who} says “${them.text}”${date} Shall I introduce you? I have not passed on your number.`;
}
