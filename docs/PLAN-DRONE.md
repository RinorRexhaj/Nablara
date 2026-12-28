# Plan: the drone lab

**Status: built (2026-12-28), and the owner hasn't seen it yet.** The lab is "How does a drone steer with only four propellers?" The owner asked for a plan and the fixes in one go.
Someone who opens it should think that it looks real, and see faster than before how four propellers steer.

Numbers are marked **measured**, **worked out** or **proposed**.

## What is wrong, and what we do

Looked at on 2026-12-28 in the running lab: both parts, from all sides, at the closest and the farthest zoom, and at the size of a phone.
Numbers 1 to 11 came from the owner's list. The rest was found while looking.

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The house isn't there for the physics | The solver knows its walls and its roof. On the roof and on the ground the drone lands, stands level and can take off again. At a wall its propellers break, and it falls | Tests from both sides, from above, and at every setting: it is never inside |
| 2 | "Six times too big", and the code says nine | One number, 4, for the drawing, the walls and the words | A test compares them |
| 3 | "The wind carries it back, and keeps its height" | New sentences | A test reads every combination |
| 4 | Zoom loses the drone | The camera goes along with the drone, in every view | At the closest zoom the drone fills the picture |
| 5 | At full lean, propellers and arrows leave the picture | The joint sits higher over the drone's weight, so it leans 37° at most, not 72°. The camera stands a little further back | A test works out every tip, at every setting and every turn |
| 6 | Night, a grey disc, cones | Day in the coaster's valley, beside its lake, with its trees and the computed sky | Pictures from eight sides |
| 7 | The drone is a few thin lines | A model from Blender, and a camera closer to it | One sees the lean on a phone |
| 8 | All pushes are one arrow | Two thinner arrows show its two parts, and a third the push of the wind | The part against the wind and the wind are equally long when it stands still |
| 9 | The wind is straight dashes | Soft lines that go over the house, a windsock, trees that lean | They change with the slider |
| 10 | The drone is a box with pipes | The same model, in pale colours | It looks like a drone from every side |
| 11 | One doesn't see why it turns round | A bent arrow on the drone shows the twist that is left over. The rings of fast propellers are longer | It is gone when all four are equal |
| 12 | The pole of the stand goes right through the drone | It hangs from a thin rod above it | No part touches the rod at any lean |
| 13 | "Leaning, it pushes against the wind" also comes without any wind, and "the wind carries it" when it flies back by itself | Part of 3 | Part of 3 |
| 14 | Beyond 40 m the run ends without a word | It says why | Part of 3 |
| 15 | Standing on a roof would count as "standing still in the wind" | Only time in the air counts | A test |

## The order

1. Faults 1 to 5 and 12 to 15. 2. The model. 3. The place. 4. Arrows and wind. 5. Pictures, documents, measurements.
A commit after each.

## What came out of it

14 of the 15 faults are gone. Number 7 is only partly met: on a phone one sees the lean by the arrows first, not by the drone itself. **Measured** on 2026-12-28 on a fast Windows desktop, 1200 × 800, in turns with the old page and with two labs
that have a landscape too. The time is for one whole frame, with nothing holding the frame rate back.

| | Download (Brotli) | Draw calls | Triangles, with shadows | Pictures in memory | Frame, with a chip | Frame, without a chip |
| --- | --- | --- | --- | --- | --- | --- |
| The idea, before | 308 KB | 30 | 3,648 | none | 0.30 ms | 5.1 ms |
| The idea, now | 562 KB | 31 | 9,676 | none | 0.27 ms | 6.5 ms |
| In the real world, before | 292 KB | 13 | 6,130 | none | 0.31 ms | 6.0 ms |
| **In the real world, now** | **599 KB** | 62, and 70 at most | 55,900, and 56,760 at most | 27.6 MB | 0.90 ms | 45.9 ms |
| Roller coaster | 586 KB | 49 | 84,682 | 29.4 MB | 0.80 ms | 47.1 ms |
| Free kick | 636 KB | 73 | 76,502 | 15.6 MB | 0.66 ms | 41.0 ms |
| Limit | 600 KB | 80 | 100,000 | 32 MB | 10% slower | 10% slower |

- **The real place is far more than 10% slower than the bare scene was**: about 3 times with a chip, and 8 times without one. It is about as fast as
  the roller coaster, whose valley it uses. The owner has to say yes to that.
- **"The idea" is 27% slower without a chip**, probably because of the detailed drone. With one it is as fast as before. The owner has to say yes to that, too.
- **"The idea" downloads the valley too**, because both parts load together.
- **The free kick measures 636 KB** this way, which is over the limit. That is older than this work.

**Not good enough yet:**

- Only 1 KB is left for the download of the real place.
- On a phone the drone is still small in the 3D view. One sees the lean by the arrows first. "Close to it" shows it well.
- At the closest zoom, the tip of the arrow goes behind the words at the top.
- After a crash the drone lies close to the wall. Seen from behind the house, the house hides it.
- The wind is as strong behind the house as in front of it, and the page says so.
- While the drone on its joint still swings, the tip of an arrow can pass behind the words at the top.

**Not checked:** a real phone, a Chromebook, and a learner who sees it for the first time.

## What stays as it is

The timestep of 1/500 s, the law of flight, both goals and how they are reached, and the colours of push, wind and path.
