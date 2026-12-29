/* Draws the pictures in the README from the program itself, so the words, the
   dates and the results in them are the ones it gives.   bun run pictures */
import { latest, needsYou, readNote, run, type Check, type Item, type Note } from "social-nexus";
import { first, owner, start } from "../src/sample";

const INK = { ground: "#0f1012", panel: "#17181c", line: "#4a4e59", text: "#f1efe8", body: "#b4b8c1", blue: "#8fb8ff", ice: "#a8e2f0", pink: "#ffaab3", amber: "#ffcf70", violet: "#b9a4ff" };
const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const text = (x: number, y: number, s: string, fill = INK.text, more = "") => `<text x="${x}" y="${y}" fill="${fill}"${more}>${safe(s)}</text>`;
const bold = ` font-weight="700"`, right = ` text-anchor="end"`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const cross = (x: number, y: number) => `<path d="M${x - 7} ${y - 7}l14 14m0-14l-14 14" stroke="${INK.pink}" stroke-width="4" stroke-linecap="round"/>`;
const wrap = (s: string, wide: number) => s.split(" ").reduce<string[]>((r, w) => (`${r.at(-1)}${w}`.length <= wide ? [...r.slice(0, -1), `${r.at(-1)}${w} `] : [...r, `${w} `]), [""]).map((l) => l.trim());
const save = (name: string, w: number, h: number, about: string, body: string[], size = 20) => Bun.write(new URL(name, import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="${FONT}" font-size="${size}" role="img"><title>${safe(about)}</title>\n<rect width="${w}" height="${h}" rx="20" fill="${INK.ground}"/>\n${body.join("\n")}\n</svg>\n`);
const on = (day: number) => (day > first ? `${day - first} October` : "6 May");
const quoted = (s: string) => `“${s.replace(/'/g, "’")}”`;

const world = run(start, owner, first + 23), match = world.matches.filter(needsYou)[0], { request, answer } = match;
const miss = world.matches.find((m) => m.request.id === request.id && m !== match)!;
const names: Record<Check["id"], string> = { asked: "Other side", date: "Date", place: "Conditions", open: "Still open", introduction: "Introduction" };

/** One request waits, a later note meets it, and the five checks say why. */
async function drawMatch(name: string, W: number) {
  const out: string[] = [], pad = W > 600 ? 44 : 24, wide = Math.floor((W - pad * 2) / 12.05), x = (d: number) => Math.round(pad + 12 + ((d - request.day) / (answer.day - request.day)) * (W - pad * 2 - 24));
  let y = 54;
  out.push(text(pad, y, `${request.who}, ${on(request.day)}`, INK.amber, bold));
  for (const l of wrap(quoted(request.text), wide)) out.push(text(pad, (y += 30), l));
  y += 44;
  out.push(`<path d="M${x(request.day)} ${y}H${x(answer.day)}" stroke="${INK.amber}" stroke-width="5" stroke-linecap="round"/>`);
  for (let d = request.day + 1; d < answer.day; d++) if (d !== miss.answer.day) out.push(dot(x(d), y, 2.5, INK.ground));
  out.push(dot(x(miss.answer.day), y, 14, INK.ground), cross(x(miss.answer.day), y), dot(x(request.day), y, 12, INK.amber), dot(x(answer.day), y, 12, INK.amber));
  const why = `${on(miss.answer.day)}: ${latest(miss).reason!.replace("it", "music")}`;
  y += 38; for (const l of wrap(why, wide)) { out.push(W > 600 ? text(x(miss.answer.day) - 8, y, l, INK.pink) : text(pad, y, l, INK.pink)); y += 28; }
  y += 22; out.push(text(W - pad, y, `${answer.who}, ${on(answer.day)}`, INK.amber, bold + right));
  for (const l of wrap(quoted(answer.text), wide)) out.push(text(W - pad, (y += 30), l, INK.text, right));
  y += 34;
  const top = y, rows: string[] = [], col = W > 600 ? pad + 220 : pad + 34;
  y += 44; rows.push(text(pad, y, "Why it matched", INK.text, bold));
  for (const c of latest(match).checks) {
    y += W > 600 ? 40 : 42;
    rows.push(c.verdict === "ask" ? `<circle cx="${pad + 8}" cy="${y - 7}" r="6.5" fill="none" stroke="${INK.amber}" stroke-width="3"/>` : dot(pad + 8, y - 7, 8, INK.ice), text(pad + 34, y, names[c.id], c.verdict === "ask" ? INK.amber : INK.ice));
    const said = c.quote && c.quote.text !== answer.text ? quoted(c.quote.text) : c.says;
    wrap(said, Math.floor((W - pad - col) / 12.05)).forEach((l, i) => { if (W < 600 || i) y += 28; rows.push(text(col, y, l)); });
  }
  y += W > 600 ? 48 : 46;
  for (const l of wrap("Four are settled. The last one is left to a person.", wide)) { rows.push(text(pad, y, l, INK.body)); y += 28; }
  out.push(`<rect x="${pad - 24 || 0}" y="${top}" width="${W - (pad - 24) * 2}" height="${y - top}" rx="16" fill="${INK.panel}"/>`, ...rows);
  await save(name, W, y + (W > 600 ? 20 : 0), `Kai asks on 2 October. A note on the 9th only mentions music and is turned away. Rae’s note on the 23rd matches, with five checks and the sentences behind them.`, out);
}
await drawMatch("match.svg", 880);
await drawMatch("match-narrow.svg", 440);

/** The same file read twice, before and after a lesson. */
async function drawReplay(name: string, W: number) {
  const phrase = "if you ever need", note = (d: number, who: string) => world.notes.find((n) => n.day === first + d && n.text.includes(`${who}:`))!;
  const kept: [Note, string][] = [[world.notes[0], "Ines"], [note(2, "Kai"), "Kai"], [note(19, "Kai"), "Kai"], [note(23, "Rae"), "Rae"]];
  const read = (rules: { phrase: string; means: "gives" }[]) => kept.map(([n, who]) => readNote(n, owner, rules).find((i) => i.who === who));
  const passes = [read([]), read([{ phrase, means: "gives" }])], line = kept.map(([, who], i) => `${who}: ${passes[1][i]!.text}`);
  const out: string[] = [], small = W < 600, pad = small ? 24 : 44, wide = small ? 32 : 33;
  const label = (i?: Item) => (i ? `${i.side} ${i.subject.join(" ")}` : "nothing"), tint = (i?: Item) => (!i ? INK.pink : i.rule ? INK.violet : i.side === "gives" ? INK.blue : INK.ice);
  const links = (p: (Item | undefined)[]) => p.flatMap((a, i) => p.flatMap((b, j) => (a && b && j > i && a.side !== b.side && a.who !== b.who && a.subject.at(-1) === b.subject.at(-1) ? [[i, j]] : [])));
  const at: number[] = [];
  let y = 54;
  const columns = small ? [44, 250] : [478, 668];
  if (!small) out.push(text(pad, y, "The file", INK.text, bold), text(columns[0], y, "First", INK.text, bold), text(columns[1], y, "After the", INK.text, bold), text(columns[1], y + 26, "lesson", INK.text, bold));
  else out.push(text(pad, y, "The file, read twice", INK.text, bold));
  y += small ? 16 : 34;
  line.forEach((l, i) => {
    y += 40; out.push(text(pad, y, on(kept[i][0].day), INK.body)); const from = y;
    for (const part of wrap(l.replace(/'/g, "’"), wide)) out.push(text(pad, (y += 28), part));
    if (small) y += 32;
    at[i] = small ? y - 7 : (from + y) / 2 - 7;
    passes.forEach((p, k) => out.push(text(columns[k], at[i] + 7, label(p[i]), tint(p[i]))));
  });
  y += 46; out.push(text(pad, y, "23 October", INK.body)); for (const part of wrap(`> teach “${phrase}” as an offer`, wide)) out.push(text(pad, (y += 28), part, INK.violet));
  if (!small) passes.forEach((p, k) => links(p).forEach(([a, b], n) => { const x = columns[k] + 142, out2 = 26 + n * 14; out.push(`<path d="M${x} ${at[a]}h${out2 - 12}q12 0 12 12V${at[b] - 12}q0 12 -12 12H${x}" fill="none" stroke="${INK.amber}" stroke-width="3" stroke-linecap="round"/>`); }));
  y += 50;
  const found = passes.map((p) => links(p).map(([a, b]) => (p[a]!.waits ? [a, b] : [b, a]).map((i) => p[i]!.who).join(" and ")));
  for (const [k, f] of found.entries()) { for (const l of wrap(`${k ? "After the lesson" : "First reading"}: ${f.join(", ")}`, Math.floor((W - pad * 2) / 12.05))) { out.push(text(pad, y, l, INK.amber)); y += 28; } }
  await save(name, W, y + 8, "Four notes read twice. At first the program notices nothing in what Ines said. After it is taught a phrase, her old sentence becomes an offer and matches Kai’s request for a room.", out);
}
await drawReplay("replay.svg", 880);
await drawReplay("replay-narrow.svg", 440);

/** The last frame of a real run, with its colours. */
async function drawTerminal(name: string, about: string, script: string) {
  const ansi = await new Response(Bun.spawn(["bun", script], { cwd: new URL("..", import.meta.url).pathname, env: { ...process.env, FORCE_COLOR: "1" } }).stdout).text();
  const lines = ansi.trimEnd().split(/\n(?=\x1b\[1m)/).at(-1)!.split("\n"), cw = 8.43, lh = 21, pad = 26;
  const hue: Record<string, string> = { "38;5;152": INK.ice, "38;5;217": INK.pink, "38;5;221": INK.amber, "38;5;111": INK.blue, "2": "#858a95" };
  const wide = Math.max(...lines.map((l) => l.replace(/\x1b\[[\d;]*m/g, "").length)), W = Math.ceil(wide * cw + pad * 2), out: string[] = [];
  lines.forEach((l, i) => {
    let x = 0, fill: string = "#d4d6db", more = "";
    for (const part of l.split(/(\x1b\[[\d;]*m)/)) {
      const code = /^\x1b\[([\d;]*)m$/.exec(part)?.[1];
      if (code !== undefined) { if (code === "0") { fill = "#d4d6db"; more = ""; } else if (code === "1") { fill = INK.text; more = bold; } else fill = hue[code] ?? fill; continue; }
      const t = part.trim();
      if (t) out.push(text(+(pad + (x + part.length - part.trimStart().length) * cw).toFixed(1), pad + 15 + i * lh, t.replace(/ /g, "\u00a0"), fill, `${more} textLength="${(t.length * cw).toFixed(1)}" lengthAdjust="spacingAndGlyphs"`));
      x += part.length;
    }
  });
  await save(name, W, lines.length * lh + pad * 2, about, out, 14);
}
await drawTerminal("terminal.svg", "The terminal version on 23 October, after a phrase is taught. Six requests are drawn as lines, and three of them are lit because an answer has turned up.", "examples/play.ts");
