/** A matchmaker that keeps requests open, and the evidence for every match and
    every refusal. */
export { run, latest, needsYou, fate, draft, type Entry, type World, type Match, type Look, type Fate } from "./world";
export { parseNotes, NotesError } from "./notes";
export { report, type ReportOptions } from "./report";
export { readSentence, readNote, type Note, type Item, type Rule, type Side, type Sentence, type Reader, type Reading } from "./read";
export { Book, check, type Check, type Verdict } from "./check";
export { parseDay, isoDay, dayName } from "./dates";
