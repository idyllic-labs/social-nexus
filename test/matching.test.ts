import { expect, test } from "bun:test";
import { Book, check } from "../src/check";
import { parseDay } from "../src/dates";
import { findPhrase, readNote, readSentence, subjectOf, type Note, type Reader } from "../src/read";
import { first, owner, start } from "../src/sample";
import { draft, fate, latest, needsYou, run, type Entry } from "../src/world";

// Days in these tests are days of October, as in the sample.
const at = (day: number, extra: Entry[] = []) => run([...start, ...extra.map((e) => ({ ...e, at: first + e.at, ...(e.type === "note" ? { note: { ...e.note, day: first + e.note.day } } : {}) }) as Entry)], owner, first + day);
const id = (day: string) => { const e = start.find((e) => e.type === "note" && e.note.day === parseDay(day)); return e?.type === "note" ? e.note.id : ""; };
const kai = (w: ReturnType<typeof run>) => w.matches.find((m) => m.request.who === "Kai" && m.answer.note === id("2026-10-23"))!;
const say = (day: number, who: string, text: string): Entry => ({ at: day, type: "note", note: { id: `${who}${day}${text.length}`, day, text: `${who}: ${text}` } });
const book = say(23, "Kai", "I'm booked on the 30th after all.");

test("reads needs, offers and wishes", () => {
  expect(readSentence("We need a musician to play for it.")).toMatchObject({ side: "needs", subject: ["music"], waits: true });
  expect(readSentence("I’d love to play live music for a silent film.")).toMatchObject({ side: "gives", subject: ["music"], waits: true });
  expect(readSentence("I'd love to hear live music.")).toMatchObject({ side: "needs" });
  expect(readSentence("Does anyone have a tall ladder?")).toMatchObject({ side: "needs", subject: ["ladder"] });
  expect(readSentence("I have a van free to borrow.")).toMatchObject({ side: "gives", subject: ["van"], waits: false });
});
test("does not turn a remark or a refusal into a request", () => {
  for (const s of ["I love live music.", "I have forty small bowls waiting.", "We no longer need a van.", "I'm not looking for a kiln.", "We have found a musician.", "I can order soup.", "I need", ""])
    expect(readSentence(s)).toBeNull();
});
test("a question from the owner is not somebody else's wish", () => {
  const n: Note = { id: "x", day: 1, text: "Wren: I'd love to play a film score.\nKai: So would lots of people." };
  expect(readNote(n, owner)).toEqual([]);
});
test("a taught phrase matches whole words, on either side of the subject", () => {
  expect(findPhrase("A hundred bowls", "red")).toBe(-1);
  expect(findPhrase("If you ever need one", "a")).toBe(-1);
  expect(readSentence("Our studio is usually empty.", [{ phrase: "usually empty", means: "gives" }])).toMatchObject({ subject: ["room"] });
  expect(readSentence("If you ever need a kiln, mine is cold.", [{ phrase: "if you ever", means: "gives" }])).toMatchObject({ side: "gives", subject: ["kiln"], waits: false });
  expect(subjectOf("a room to rehearse in")).toEqual(["room"]);
});

test("nothing can answer for three weeks, and near misses say why", () => {
  const w = at(22);
  expect(w.matches.some(needsYou)).toBe(false);
  expect(w.matches.map((m) => [m.request.who, m.answer.who, latest(m).reason])).toEqual([
    ["Bea", "Rae", "Rae only mentions it"],
    ["Kai", "Rae", "Rae only mentions it"],
    ["Pell", "Oskar", "Oskar rules out the 17th"],
    ["Tomas", "Juno", "Juno only mentions it"],
  ]);
});
test("the notice on the 23rd wakes the request from the 2nd", () => {
  const w = at(23), m = kai(w);
  expect(w.matches.filter(needsYou)).toEqual([m]);
  expect(latest(m).checks.map((c) => c.verdict)).toEqual(["yes", "yes", "yes", "yes", "ask"]);
  expect(latest(m).checks[2].quote?.text).toContain("covered outlet beside");
  expect(draft(m)).toContain("Kai, you told me “I'd love to play");
});
test("a changed fact is checked again, and the first look is kept", () => {
  const m = kai(at(23, [book]));
  expect(m.looks.map((l) => l.result)).toEqual(["needs you", "held back"]);
  expect(latest(m).reason).toBe("Kai rules out the 30th");
  expect(latest(m).checks[1].quote?.text).toContain("booked");
});
test("an approval belongs to the evidence it was given on", () => {
  const yes: Entry = { at: 23, type: "decide", match: kai(at(23)).id, answer: "ask" };
  const asked = at(23, [yes]);
  expect(fate(asked, kai(asked).request)).toBe("asked");
  const changed = at(23, [yes, book]);
  expect(kai(changed).looks[0].decision).toBe("ask");
  expect(latest(kai(changed)).decision).toBeUndefined();
  expect(fate(changed, kai(changed).request)).toBe("waiting");
});
test("the latest word wins, whichever side of the notice it came on", () => {
  const sooner = kai(at(23, [say(20, "Kai", "I'm booked on the 30th after all.")]));
  expect(sooner.looks.map((l) => l.result)).toEqual(["held back"]);
  const freed = kai(at(25, [book, say(25, "Kai", "I'm free on the 30th again.")]));
  expect(freed.looks.map((l) => l.result)).toEqual(["needs you", "held back", "needs you"]);
});
test("a missing outlet and a filled place both hold it back", () => {
  expect(latest(kai(at(24, [say(24, "Rae", "The roof is off, so there is no covered outlet.")]))).reason).toContain("does not have");
  expect(latest(kai(at(24, [say(24, "Rae", "We have found a musician.")]))).reason).toBe("Rae has settled it already");
});
test("teaching a phrase rereads the past, and going back forgets it", () => {
  const rule: Entry = { at: 23, type: "rule", rule: { phrase: "if you ever need", means: "gives" } };
  const found = at(23, [rule]).matches.filter((m) => "rule" in m.answer);
  expect(found.map((m) => [m.request.who, m.answer.who])).toEqual([["Juno", "Bea"], ["Kai", "Ines"]]);
  expect(found.every(needsYou)).toBe(true);
  expect(latest(found[1]).checks.find((c) => c.id === "open")).toMatchObject({ verdict: "ask", says: "Ines said this six months ago" });
  expect(draft(found[1])).toStartWith("Ines, you once told me");
  expect(at(22, [rule]).matches.some((m) => "rule" in m.answer)).toBe(false);
});
test("a complaint can be taught as a need, and finds an offer that arrived first or later", () => {
  const w = at(23, [{ at: 23, type: "rule", rule: { phrase: "I can never find", means: "needs" } }]);
  expect(w.matches.find((m) => m.request.who === "Pell" && m.answer.who === "Oskar" && needsYou(m))?.answer.note).toBe(id("2026-10-18"));
});
test("a request a visitor writes waits, then matches either kind of answer", () => {
  const ask = say(3, "Sol", "I'm looking for a telescope.");
  const w = at(10, [ask]);
  expect(fate(w, w.items.find((i) => i.who === "Sol")!)).toBe("waiting");
  expect(at(12, [ask, say(12, "Bea", "We have a telescope free to borrow.")]).matches.find((m) => m.request.who === "Sol" && needsYou(m))).toBeDefined();
  expect(at(12, [ask, say(12, "Sol", "I have a telescope free to borrow.")]).matches.some((m) => m.request.who === "Sol")).toBe(false);
});
test("a dated request lapses, and a request can be taken back", () => {
  const pell = (w: ReturnType<typeof run>) => fate(w, w.items.find((i) => i.note === id("2026-10-01"))!);
  expect(pell(at(17))).toBe("waiting");
  expect(pell(at(18))).toBe("too late");
  expect(pell(at(6, [say(5, "Pell", "I no longer need a van.")]))).toBe("closed");
  expect(at(20, [say(20, "Ines", "I can lend a van.")]).matches.some((m) => m.answer.who === "Ines")).toBe(false);
});
test("silence about a date is a question, and 'free cake' is not an answer", () => {
  const notes: Note[] = [{ id: "a", day: 1, text: "Sol: I need a ladder on the 9th." }, { id: "b", day: 2, text: "Bea: I can lend a ladder." }, { id: "c", day: 3, text: "Bea: Free cake on the 9th." }];
  const [r, a] = notes.flatMap((n) => readNote(n, owner));
  expect(check(r, a, new Book(notes), 3)[1].verdict).toBe("ask");
});
test("the same log always gives the same world", () => {
  expect(at(23, [book])).toEqual(at(23, [book]));
});
test("a better reader can be plugged in, and everything else stays the same", () => {
  const note = say(3, "Sol", "Thirty chairs short for Sunday, any leads welcome.");
  const read: Reader = (text, rules) => (text.startsWith("Thirty chairs") ? { side: "needs", subject: ["chair"], waits: true } : readSentence(text, rules));
  const log = [...start, { ...note, at: first + 3 } as Entry];
  expect(run(log, owner, first + 9).items.some((i) => i.who === "Sol")).toBe(false);
  expect(run(log, owner, first + 9, read).items.some((i) => i.who === "Sol")).toBe(true);
});
test("a match ends when its day goes by, and is not reopened after that", () => {
  expect(kai(at(30)).looks).toHaveLength(1);
  const m = kai(at(150, [say(150, "Oskar", "The clocks have stopped again.")]));
  expect(m.looks.map((l) => l.reason)).toEqual([undefined, "30 October has gone"]);
  const rule: Entry = { at: 23, type: "rule", rule: { phrase: "if you ever need", means: "gives" } };
  expect(at(90, [rule, say(90, "Bea", "The kiln is red today.")]).matches.filter((m) => "rule" in m.answer && m.looks.length > 1)).toEqual([]);
});
test("somebody who only mentioned the subject is looked at once", () => {
  expect(at(23, [book]).matches.filter((m) => !("side" in m.answer)).map((m) => m.looks.length)).toEqual([1, 1, 1]);
});
