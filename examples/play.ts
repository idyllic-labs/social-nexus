/* Three weeks in Wren's notebook, played in the terminal.
   space pause   left and right a day   t teach a phrase   b book Kai   r start again   q quit */
import { isoDay, weekday } from "../src/dates";
import { first, owner, start } from "../src/sample";
import { fate, latest, needsYou, run, type Entry } from "../src/world";

const tty = !!process.stdout.isTTY && !!process.stdin.isTTY;
const colour = process.env.FORCE_COLOR || (tty && !process.env.NO_COLOR);
const c = (code: string, s: string) => (colour ? `\x1b[${code}m${s}\x1b[0m` : s);
const blue = (s: string) => c("38;5;111", s), amber = (s: string) => c("38;5;221", s), pink = (s: string) => c("38;5;217", s), dim = (s: string) => c("2", s), bold = (s: string) => c("1", s);

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
let day = 2, playing = true, frame = 0, extra: Entry[] = [];
const world = () => run([...start, ...extra], owner, first + day);

function draw() {
  const w = world(), today = w.matches.filter((m) => latest(m).at === w.day), W = 44, from = first - 14;
  const x = (d: number) => Math.max(0, Math.min(W - 1, Math.round(((d - from) / (first + 30 - from)) * (W - 1))));
  const lines = [bold(`${weekday(w.day)} ${isoDay(w.day)}`), ""];
  for (const r of w.items.filter((i) => i.waits && !w.matches.some((m) => "id" in m.answer && m.answer.id === i.id && latest(m).result === "needs you"))) {
    const f = fate(w, r), mine = w.matches.filter((m) => m.request.id === r.id), hum = mine.some((m) => latest(m).at === w.day) && playing;
    const cells = Array.from({ length: W }, (_, i) => {
      if (i === x(r.day)) return f === "needs you" ? amber("●") : f === "too late" ? dim("○") : "●";
      const hit = mine.find((m) => x(latest(m).at) === i && latest(m).at > r.day);
      if (hit) return latest(hit).result === "needs you" ? amber("●") : pink("×");
      if (i < x(r.day) || i > x(w.day)) return dim("·");
      return f === "needs you" ? amber(hum && (i + frame) % 4 < 2 ? "~" : "━") : f === "too late" ? dim("─") : hum && (i + frame) % 4 < 2 ? "~" : "─";
    });
    lines.push(`${r.who.padEnd(6)} ${cells.join("")} ${f === "needs you" ? amber("needs you") : dim(f === "waiting" ? r.day === w.day ? "today" : `${w.day - r.day} ${w.day - r.day === 1 ? "day" : "days"}` : f)}`);
    lines.push(dim(`       ${cut(r.text, W + 12)}`));
  }
  lines.push("");
  const note = w.notes.findLast((n) => n.day === w.day);
  lines.push(note ? `${dim(note.where ?? "a note")}  ${cut(note.text.split("\n").at(-1)!, 50)}` : "");
  for (const m of today.slice(0, 3)) lines.push(latest(m).result === "needs you" ? amber(`  ${m.request.who} and ${m.answer.who}. This one needs you.`) : pink(`  ${m.request.who}: held back. ${latest(m).reason}.`));
  if (w.rules.length) lines.push(blue(`  It now counts “${w.rules[0].phrase}” as an offer, in old notes too.`));
  return lines;
}
if (!tty) {
  // Without a terminal, print the days that matter and stop.
  for (const d of [2, 9, 23]) { day = d; playing = false; console.log(draw().join("\n") + "\n"); }
  extra = [{ at: first + 23, type: "rule", rule: { phrase: "if you ever need", means: "gives" } }];
  console.log(draw().join("\n"));
} else {
  const paint = () => process.stdout.write("\x1b[H\x1b[J" + [...draw(), "", dim(`${playing ? "space pause" : "space play "}   ← → a day   t teach “if you ever need”   b book Kai   r again   q quit`)].join("\n"));
  const quit = () => { process.stdout.write("\x1b[?25h\x1b[?1049l"); process.exit(0); };
  process.stdout.write("\x1b[?1049h\x1b[?25l");
  process.on("SIGINT", quit); process.on("SIGTERM", quit); process.stdout.on("resize", paint);
  process.stdin.setRawMode(true).resume().setEncoding("utf8").on("data", (key) => {
    const k = String(key);
    if (k === "q" || k === "\x03" || k === "\x1b") quit();
    if (k === " ") playing = !playing;
    if (k === "\x1b[C") { playing = false; day = Math.min(30, day + 1); }
    if (k === "\x1b[D") { playing = false; day = Math.max(1, day - 1); }
    if (k === "r") { day = 2; playing = true; extra = []; }
    if (k === "t" && !extra.some((e) => e.type === "rule")) extra = [...extra, { at: first + day, type: "rule", rule: { phrase: "if you ever need", means: "gives" } }];
    if (k === "b") extra = [...extra, { at: first + day, type: "note", note: { id: `booked${extra.length}`, day: first + day, text: "Kai: I'm booked on the 30th after all." } }];
    paint();
  });
  let hold = 0;
  setInterval(() => {
    frame++;
    if (playing && --hold <= 0) {
      if (world().matches.some(needsYou) || day >= 30) playing = false;
      else { day++; const w = world(); hold = w.matches.some((m) => latest(m).at === w.day) ? 18 : w.notes.some((n) => n.day === w.day) ? 6 : 2; }
    }
    if (playing) paint();
  }, 110);
  paint();
}
