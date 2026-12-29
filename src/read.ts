/* Reads plain sentences and finds the ones that ask for something or offer it.
   Fixed phrases, no model. Whatever it finds keeps the sentence it came from. */

/** `text` holds one line per speaker: "Kai: I'm looking for a room." `day` is
    a whole number from dates.ts. */
export type Note = { id: string; day: number; where?: string; text: string };
export type Side = "needs" | "gives";
/** A phrase someone taught the reader, and what it should count as. */
export type Rule = { phrase: string; means: Side };
export type Sentence = { note: string; day: number; who: string; text: string };
export type Item = Sentence & {
  id: string;
  side: Side;
  /** What it is about, in plain word stems. The last word matters most. */
  subject: string[];
  /** True when the speaker wants an answer. A plain offer does not wait. */
  waits: boolean;
  /** The taught phrase that found it, if a rule did. */
  rule?: string;
};

export type Reading = Pick<Item, "side" | "subject" | "waits" | "rule">;
/** Swap this for a better one, such as saved answers from a language model. It
    must give the same answer for the same sentence and rules. */
export type Reader = (sentence: string, rules: Rule[]) => Reading | null;

export const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

const same: Record<string, string> = {
  musician: "music", score: "music", pianist: "music", accompanist: "music", play: "music", playing: "music", band: "music",
  studio: "room", movie: "film", lorry: "van", bike: "bicycle",
};
const stem = (w: string) => {
  w = w.replace(/'s?$/, "");
  const s = /ies$/.test(w) ? w.slice(0, -3) + "y" : /[^s]s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w;
  return same[s] ?? same[w] ?? s;
};

const skip = new Set("a an the some any my our your me us someone somebody anyone anybody one as who who'd how that that'd can could to need want have has got borrow lend lending find hear see learn get rent buy with help one two three is are it its be on there there's i'm bit of lot chance few couple tell show know".split(" "));
const stop = new Set("for in on at from that that's which who whom who'd and or so because since if when while near by with without to of free is are was sits sit has have most this next i i'm i've i'll we we're you your you're they he she it it's as till until before after about going left over not gathering doing round down up around come please so shout".split(" "));
const weak = new Set("live small big old new good decent spare really very quite few little own nice kind other tall long sturdy strong patient proper extra several folding".split(" "));

export const words = (s: string) => plain(s).match(/[a-zà-ÿ][a-zà-ÿ'-]*/g)?.map(stem) ?? [];

/** "a musician to play for it" becomes ["music"]. */
export function subjectOf(rest: string): string[] {
  const out: string[] = [];
  for (const raw of plain(rest).split(/[,.;:!?(]/)[0].match(/[a-zà-ÿ0-9][a-zà-ÿ0-9'-]*/g) ?? []) {
    if (!out.length && (skip.has(raw) || /^\d+$/.test(raw))) continue;
    if (out.length && stop.has(raw)) break;
    out.push(raw);
  }
  return [...new Set(out.filter((w) => !weak.has(w) && !skip.has(w)).map(stem))];
}

/* Phrases, in the order they are tried. What follows a phrase is the subject.
   They were widened by reading test/sentences-a.json, and measured on set B. */
const I = "(?:i|we)", AM = "(?:i'm|i am|we're|we are)", ANY = "(?:someone|somebody|anyone|anybody|any one|any \\w+ \\w+)";
const RECEIVE = /^(?:borrow|find|hear|see|learn|have|get|rent|buy|meet|watch|join)\b/;
const NOT = /\b(?:not looking|no longer|no need|(?:don't|do not|doesn't) (?:need|want)|stopped looking|(?:ignore|scrap|forget) (?:my|what|the)|(?:have|has|we've|i've) (?:already )?found|(?:we|i|already) found (?:a|an|one|our|my|someone|somebody)|all sorted|sorted now|off the table|(?:is|are|been|all|has|have) (?:now )?(?:taken|filled|gone|collected|claimed|sold)|stop (?:messaging|asking|calling))\b/;
const table: [side: Side | "wish", waits: boolean, phrase: RegExp][] = [
  // Wanting to play is an offer of music. Wanting to hear some is a need.
  ["wish", true, new RegExp(`\\b(?:(?:${I}(?:'d| would)|would) (?:really )?(?:love|like) (?:a chance )?to|${I} (?:really )?(?:want|need|hope) to|(?:hoping|itching|dying|keen|longing) to) (.+)`)],
  ["gives", true, /\b(?:hungry for) (.+)/],
  ["needs", true, new RegExp(`\\b(?:${I} (?:really |still |just )?(?:need|want)|gonna need|${I}(?:'d| would) (?:love|like)|(?:looking|desperate|searching|hunting) for|in need of|${AM} after|could (?:really )?use|(?:grateful|glad|thankful) (?:for|of)|(?:does|has|have) ${ANY} (?:have|got|know)|${ANY} (?:got|have|know)|who(?:'s| has) got|who has|wanted:) (.+)`)],
  ["needs", true, new RegExp(`\\b(?:can|could|would|will|suppose) ${ANY}(?: \\w+)?(?: could| can)?(?: be (?:willing|able) to)? (?:lend|spare|give|show|teach|help|feed|tell|share|pop)(?: me| us)? (.+)`)],
  ["needs", true, /\b(?:is there (?:a|an|any|anyone)|anyone fancy|if there's a spare) (.+)/],
  ["needs", true, /^(?:need|wanted|seeking) (.+)/],
  ["gives", false, new RegExp(`\\b(?:${I} can (?:lend|spare|teach|offer)|(?:${AM} )?(?:giving away|(?:happy|glad) to(?: lend| share| help with| cover| teach)?)|free to a good home:?|help yourselves to|(?:take|grab|have) (?:as many|as much|some of|a tub of)) (.+)`)],
  ["gives", false, new RegExp(`\\b(?:${I}(?: have|'ve(?: got)?)|got) (.+?\\b(?:free|spare|left over|to (?:lend|borrow|spare|give)|going|gathering dust|borrow it|welcome to|shout if|help yourself)\\b.*)`)],
  // An offer that comes with an invitation: "I can hem trousers, if it helps."
  ["gives", false, new RegExp(`\\b(?:${I}(?:'ll| can| could| will)) (?:\\w+ )??(?:sit with |set up |do |take |fix |mend )?(.+?\\b(?:if (?:you|it|anyone|anybody)|just ask|for the price|for free)\\b.*)`)],
  ["gives", false, /^(?:spare (.+)|(.+?),? (?:come (?:and )?(?:grab|get|take)|help yoursel))/],
  ["gives", false, /^(.+?) (?:available|going spare|up for grabs|(?:is |'s )?yours)\b/],
];

/** The sentence takes back a request or an offer. */
export const closes = (text: string) => NOT.test(plain(text));

/** What one sentence asks for or offers, or null if it does neither. */
export function readSentence(text: string, rules: Rule[] = []): Reading | null {
  const t = plain(text);
  if (closes(t)) return null;
  const found = (side: Side, rest: string, waits: boolean, rule?: string) => {
    const subject = subjectOf(rest);
    return subject.length ? { side, subject, waits, ...(rule ? { rule } : {}) } : null;
  };
  for (const [side, waits, phrase] of table) {
    const m = phrase.exec(t);
    if (!m) continue;
    const hit = found(side !== "wish" ? side : RECEIVE.test(m[1]) ? "needs" : "gives", m[1] ?? m[2], waits);
    if (hit) return hit;
  }
  for (const rule of rules) {
    const at = findPhrase(t, rule.phrase);
    if (at < 0) continue;
    const after = t.slice(at + plain(rule.phrase).length);
    const hit = found(rule.means, after, rule.means === "needs", rule.phrase) ?? found(rule.means, t.slice(0, at), rule.means === "needs", rule.phrase);
    if (hit) return hit;
  }
  return null;
}

/** Whole words only, so "red" is not found in "hundred". */
export function findPhrase(text: string, phrase: string) {
  const p = plain(phrase);
  if (p.length < 3) return -1;
  const at = ` ${plain(text).replace(/[^a-z0-9' -]/g, " ")} `.indexOf(` ${p} `);
  return at;
}

const split = new WeakMap<Note, Sentence[]>();
/** Every sentence in a note with its speaker. */
export function sentences(note: Note): Sentence[] {
  const known = split.get(note);
  if (known) return known;
  const all = note.text.split("\n").flatMap((line) => {
    const m = /^\s*([^:]{1,30}):\s*(.+)$/.exec(line);
    if (!m) return [];
    return (m[2].match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter(Boolean)
      .map((text) => ({ note: note.id, day: note.day, who: m[1].trim(), text }));
  });
  split.set(note, all);
  return all;
}

/** `owner` is the person keeping the notes. Her questions are never anyone's wish. */
export function readNote(note: Note, owner: string, rules: Rule[] = [], read: Reader = readSentence): Item[] {
  return sentences(note).flatMap((s) => {
    if (s.who === owner) return [];
    const r = read(s.text, rules);
    return r ? [{ ...s, ...r, id: `${note.id}/${s.who}/${r.side}/${r.subject.join("-")}` }] : [];
  });
}

const head = (i: Pick<Item, "subject">) => i.subject[i.subject.length - 1];
export const sameSubject = (a: Pick<Item, "subject">, b: Pick<Item, "subject">) => a.subject.includes(head(b)) || b.subject.includes(head(a));
export const mentions = (text: string, item: Item) => words(text).includes(head(item));
