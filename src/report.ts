/* Prints what is open, what woke and what was held back, with the sentences. */
import type { Check } from "./check";
import { dayName, isoDay, weekday } from "./dates";
import type { Item } from "./read";
import { draft, fate, latest, needsYou, type Match, type World } from "./world";

export type ReportOptions = { /** Use terminal colours. */ colour?: boolean; /** Line width. */ width?: number; /** Show all five checks for refusals too. */ why?: boolean };

const label: Record<Check["id"], string> = { asked: "other side", date: "date", place: "conditions", open: "still open", introduction: "introduction" };
const mark = { yes: "yes", no: "no ", ask: "ask" };

export function report(w: World, { colour = false, width = 80, why = false }: ReportOptions = {}): string {
  const paint = (code: string) => (s: string) => (colour ? `\x1b[${code}m${s}\x1b[0m` : s);
  const bold = paint("1"), dim = paint("2"), hue = { yes: paint("38;5;152"), no: paint("38;5;217"), ask: paint("38;5;221") };
  const out: string[] = [];
  const wrap = (first: string, rest: string, text: string, style = (s: string) => s) => {
    const room = Math.max(24, width - first.length), lines: string[] = [""];
    for (const word of text.split(" ")) { const at = lines.length - 1; if (lines[at] && lines[at].length + word.length >= room) lines.push(word); else lines[at] += (lines[at] ? " " : "") + word; }
    lines.forEach((l, i) => out.push((i ? rest : first) + style(l)));
  };
  const quote = (s: { who: string; day: number; text: string }) => { const head = `  ${s.who}, ${s.day === w.day ? "today" : dayName(s.day, w.day)}`.padEnd(23) + " "; wrap(head, " ".repeat(24), s.text); };
  const checks = (m: Match, all: boolean) => {
    for (const c of latest(m).checks) {
      if (!all && c.verdict !== "no") continue;
      const at = out.length;
      wrap(`    ${mark[c.verdict]}  ${label[c.id].padEnd(14)}`, " ".repeat(23), c.says);
      out[at] = out[at].replace(mark[c.verdict], hue[c.verdict](mark[c.verdict]));
      if (c.quote && c.quote.text !== m.request.text && c.quote.text !== m.answer.text) wrap(" ".repeat(23), " ".repeat(23), `“${c.quote.text}”`, dim);
    }
  };
  const section = (title: string, count: number) => { out.push("", bold(count ? `${title} (${count})` : title)); };

  out.push(`${weekday(w.day)}, ${isoDay(w.day)}. ${w.notes.length} notes${w.rules.length ? `, ${w.rules.length} taught ${w.rules.length === 1 ? "phrase" : "phrases"}` : ""}.`);

  const ready = w.matches.filter(needsYou);
  section("Needs you", ready.length);
  if (!ready.length) out.push("  Nothing today.");
  ready.forEach((m, i) => { if (i) out.push(""); quote(m.request); quote(m.answer); checks(m, true); out.push(""); wrap("  Draft: ", " ".repeat(9), draft(m), dim); });

  const held = w.matches.filter((m) => latest(m).result === "held back");
  if (held.length) section("Held back", held.length);
  held.forEach((m, i) => { if (i && why) out.push(""); quote(m.request); quote(m.answer); checks(m, why); });

  const open = w.items.filter((i) => i.waits), state = (i: Item) => fate(w, i);
  const waiting = open.filter((i) => state(i) === "waiting");
  section("Still open", waiting.length);
  if (!waiting.length) out.push("  Nobody is waiting.");
  for (const i of waiting) { quote(i); const days = w.day - i.day; out.push(dim(`${" ".repeat(24)}${days === 0 ? "asked today" : `${days} ${days === 1 ? "day" : "days"}`}, listening for “${i.subject.join(" ")}”`)); }

  const over = open.filter((i) => ["asked", "closed", "too late"].includes(state(i)));
  if (over.length) section("Finished", over.length);
  for (const i of over) { const f = state(i); quote(i); out.push(dim(" ".repeat(24) + { asked: "a message was written", closed: "taken back", "too late": "its date went by" }[f as "asked"])); }
  if (w.ignored.length) section("Not used", w.ignored.length);
  for (const e of w.ignored) if (e.type === "decide") wrap("  ", "  ", `The line about ${typeof e.match === "string" ? e.match : e.match.join(" and ")} on ${isoDay(e.at)}. No match between them needed you that day.`);
  return out.join("\n");
}
