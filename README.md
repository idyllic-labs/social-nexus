# Social Nexus

Social Nexus is a matchmaker for requests. It reads your notes on what people are asking for and offering, keeps each request it finds open, and matches it when an answer turns up, with the evidence attached.

![Five requests lengthen as the days pass. Notes touch four of them and are turned away. On the 23rd the last request turns amber, because its answer has arrived.](assets/hero.gif)

```sh
git clone https://github.com/idyllic-labs/social-nexus
cd social-nexus
bun install
bun run play
```

You need [Bun](https://bun.sh) 1.3 or later. `play` runs three weeks of an invented neighbourhood in your terminal. You can also [try it in the browser](https://idylliclabs.com/projects/social-nexus).

## One match

Kai says over supper that he would love to play music for a silent film. He is offering something, and he is also asking for the chance to do it, so it counts as a request. Nobody has a film for him, and the request stays open. Three weeks later Rae puts up a notice.

<picture>
  <source media="(max-width: 600px)" srcset="assets/match-narrow.svg">
  <img src="assets/match.svg" width="880" alt="Kai asks on 2 October, and a line runs to 23 October, when Rae writes that she needs a musician. A note on the 9th only mentions music and is turned away. Five checks explain the match, and three of them quote what somebody said. Four are settled and the introduction is left to a person.">
</picture>

A match has to pass five checks. Each one gives its reason, with the sentence it relied on if there was one. The last check always goes to you, because Social Nexus never contacts anybody. It drafts a message for you to look over.

## Example

A note is one line with a date and a name. This is [`examples/ladder.txt`](examples/ladder.txt).

```text
2026-10-01 Sol: I'm looking for a ladder on the 9th.
2026-10-04 Bea: I saw a ladder in the lane today.
2026-10-06 Ines: We have a ladder free to borrow.
2026-10-07 Ines: I'm away on the 9th.
```

Ask how things stood on the 6th.

```sh
bun nexus examples/ladder.txt --as-of 2026-10-06
```

```text
Needs you (1)
  Sol, the 1st          I'm looking for a ladder on the 9th.
  Ines, today           We have a ladder free to borrow.
    yes  other side    Ines offered
    ask  date          Nobody has mentioned the 9th
    yes  conditions    No conditions given
    yes  still open    Nobody has taken it yet
    ask  introduction  Neither has agreed to meet
```

Leave out `--as-of` to read the whole file. Ines has now said that she is away, so the match is held back and Sol goes on waiting.

```text
Held back (2)
...
  Sol, the 1st          I'm looking for a ladder on the 9th.
  Ines, the 6th         We have a ladder free to borrow.
    no   date          Ines rules out the 9th
                       “I'm away on the 9th.”

Still open (1)
  Sol, the 1st          I'm looking for a ladder on the 9th.
                        6 days, listening for “ladder”
```

Both outputs are shortened. The full ones also include Bea’s ladder, which was only a remark.

## Three weeks in the terminal

In `bun run play`, each line is a request that grows until it is answered or its date goes by. Press `t` to teach it a phrase, `b` to make Kai unavailable, and the arrow keys to move by a day.

<img src="assets/terminal.svg" width="646" alt="The terminal on 23 October, after a phrase is taught. Six requests are drawn as lines. Three are lit because an answer has turned up, and one has ended because its date went by.">

## Your own notes

```sh
bun nexus my-notes.txt --me Wren
```

`--me` is your name in the file. Your own lines are never read as somebody’s request. Add `--watch` to print again whenever you save the file, `--why` to see every check, or `--json` for other programs.

[The notes file](docs/notes-file.md) describes the format, the dates it understands and every option.

In the [playground](https://idylliclabs.com/projects/social-nexus#playground) you can paste your notes into the page, where they stay.

![The playground on the 23rd, after it was taught that “if you ever need” is an offer. Three requests are lit. Below them are two pairs found in the old notes, Juno with Bea and Kai with Ines.](assets/playground.png)

## How it works

The file is the only thing kept. Each time, Social Nexus reads it from the top to the day you ask about, and works out the requests, matches and refusals again.

You can teach it a phrase by adding a line to the file.

```text
2026-10-23 > teach "if you ever need" as an offer
```

It then reads every old note again with that phrase in mind. Here it finds an offer that Ines made in May.

<picture>
  <source media="(max-width: 600px)" srcset="assets/replay-narrow.svg">
  <img src="assets/replay.svg" width="880" alt="Four notes read twice. The first time, nothing is noticed in what Ines said about her studio, and only Kai and Rae match. After the lesson her sentence is read as giving a room, and it also matches Kai’s request for one.">
</picture>

[Reading and checking](docs/reading.md) covers the phrases, the five checks and how often they are right.

## What is inside

| Part | Where |
| --- | --- |
| Finding requests and offers in a sentence | [`src/read.ts`](src/read.ts) |
| The five checks | [`src/check.ts`](src/check.ts) |
| Replaying the file up to a day | [`src/world.ts`](src/world.ts) |
| The file format and its dates | [`src/notes.ts`](src/notes.ts), [`src/dates.ts`](src/dates.ts) |
| The command and what it prints | [`src/cli.ts`](src/cli.ts), [`src/report.ts`](src/report.ts) |
| Two notebooks, the terminal version and three short programs | [`examples/`](examples) |
| 200 labelled sentences and the tests | [`test/`](test) |

There are no dependencies when it runs.

## In a program

```ts
import { needsYou, parseDay, parseNotes, run } from "social-nexus";

const log = parseNotes(await Bun.file("examples/neighbours.txt").text());
const world = run(log, "Wren", parseDay("2026-10-23")!);

for (const match of world.matches.filter(needsYou))
  console.log(match.request.who, "and", match.answer.who);
```

Saved in this folder and run with `bun`, it prints `Kai and Rae`. For another project, use `bun add github:idyllic-labs/social-nexus`.

## Your own reader

The part that reads a sentence can be replaced. [`examples/your-own-reader.ts`](examples/your-own-reader.ts) uses saved answers in place of the built-in phrases. Answers saved from a language model could be used the same way.

## What it does not do

- **It misses many requests.** It looks for English phrases. In a test set it had not seen, it noticed 29 of 66 requests, offers and withdrawals.
- **It compares words and does not understand them.** A room to rehearse in and a room to rent are both “room”.
- **It slows down on long files.** 500 notes take well under a second. 2,000 can take several.
- **It does not protect the file.** The notes hold things people told you. Keep them somewhere private.

## What we learned

A program that saves only its first reading of a note cannot reread it later. We also found how little a list of phrases covers. The first list was enough for our own story and noticed 6 of the 66 in the test set. Adding phrases from a different set of sentences brought that to 29. The [write-up](https://idylliclabs.com/projects/social-nexus#write-up) shows how to use this in other systems.

## Related work

- [Continuous Queries over Append-Only Databases](https://dl.acm.org/doi/10.1145/130283.130333), by Terry, Goldberg, Nichols and Oki, describes queries that keep running as mail arrives.
- [Event sourcing](https://martinfowler.com/eaaDev/EventSourcing.html), as Martin Fowler describes it, rebuilds a program’s state from the events that led to it.
- [Ambient agents](https://www.langchain.com/blog/introducing-ambient-agents) is LangChain’s name for agents that listen to events and call on a person.

## Development

```sh
bun test
bun run check
```

`bun run pictures` draws the diagrams again from the program.

## License

[MIT](LICENSE). Made by William Chen at [Idyllic Labs](https://idylliclabs.com). Everyone in the examples is invented.
