# From the opening page to the page of labs

25 December 2026. Throwaway prototype. **Not chosen yet.**

Four ways to get from "Explore the labs" to the page of labs. They run on the real pages: nothing in `apps/web` changes.
From the root of the repository:

```bash
pnpm --filter @nablara/web exec vite --config ../../prototypes/opening-transition/vite.config.ts
```

Open <http://localhost:5183>, choose one in the strip at the bottom, and press "Explore the labs". "Slow" plays it four
times slower.

## The four

Times are **measured** at 1440 × 900 and at normal speed on the owner's computer.

| | What happens | Until the page of labs begins to show | Until everything stands still | For | Against |
| --- | --- | --- | --- | --- | --- |
| **1. The line** | The line sweeps left, and the drawing turns into the real sky. It stops as the edge of the sidebar. | 0.8 s | 1.5 s | Uses the page's own idea. The calculation runs on until the page changes. | On phones there is no sidebar to stop at, so a level edge rises over the page instead. |
| **2. The card** | The whole picture shrinks into the lab's card. | 0.4 s | 1.2 s | Shows where you are going: the opening picture is that lab. The same move could open the lab from its card. | Only works while a lab about Earth comes first. |
| **3. The ride** | The camera flies past Earth and through the northern lights, and the page comes out of them. | 2.0 s | 2.8 s | The most memorable. | Five times the card's wait. The strongest movement, so it is the one most likely to make people feel sick. Fun once, slow the tenth time. |
| **4. Line + Earth** | The line sweeps the whole page while Earth stays still. As it reaches the end, the magnet's lines fade and the particles sink into Earth. Earth then glides to its place in the card, and the rest of the page comes in around it. | 0.8 s | 1.6 s | The owner's own order of events. Earth is the one thing that stays in sight from the first page to the second. | Nearly twice the card's wait before the page shows. Like the card, it needs a lab about Earth to come first. |

## What holds for all of them

- **The link stays a link.** Without 3D, or in a new tab, it opens the page as it does today. For people who turn motion off
  nothing moves.
- **A press or any key skips** the part on the opening page.
- **It adds no library.** The opening page moves its own live scene. Then the browser animates between the two pages: Chrome
  and Edge since version 126 and Safari since 18.2 can do that (**sourced**: [Chrome's
  documentation](https://developer.chrome.com/docs/web-platform/view-transitions/cross-document)). Firefox supports only
  part of it (**sourced**: [Can I use](https://caniuse.com/cross-document-view-transitions)). There the first half plays and
  the page then simply appears. That case was imitated in Chromium, not tried in Firefox.
- **Longer than usual on purpose.** Advice for full-screen changes is around 0.4 s (**sourced**: [Material
  Design](https://m1.material.io/motion/duration-easing.html)). This one is seen once per visit, but it is still a wait.

## Also considered

| Idea | Why not |
| --- | --- |
| The line, a short ride and the card in one | Built and filmed. The owner took the ride out |
| The line sweeps out and comes back, then the picture shrinks into the card | Built and filmed. The owner chose to let Earth travel alone instead |
| The magnet's lines and the particles fly out of the screen instead of into Earth | Built and filmed. The owner chose to have the particles sink into Earth |
| The magnet's lines sink into Earth as well | Built and filmed. The owner chose to have only the particles sink |
| The magnet's lines straighten into the lines of the page | They would have to meet the page's lines at every screen size, and those change with each lab |
| Earth becomes one of many small worlds, one per lab | The next labs are about lenses and carts, not planets |
| A fade, a slide or a page turn | Would suit any website |
| One long page, with the labs under the opening picture | Changes the way in that the owner chose |

## Not solved here

- Going back to the opening page is a plain fade.
- Not tried on a real phone, in Safari or in Firefox.
- `leave.ts` reaches into private parts of `OpeningScene`. The real version needs a proper way in.
- In the fourth way both Earths are one: same side, same size, same light, and within a pixel of each other where the moving
  one lands (**measured** at 1440, 768 and 375 pixels wide). That depends on where the card's picture was taken from. The
  numbers are in `leave.ts` (`CARD_SIDE`, `CARD_DISTANCE`) and `arrive.js`, and a new picture needs new ones. The real version
  should keep them next to `stills.ts`, with a test.
- The lab had the sun on the left and the opening page has it on the right, so the light jumped when Earth reached the card.
  Here both have the opening page's sun (`vite.config.ts`), and `stills/` holds the lab's two pictures taken again. The real version
  has to move it in the lab itself, look at the lab's other two views in that light, and take the stills again.
