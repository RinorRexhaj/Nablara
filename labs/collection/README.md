# How to write a lab

Every lab except lab 1 lives here, in a folder of its own. The frame around it (tabs, panel, run bar, key, messages) comes
from [`packages/lab`](../../packages/lab), so a lab is only its physics, its words and its two scenes.

| File | What it holds |
| --- | --- |
| `packages/sim/src/solvers/<id>.ts` | The physics: a `StateSolver` with SI units and a fixed step. Several labs can share one |
| `packages/sim/test/<id>.test.ts` | A check against an exact answer, and what has to stay the same |
| `labs/collection/src/<id>/index.ts` | Everything that is said and everything that can be changed, for both parts. No three.js |
| `labs/collection/src/<id>/idea.ts` | The scene of "The idea", on the pale bench |
| `labs/collection/src/<id>/world.ts` | The scene of "In the real world", in the dark, or by day with `day: true` |
| `labs/collection/src/catalogue.ts` | The list. The site makes the lab's pages, card and menu entry from it |
| `apps/web/search-words.ts` | Everyday words that find the lab, such as "football" for the free kick. A test asks for them |

## The parts of a part

`index.ts` describes each part with plain data and small functions. Every field is explained in
[`define.ts`](../../packages/lab/src/define.ts). The ones that need thought:

- **`pace`** is simulated seconds per real second. With 0 there is no time: a change shows its result at once, and the run
  buttons are gone.
- **`rest`** lets a run slow down before it ends at a given time, instead of freezing. Only the picture slows down: the solver's step
  stays the same.
- **`live: true`** on a control lets a change act while it runs. Without it the run starts again, and waits at its start
  until the value settles. A `button` always acts at once, and its setting counts the presses.
- **`size` and `zero`** turn the slider's own unit into the solver's.
- **`goals`** have to be reached by doing something. `by` is one way to get there, and a test follows it.
- **`say`** may change only when something changes in kind, because screen readers read it out each time.

- **`arrival`** lets the settings run once from other ones to the start when the page opens.
- **`picture`** is the moment that the card shows: some seconds after a start with these settings. `frame` picks the square of
  it that goes on the card: how far right and down its middle is, and its size, all as shares of the picture's height. Look at
  it with `#picture` at the end of the lab's address.
- **`timeLabel`** can be a function of the state and the view, for a part with two kinds of time.

Scenes and readouts get a state that lies between two steps. Round what is a whole number before you show it.

## Pieces

`kit` in [`kit.ts`](../../packages/lab/src/kit.ts) has arrows, paths, names, floors and light for both grounds. `kit.mold` is
for a shape that changes all the time, such as a bent wheel or a filling balloon. Balls, dots, lines, pictures and people are in
[`@nablara/scene/pieces`](../../packages/scene/src/pieces). What only a few labs share is in [`src/shared`](src/shared): an
airliner, a boat, water that is cut open, a scanner, a jet of dots, needles, the Moon's face and more.

- **A place by day:** `kit.daylight()` gives sky, sun and shadow. The pieces have ground with hills, ridges, clouds, trees and
  houses.
- **Many things in few draw calls:** `painted` joins shapes of different colours into one. `Arrows` draws all arrows at once.
  Repeat scenery with an `InstancedMesh`.
- **Field lines:** `Contours` follows a flat potential along its lines, for example the one from `wires`.
- **Something to take by hand:** `kit.handle`. What it changes also needs a slider, with `live: true`.
- **People:** `loadFigure` from `@nablara/scene/figure`. Load it together with the scene, as `skater` does.
- **Land from Blender:** `loadLand` and `Land` from `@nablara/scene/land`, as `coaster` does. Keep a simple place by code for when
  the files don't come.

## Labs that rest

`ARCHIVED` in [`catalogue.ts`](src/catalogue.ts) names the labs that the site doesn't show for now. **To bring one back, take its
line out.** Its card, its place in the menu, its words for the search and its pages come back with it, and so does its subject.

- They stay in `CATEGORIES`, and `pnpm test` plays them like all others. When you change something shared, they have to pass too.
- To see them, build the site with `NABLARA_ARCHIVED=1` ([TESTING.md](../../docs/TESTING.md#the-labs-that-rest)).
- What only they use in `src/shared` stays there.

## Rules of thumb

- One idea, two or three things to change, two or three goals. If a goal can be read off the slider, find a better one.
- The state holds only numbers and lists of numbers. What follows from the settings goes in `prepare`, and what a button does
  to the state goes in `changed`.
- Scenes are a few units across. Say in the file what one unit is.
- Draw to scale. Where that hides something, make it bigger and say so under "What’s simplified here?".
- Colours have jobs ([DESIGN.md](../../docs/DESIGN.md)). Apparatus and places are grey and dark blue.
- Words that move (`say`, praise) fit three lines on a phone: 122 letters.
- A fact about the real world needs a row in [SOURCES.md](../../docs/SOURCES.md).

## Checks

`pnpm test` plays every lab in the catalogue, also those that rest: any settings give sound numbers, words fit, going back in time gives the same
future, the start alone reaches no goal, and each goal can be reached. The browser tests open every part on the site and check that it
draws, fits and has no accessibility problems a tool can find.

New pictures: `pnpm build`, then `pnpm --filter @nablara/web stills <id> <id>`. Without an id it takes all of them that the site shows, which needs
about a minute. After changing how a scene looks, take its pictures again.
