# The notes file

A notes file is plain text. Social Nexus reads it and never writes to it.

## Notes

A note is a line with a date, a name and what the person said.

```text
2026-10-02 Kai: I'd love to play live music for a silent film.
```

- The date is written `YYYY-MM-DD` and must be a real day.
- A place can follow the date in brackets.
- A line that starts with spaces belongs to the note above it, so a note can hold a conversation.
- Lines that start with `#` are ignored.
- Notes may be out of order. They are read by date, and lines with the same date keep the order they have in the file.

```text
# From my notebook
2026-10-02 (supper at Lantern House) Wren: Where would you play it?
  Kai: I'd love to play live music for a silent film.
```

`--me Wren` tells Social Nexus which name is yours. Your own lines are kept, but they are never read as a request or an offer.

## What you did

Three kinds of line start with `>` after the date.

| Line | Effect |
| --- | --- |
| `2026-10-23 > teach "if you ever need" as an offer` | Every note is read again, and this phrase now introduces an offer. |
| `2026-10-23 > teach "I can never find" as a need` | The same, for a request. |
| `2026-10-23 > write Kai, Rae` | You have written to one of them. Both requests are finished. |
| `2026-10-23 > leave Kai, Rae` | You turned the match down. Kai’s request goes on waiting. |

A phrase needs at least three characters. `write` and `leave` apply to the match between those two people that needs you on that day. If there is none, the line is listed at the end under “Not used”.

## Corrections

Add a line. The latest word on a date wins, and the match is checked again.

```text
2026-10-24 Kai: I'm booked on the 30th after all.
```

A request ends when its own speaker takes it back, for example with “I no longer need a van”, or when its date goes by.

## Dates inside a note

| Written | Read as |
| --- | --- |
| the 30th | The next 30th, from the day of the note |
| on Friday, next Friday, by Friday | The first Friday after the day of the note |
| 3 November, November 3rd | The next one, from the day of the note |
| 2026-11-03, today, tonight, tomorrow | That day |
| on Sundays | No particular day |

## Command options

| Option | Effect |
| --- | --- |
| `--me NAME` | Your name in the notes. The default is `Me`. |
| `--as-of DATE` | The state on an earlier day. Later lines are ignored. The default is the last date in the file. |
| `--why` | Show all five checks for refusals too. |
| `--watch` | Print again whenever the file is saved. |
| `--json` | Print the requests and matches as JSON. |
| `--help` | Print a summary of these. |

The command exits with 1 if a line cannot be read, and names the line. Set `NO_COLOR` to turn colours off.
