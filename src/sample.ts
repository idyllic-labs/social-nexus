/* Wren, her neighbours and everything they say are invented. */
import { parseNotes } from "./notes";
import { parseDay } from "./dates";

export const owner = "Wren";
export const text = `2026-05-06 (Ines’s studio) Wren: Is it always this calm here?
  Ines: Only at weekends. If you ever need a room to rehearse in, our studio is usually empty on Sundays.
2026-06-06 (Oskar’s shop) Oskar: My father had a projector that smelled of dust. I miss it.
2026-06-27 (the market) Wren: Are those yours?
  Bea: The green ones. If you ever need a kiln, mine sits cold most of the week.
2026-07-19 (the river path) Wren: What happened to the boat?
  Tomas: Sold. I still have the oars.
2026-08-10 (Pell’s yard) Pell: I can never find anyone to feed the hens when I go north.
2026-09-01 (Oskar’s shop) Oskar: My upstairs room has turned into a home for broken clocks.
2026-09-18 (Tomas’s kitchen) Tomas: My grandmother left a box of letters. I need someone who reads Portuguese.
2026-09-22 (the ferry) Juno: I'm looking for a kiln. I have forty small bowls waiting.
2026-09-27 (the market) Bea: We need folding chairs for a supper on the 24th.
2026-10-01 (Pell’s yard) Pell: I need a van on the 17th to move a piano.
2026-10-02 (supper at Lantern House) Wren: What is in the suitcase?
  Kai: An organ. I built it out of an old one.
  Wren: Where would you play it?
  Kai: I'd love to play live music for a silent film. All it needs is one covered outlet. Ask me first before you pass on my number.
2026-10-04 (a sign on Mill Lane) The bakery: We now close at noon on Mondays.
2026-10-06 (a postcard) Juno: The glaze came out green. I was hoping for blue.
2026-10-09 (the Boathouse board) Rae: We are showing old films on Sunday, with music off a record player. Bring a folding chair.
2026-10-12 (Oskar’s window) Oskar: I have a van free to borrow this month. It is away on the 17th.
2026-10-14 (Kai’s page) Kai: First evening outdoors with the suitcase organ and it stayed in tune. I'm free on the 30th.
2026-10-15 (the ferry) Juno: Third week of learning Portuguese. I can order soup.
2026-10-18 (Oskar’s window) Oskar: I'm happy to feed hens, cats and anything else that stays still.
2026-10-19 (Kai’s page) Kai: The organ is too loud for my flat. I'm looking for a room to rehearse in. It has to be on a Sunday.
2026-10-21 (a sign on Mill Lane) The bakery: There is bread left over on Thursdays.
2026-10-23 (the Boathouse board) Rae: On the 30th we are showing an eight-minute silent film in the courtyard. We need a musician to play for it. There is a covered outlet beside the screen.
`;
export const start = parseNotes(text);
/** The day before the first of the month, so `first + 23` is the 23rd. */
export const first = parseDay("2026-09-30")!;
