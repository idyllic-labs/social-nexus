import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { datesIn, dayName, isoDay, parseDay } from "../src/dates";
import { NotesError, parseNotes } from "../src/notes";
import { report } from "../src/report";
import { owner, text } from "../src/sample";
import { fate, latest, needsYou, run } from "../src/world";

const day = (s: string) => parseDay(s)!;
const names = (text: string, said: string) => datesIn(text, day(said)).map(isoDay);

test("dates are read from the day they were said", () => {
  expect(names("I'm free on the 30th.", "2026-10-14")).toEqual(["2026-10-30"]);
  expect(names("I'm free on the 3rd.", "2026-12-28")).toEqual(["2027-01-03"]);
  expect(names("I need it by the 31st.", "2026-11-02")).toEqual(["2026-12-31"]);
  expect(names("On Friday, or on 2 November.", "2026-10-30")).toEqual(["2026-11-02", "2026-11-06"]);
  expect(names("December 17th works, tomorrow does not.", "2026-10-14")).toEqual(["2026-12-17", "2026-10-15"]);
  expect(names("Our studio is usually empty on Sundays, on the third floor.", "2026-10-14")).toEqual([]);
  expect(names("Closed on 30 February.", "2026-10-14")).toEqual([]);
  expect(dayName(day("2026-09-30"), day("2026-10-02"))).toBe("30 September");
});
test("a real date is required, and mistakes name their line", () => {
  expect(parseDay("2026-02-30")).toBeNull();
  const line = (text: string) => { try { parseNotes(text); return 0; } catch (e) { return (e as NotesError).line; } };
  expect(line("2026-10-02 Kai: Hello.\n2026-13-02 Kai: Hello.")).toBe(2);
  expect(line("Kai: Hello.")).toBe(1);
  expect(line("2026-10-02 hello")).toBe(1);
  expect(line("  Kai: Hello.")).toBe(1);
  expect(line("2026-10-02 Kai: Hello.\n  hello")).toBe(2);
  expect(line('2026-10-02 > teach "ab" as an offer')).toBe(1);
  expect(line("2026-10-02 > dance")).toBe(1);
  expect(line("# a comment\r\n\r\n2026-10-02 Kai: Hello.\r\n")).toBe(0);
});
test("taught phrases and decisions are lines in the same file", () => {
  const taught = text + '2026-10-23 > teach "if you ever need" as an offer\n2026-10-23 > write Kai, Ines\n2026-10-23 > leave Kai, Rae\n';
  const w = run(parseNotes(taught), owner, day("2026-10-23"));
  expect(w.matches.filter(needsYou).map((m) => [m.request.who, m.answer.who])).toEqual([["Juno", "Bea"]]);
  expect(w.matches.filter((m) => latest(m).decision).map((m) => latest(m).decision)).toEqual(["leave", "ask"]);
  expect(run(parseNotes(taught), owner, day("2026-10-22")).rules).toEqual([]);
});
test("notes written out of order are still read in order of date", () => {
  const lines = "2026-10-05 Bea: I have a ladder free to borrow.\n2026-10-01 Sol: I need a ladder.\n";
  expect(run(parseNotes(lines), "Me", day("2026-10-02")).matches).toEqual([]);
  expect(run(parseNotes(lines), "Me", day("2026-10-05")).matches).toHaveLength(1);
});
test("a request that names a month ends when that day has gone", () => {
  const w = run(parseNotes("2026-10-01 Sol: I need a ladder on 3 November."), "Me", day("2026-11-04"));
  expect(fate(w, w.items[0])).toBe("too late");
  expect(report(w)).toContain("its date went by");
});
test("the report fits its width and has no colour codes unless asked", () => {
  const w = run(parseNotes(text), owner, day("2026-10-23"));
  expect(report(w, { width: 72 }).split("\n").every((l) => l.length <= 72)).toBe(true);
  expect(report(w)).not.toContain("\x1b");
  expect(report(w, { colour: true })).toContain("\x1b[");
});
test("the command works on a file, and fails with a reason", async () => {
  const dir = mkdtempSync(join(tmpdir(), "social-nexus-")), good = join(dir, "good.txt"), bad = join(dir, "bad.txt");
  writeFileSync(good, "2026-10-01 Sol: I need a ladder.\n2026-10-03 Bea: I have a ladder free to borrow.\n");
  writeFileSync(bad, "2026-10-01 Sol: I need a ladder.\nyesterday Bea: Hello.\n");
  const cli = async (...args: string[]) => { const p = Bun.spawn(["bun", "src/cli.ts", ...args], { cwd: join(import.meta.dir, ".."), stdout: "pipe", stderr: "pipe" }); return { out: await new Response(p.stdout).text(), err: await new Response(p.stderr).text(), code: await p.exited }; };
  expect((await cli(good)).out).toContain("Needs you (1)");
  expect((await cli(good, "--as-of", "2026-10-02")).out).toContain("Nothing today.");
  expect(JSON.parse((await cli(good, "--json")).out).requests[0]).toMatchObject({ who: "Sol", day: "2026-10-01", fate: "needs you" });
  expect(await cli(bad)).toMatchObject({ code: 1, err: expect.stringContaining("line 2") });
  expect(await cli(join(dir, "none.txt"))).toMatchObject({ code: 1, err: expect.stringContaining("no file") });
  expect(await cli(good, "--as-of", "soon")).toMatchObject({ code: 1 });
  expect((await cli()).code).toBe(1);
});
test("checking only the people who spoke gives the same result as checking everybody", () => {
  // A lesson that matches nothing forces a complete recheck.
  let seed = 7;
  const pick = <T,>(a: T[]) => a[(seed = (seed * 48271) % 2147483647) % a.length];
  const who = ["Ada", "Ben", "Cy", "Di", "Eve"], what = ["ladder", "kiln", "van", "tent"];
  const lines = [(x: string) => `I need a ${x}.`, (x: string) => `I need a ${x} on the ${pick([5, 12, 20])}th.`, (x: string) => `I have a ${x} free to borrow.`, (x: string) => `We no longer need a ${x}.`, (x: string) => `I saw a ${x} today.`, () => `I'm away on the ${pick([5, 12, 20])}th.`, () => `I'm free on the ${pick([5, 12, 20])}th.`, (x: string) => `Ask me first. I'd love to borrow a ${x}.`];
  const log = Array.from({ length: 160 }, (_, i) => ({ at: day("2026-10-01") + Math.floor(i / 4), type: "note" as const, note: { id: `r${i}`, day: day("2026-10-01") + Math.floor(i / 4), text: `${pick(who)}: ${pick(lines)(pick(what))}` } }));
  const slow = log.flatMap((e) => [e, { at: e.at, type: "rule" as const, rule: { phrase: "nobody says this", means: "gives" as const } }]);
  const end = day("2026-11-20"), short = (entries: typeof slow) => run(entries, "Me", end).matches.map((m) => [m.id, m.looks.map((l) => [l.at, l.result, l.reason])]);
  expect(short(log).length).toBeGreaterThan(40);
  expect(short(log)).toEqual(short(slow));
});
test("a request that ended no longer needs anybody", () => {
  const end = (lines: string, on: string) => { const w = run(parseNotes(lines), "Me", day(on)); return [w.matches.filter(needsYou).length, latest(w.matches[0]).reason, fate(w, w.items[0])]; };
  expect(end("2026-10-01 Pell: I need a van.\n2026-10-02 Bea: I can lend a van.\n2026-10-03 Pell: I no longer need a van.", "2026-10-03")).toEqual([0, "Pell has taken it back", "closed"]);
  expect(end("2026-10-01 Sol: I need a ladder on the 9th.\n2026-10-02 Bea: I can lend a ladder.", "2026-10-20")).toEqual([0, "The 9th has gone", "too late"]);
});
test("a condition can be refused as well as met", () => {
  const w = run(parseNotes("2026-10-01 Sol: I need a room. It has to be on a Sunday.\n2026-10-02 Bea: I have a room free to borrow. We can't do Sunday."), "Me", day("2026-10-02"));
  expect(latest(w.matches[0]).reason).toContain("does not have");
});
test("a decision about nothing is reported, and a place is not taken for a name", () => {
  expect(report(run(parseNotes("2026-10-01 Sol: Hello.\n2026-10-02 > write Sol, Bea"), "Me", day("2026-10-02")))).toContain("Not used (1)");
  expect(() => parseNotes("2026-10-01 Sol (at the pub): Hello.")).toThrow("A place goes in brackets before the name.");
});
