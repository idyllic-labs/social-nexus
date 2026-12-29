# Reading and checking

## How a sentence is read

[`src/read.ts`](../src/read.ts) looks for phrases in a fixed order. The words that follow a phrase are the subject.

| Sentence | Reading |
| --- | --- |
| I'm looking for a kiln. | needs kiln, and waits |
| I'd love to play live music for a silent film. | gives music, and waits |
| I have a van free to borrow this month. | gives van |
| We have found a musician. | takes back a request for music |
| Third week of learning Portuguese. | nothing |

A person can wait on either side. Kai is offering music, and he is also hoping somebody will take him up on it. Two sentences can match when they come from different people, on opposite sides, and the main word of one subject appears in the other.

## The five checks

| Check | Asks for a person when | Holds the match back when |
| --- | --- | --- |
| Other side | | The other note only mentions the subject |
| Date | Nobody has said they are free that day | Somebody says they are not, or the day has gone |
| Conditions | One has a condition and the other has not answered it | The other says it cannot be met |
| Still open | The other person’s note is more than 60 days old | Either of them has settled it or taken it back |
| Introduction | Always | |

A condition is a sentence such as “All it needs is one covered outlet” or “It has to be on a Sunday”.

A new note from either person runs the checks again. The earlier result stays in the match’s `looks`, along with any decision that was made on it.

## How well it reads

`test/` holds two sets of 100 invented sentences, written and labelled by a language model that had not been shown the phrases. The list was widened while reading set A. Set B was not read until the list was finished.

```sh
bun run measure
```

| | First list | Current list |
| --- | --- | --- |
| Set A, noticed | 5 of 67 | 49 of 67 |
| Set B, noticed | 6 of 66 | 29 of 66 |
| Set B, right when it reported something | 6 of 8 | 29 of 31 |

“Noticed” counts requests, offers and withdrawals given the right label. Set B is the better guide to new notes. `bun run measure b --show` prints every sentence it got wrong or whose subject it named differently.

## Speed

The whole file is replayed each time. `bun run measure speed` times a crowded case, in which forty people repeat the same two hundred sentences. On one laptop, 500 notes took about 40 milliseconds and 2,000 took between one and five seconds.

## Your own reader

`run` takes a reader as its fourth argument. A reader is a function from a sentence and the taught phrases to a reading, or to `null`.

```ts
type Reader = (sentence: string, rules: Rule[]) => Reading | null;
type Reading = { side: "needs" | "gives"; subject: string[]; waits: boolean; rule?: string };
```

It must give the same answer for the same sentence and phrases, because a replay calls it many times. To use a language model, ask once for each sentence, save the answer and look it up, as [`examples/your-own-reader.ts`](../examples/your-own-reader.ts) does. Withdrawals such as “we have found a musician” are still found by the built-in phrases.
