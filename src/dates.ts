/* Days are whole numbers, counted from 1 January 1970. No clocks and no time
   zones: a note belongs to the day written beside it. */

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MS = 86_400_000;

/** "2026-10-02" as a day number, or null when there is no such day. */
export function parseDay(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m && dayOf(+m[1], +m[2] - 1, +m[3]);
}
function dayOf(year: number, month: number, date: number): number | null {
  const t = new Date(Date.UTC(year, month, date));
  return t.getUTCMonth() === month && t.getUTCDate() === date ? t.getTime() / MS : null;
}
const parts = (day: number) => { const t = new Date(day * MS); return { year: t.getUTCFullYear(), month: t.getUTCMonth(), date: t.getUTCDate(), weekday: t.getUTCDay() }; };

export const isoDay = (day: number) => new Date(day * MS).toISOString().slice(0, 10);
export const weekday = (day: number) => weekdays[parts(day).weekday];
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** "the 30th" in the month of `now`, otherwise "30 November". */
export function dayName(day: number, now: number) {
  const p = parts(day), n = parts(now);
  return p.month === n.month && p.year === n.year ? `the ${ordinal(p.date)}` : `${p.date} ${months[p.month]}`;
}
export function ago(days: number) {
  if (days < 1) return "today";
  if (days < 2) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  const n = Math.round(days / 30);
  return n < 24 ? `${["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n - 2] ?? n} months ago` : `${Math.round(days / 365)} years ago`;
}

const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const TH = "(\\d{1,2})(?:st|nd|rd|th)?";
const NAMED = new RegExp(`\\b(?:${MONTH} ${TH}\\b|${TH} (?:of )?${MONTH}\\b)`, "g");
const short = months.map((m) => m.slice(0, 3).toLowerCase());

/** The days a sentence names, read from the day it was said. "The 30th" and
    "Friday" mean the next one. "Sundays" is a habit and names no day. */
export function datesIn(text: string, said: number): number[] {
  const t = text.toLowerCase(), out: number[] = [], from = parts(said);
  const add = (day: number | null) => { if (day !== null && !out.includes(day)) out.push(day); };
  for (const m of t.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)) add(parseDay(m[0]));
  for (const m of t.matchAll(NAMED)) {
    const month = short.indexOf((m[1] ?? m[4]).slice(0, 3)), date = +(m[2] ?? m[3]);
    const day = dayOf(from.year, month, date);
    add(day !== null && day < said ? dayOf(from.year + 1, month, date) : day);
  }
  for (const m of t.replace(NAMED, " ").matchAll(/\bthe (\d{1,2})(?:st|nd|rd|th)\b/g))
    for (let k = 0; k < 13; k++) { const day = dayOf(from.year + Math.floor((from.month + k) / 12), (from.month + k) % 12, +m[1]); if (day !== null && day >= said) { add(day); break; } }
  for (const m of t.matchAll(/\b(?:on|this|next|by|until) (sun|mon|tues|wednes|thurs|fri|satur)day\b/g))
    add(said + ((weekdays.findIndex((w) => w.toLowerCase().startsWith(m[1])) - from.weekday + 6) % 7) + 1);
  if (/\b(?:today|tonight|this (?:morning|afternoon|evening))\b/.test(t)) add(said);
  if (/\btomorrow\b/.test(t)) add(said + 1);
  return out;
}
