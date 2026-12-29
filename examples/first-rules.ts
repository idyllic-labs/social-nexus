/* The first rules we wrote. They were enough for our own sample and
   almost nothing else. Kept so that `bun run measure` can show it. */
export const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

const same: Record<string, string> = {
  musician: "music", score: "music", pianist: "music", accompanist: "music", play: "music", playing: "music", band: "music",
  studio: "room", movie: "film", lorry: "van", bike: "bicycle",
};
const stem = (w: string) => {
  const s = /ies$/.test(w) ? w.slice(0, -3) + "y" : /[^s]s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w;
  return same[s] ?? same[w] ?? s;
};

const skip = new Set("a an the some any my our your me us someone somebody anyone anybody who can could to need want have has got borrow find hear see learn get rent buy with help one two is are it be on".split(" "));
const stop = new Set("for in on at from that which who and or so because if when near by with to free is are was sits sit has have most this".split(" "));
const weak = new Set("live small big old new good spare really very few little own nice other tall long".split(" "));

export const words = (s: string) => plain(s).match(/[a-z][a-z'-]*/g)?.map(stem) ?? [];

/** "a musician to play for it" becomes ["music"]. */
export function subjectOf(rest: string): string[] {
  const out: string[] = [];
  for (const raw of plain(rest).split(/[,.;:!?]/)[0].match(/[a-z][a-z'-]*/g) ?? []) {
    if (!out.length && skip.has(raw)) continue;
    if (out.length && stop.has(raw)) break;
    out.push(raw);
  }
  return [...new Set(out.filter((w) => !weak.has(w) && !skip.has(w)).map(stem))];
}

const RECEIVE = /^(?:borrow|find|hear|see|learn|have|get|rent|buy|meet|watch|join)\b/;
const NOT = /\b(?:not looking|no longer|(?:don't|do not|doesn't) (?:need|want)|stopped looking|(?:have|has|we've|i've) (?:already )?found|already found|(?:is|are) (?:taken|filled|gone))\b/;
const WISH = /\b(?:(?:i|we)(?:'d| would) (?:love|like) to|(?:i|we) (?:really )?(?:want|need|hope) to) (.+)/;
const NEED = /\b(?:(?:i|we) (?:really |still )?(?:need|want)|(?:i|we)(?:'d| would) (?:love|like)|(?:i'm|i am|we're|we are|still) looking for|(?:does|has|can|could) anyone (?:have|got|lend|spare)|who has) (.+)/;
const GIVE = /\b(?:(?:i|we) can (?:lend|spare|teach)|(?:i'm|i am|we're|we are) (?:giving away|lending|happy to)) (.+)/;
const HAVE = /\b(?:i|we)(?: have|'ve got) (.+?\b(?:free|spare|to (?:lend|borrow|spare|give)|going)\b.*)/;

/** The sentence takes back a request or an offer. */
export const closes = (text: string) => NOT.test(plain(text));

/** What one sentence asks for or offers, or null if it does neither. */
export function readSentence(text: string): { side: "needs" | "gives"; subject: string[]; waits: boolean } | null {
  const t = plain(text);
  if (closes(t)) return null;
  const found = (side: "needs" | "gives", rest: string, waits: boolean) => {
    const subject = subjectOf(rest);
    return subject.length ? { side, subject, waits } : null;
  };
  let m = WISH.exec(t);
  // Wanting to play is an offer of music. Wanting to hear some is a need.
  if (m) return found(RECEIVE.test(m[1]) ? "needs" : "gives", m[1], true);
  if ((m = NEED.exec(t))) return found("needs", m[1], true);
  if ((m = GIVE.exec(t))) return found("gives", m[1], false);
  if ((m = HAVE.exec(t))) return found("gives", m[1], false);
  return null;
}
