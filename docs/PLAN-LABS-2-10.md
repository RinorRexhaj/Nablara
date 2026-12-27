# Plan: improving labs 2 to 10

**Status: built on 2026-12-26, all five steps.** The owner approved the plan with the download of the figure, looked at the
pilot, and asked for interesting backgrounds in the other labs too, without more people or details. What each lab looked like
before stands under "Now". What came out differently is [at the end](#what-came-out-differently).

This answers the owner's notes of 2026-12-26 on the first ten labs. There was no note on lab 1, so it stays as it is.

Sizes: **S** is a change inside one scene. **M** is a new scene or a change to one solver. **L** is new models, or something
many labs share.

## What the notes have in common

Nine labs got notes, and six wishes come back in them. Building each one once is less work than nine separate repairs, and
the other 45 labs can use most of it later.

| | Shared piece | Asked for in | Size |
| --- | --- | --- | --- |
| A | **Daylight.** A third kind of scene beside the pale table and the dark world: sky, sun, soft shadows, grass, hills, trees | 3, 4, 5, 9, 10 | L |
| B | **Living fields.** Needles that swing into place, marks that run along the lines, and things you can drag | 2, 3, 5 | M |
| C | **Better people.** One figure with joints, in different clothes and poses | 3, 8, 9, 10 | L |
| D | **Materials.** Shiny metal, matte plastic, see-through shells, glass | 3, 4, 5 | S |
| E | **Real models.** Car, goal, coaster train, made in Blender and loaded by the lab | 3, 9, 10 | L |
| F | **The formula in view**, with the numbers of the moment | 4, then every lab | M |

- **A** needs its own set of colours. White arrows and pale text disappear in front of a bright sky, so every colour is
  tested again for contrast. Space, night and indoor scenes stay dark.
- **C** is the riskiest. The plain figure of today stands in more than a dozen labs, so a good one pays off widely, and a bad
  one is worse than the plain one.
- **E** can use the tools in `reference-kit/`. They have made one test part so far and are not connected to the labs yet.

## Lab by lab

### 2. Compass

**You asked for** field arrows that are more alive, in both parts.

**Now:** the arrows are thin, flat lines. They change only when a slider moves.

**Plan (M)**
- *The idea:* each arrow becomes a small compass needle with its own weight. Move the magnet, and the needles swing round,
  overshoot a little and settle. Close to the magnet they snap, and far away they are lazy. That is what real needles do, so
  the solver computes it.
- Drag the magnet over the table, and turn it by its end. The sliders stay for the keyboard and follow along.
- *The real world:* small marks run along Earth's field lines from south to north. With "Turned round" they stop and run the
  other way. Drag the compass around the globe.

**Watch out:** nothing really flows along a magnetic field. The lab has to say that the marks only show the direction.

### 3. Electric car

**You asked for** a livelier field, a motor whose pieces come together, a full see-through car with motor, pedal and driver, a
wider road, a street by day, and a closer look at the motor.

**Now:** one bare loop of wire between two blocks. In the real world, one wheel in front of a cut piece of car.

**Plan, the idea (M)**
- A real small motor: two curved magnets, copper wire, the split ring, two brushes and wires to a battery. It keeps one coil,
  because one coil is what explains it.
- The field lines are those of the magnets *and* the coil together, so they bend and stretch as the coil turns. You see them
  push it round.
- A control "Take apart" moves the pieces from apart to together. On arrival they come together once, in about three seconds.
  Any key or touch skips it, and it doesn't play for people who turn motion off.

**Plan, the real world (L)**
- Our own design of a car, with a see-through body: battery in the floor, cables, motor and gear at the back axle, seats, and
  a driver whose foot follows the Pedal slider. The cables glow with the current, forward when driving and back when braking.
- A street with two lanes, kerbs, trees and houses that repeat as you drive.
- Three views: the whole car, the motor close up, and the front.

**Watch out:** today everything is drawn 60 times slower, so that the motor can be followed. A street at that speed would
crawl. So the whole car drives at real speed, and only the close-up is slowed down. Each view says which.

### 4. Wind turbine

**You asked for** formulas you can see, a better lamp, and daylight with a landscape.

**Now:** the formula exists, folded away under "The rule behind it" and below the edge of the screen. The lamp is an orange
ball with lines. The turbine stands in the dark.

**Plan (M, after A)**
- **The formula in view (F):** one line in the panel, in words, with the numbers of the moment. For the turbine: *power = ½ × air × area × wind³ × share = 4.1 MW*. One press shows the symbols
  instead, and one hides the line. Labs 2 to 10 get it first, then all others.
- *The idea:* a glass bulb with a filament that goes from dark red to white, a warm halo, and light that falls on the table
  and the coils.
- *The real world:* a piece of green land, cut out like a cake, as in two of your pictures. Hills, a stream that falls over
  the edge, a village, and in the cut soil the cable from the turbine to the houses. More windows light up with more power.

**Watch out:** the wind is drawn in blue today. In front of a blue sky it becomes white streaks.

### 5. Plane in a thunderstorm

**You asked for** a livelier field, metal and plastic that look different, a plane that really flies, a field with depth, and a
realistic landscape.

**Now:** both balls are nearly the same grey. The plane hangs still. The field is one flat sheet, because it is calculated in
one flat slice.

**Plan, the idea (S)**
- Metal is shiny and reflects the room. Plastic is matte and has a colour that no force uses, such as a dull yellow.
- The arrows fill the space around the ball. The calculation is already in 3D here. The front of the ball stays open, so
  that the field inside can be seen. Drag the charged ball.

**Plan, the real world (L)**
- The plane flies: fields, hills and clouds pass under it in real time. When you press "Lightning", time slows down and the
  stroke grows. Then the flight goes on.
- The field gets depth, and the arrows stand all around the plane.
- Metal and plastic planes look like the two balls.
- Grey storm light over a landscape instead of a black night.

**Watch out:** a field with depth has to be calculated, not painted. **Measured** on this fast computer: a grid of
48 × 30 × 20 takes 2.7 ms for each step, and today's flat one takes 0.4 ms. The budget is 6 ms on a small Chromebook, which is
much slower. If it is too much, the calm field gets depth, and only the stroke stays in one slice. The lab would say so.

### 6. Space station

**You asked for** a station at the right scale, because it is too big next to Earth.

**Now:** you are right. Next to the station, Earth is drawn 360 metres wide. In truth it is about 117,000 times as wide as
the station.

**Plan (S)**
- *Close view:* what an astronaut outside would see. The station floats in front, and Earth is a huge curved horizon that
  fills the lower half, at the true distance of 420 km.
- *View from far away:* the whole Earth with the orbit close above it, and the station as a marked dot. This is the view that
  shows how small it is.
- The four wheels, now twelve times too big, move into a round magnifier with a line to their real place.

**Watch out:** so close, the coastlines may look rough. If they do, we need finer ones from the same free source.

### 7. Pendulum hall

**You asked for** the real world to turn faster.

**Plan (S)**
- Two hours pass each second instead of half an hour. In Paris the line then goes all the way round in 16 seconds instead
  of 64. It costs almost nothing: 0.1 ms for each picture (**measured**).
- The small globe in the corner doesn't turn at all today. It should turn with the time, because that is what the lab is
  about.

### 8. Skater

**You asked for** a more realistic skater, on a rink or a glacier.

**Plan (M, after C)**
- A real figure in skating clothes, with skates. The slider moves its arms and leg, as it does now.
- **The rink, not the glacier.** Spins happen there, and the boards behind the skater show how fast the turn is. Ice with a
  soft reflection, boards and glass, pale lines, and the marks of the blade.

**Watch out:** the physics counts how far out arms and leg are, so the new figure has to have the same reach. Bright red and
blue lines are left out, because those colours already mean heat and field.

### 9. Roller coaster

**You asked for** a rail that connects to the start in both parts, a more accurate coaster, and a landscape.

**Now:** the track ends after the loop, and so does the ride.

**Plan (L, after A)**
- The track becomes a closed round: hill, loop, a wide curve back, brakes, and a chain that pulls the ball or the train up
  again. It runs round and round.
- *The real world:* tube rails with cross-ties, supports that stand on feet, a chain lift, a small station, and a train with
  seats, bars and riders. Around it a park by day, with trees and hills.

**Watch out:** today's track only knows up and down. Curves to the side and leaning rails are new physics, with new checks.
Code still has to draw the track, because your sliders change the hill and the loop. Only the train can be a model. The loop
has to stay large in the picture, also on a phone.

### 10. Free kick

**You asked for** more realistic players, a green pitch, a better goal, and a ball that keeps going.

**Now:** the calculation stops at the moment when the ball reaches the goal line, a player or the ground.

**Plan (L, after A and C)**
- The ball flies on: into the net, which bulges and holds it, or past the goal to the boards. It bounces, rolls and stops, and
  comes back from the post, the wall or the keeper.
- Players in plain shirts, a keeper who dives toward the ball, a kicker, a pitch with mown stripes, a goal with a real net,
  and simple stands.
  Later the owner asked for training dummies instead of the wall and the keeper ([PLAN-LANDSCAPES.md](PLAN-LANDSCAPES.md)).

**Watch out:** a ball that bounces in will now count as a goal, as in a real match. The number for how far the air bent it
stops at the first touch. For the bounce there are measurements on grass: the ball keeps about 56 to 76% of its speed.

## The examples you linked

I use them as a guide to shape and detail, not as files.

| Example | What I take from it | Why not the file itself |
| --- | --- | --- |
| [Motor video](https://www.youtube.com/watch?v=CWulQ1ZSE3c) | Curved magnets, copper, split ring with brushes, marks that run along the wires | It is a video. I looked at six moments, not all nine minutes |
| [See-through car](https://www.cgtrader.com/3d-models/industrial/industrial-part/electric-car-chassis-x-ray-254d7502-72cd-4a4d-b463-3b0e0038558e) | The best guide for lab 3: clear shell, battery floor, motor on the axle | Costs $131 or more. The site's terms seem to rule out files that a visitor can take out of a web page. I haven't read the full licence |
| [Futuristic car](https://free3d.com/3d-model/futuristic-electric-car-3487.html) | A smooth roof line | $129, and it is a Mercedes design |
| [Goal](https://sketchfab.com/3d-models/football-goal-bf20be6e423e41d191134ab77c590992) | Frame, net and depth | 222,840 faces, more than twice our limit for a whole scene. Its licence asks that changed versions are shared under the same terms |
| [Coasters](https://sketchfab.com/liv8.luca/collections/rollercoaster-1b75cbf0001143a5918011bfe5df2297) | A closed round, supports, the train | A fixed track can't follow your sliders |
| Stadium | Colour of grass and light | It can't be downloaded |
| [Skater](https://3dsky.org/3dmodels/show/muzhchina-na-konkakh), keeper, footballers | Clothes and posture | Paid or unclear licences. Some show real players and clubs, which we should avoid |
| Ice rink, wind farms, waterfall | Boards and glass; green hills; a cut piece of land with a stream | Pictures, not models |

Not seen: Stockcake and Slidesdocs ask visitors to prove that they are human, Dreamstime didn't open, and a cookie notice
covered Superhive. The glacier link in note 8 leads to the wind farms of note 4.

## How real it can look

Clean, softly lit models with real shapes, about like a good animated explainer. Not like a photo: a page may weigh 600 KB
and draw 100,000 triangles, so that it still runs on a school Chromebook. Pages now weigh 250 to 320 KB. The pilot will show
whether this is real enough.

## Rules that this changes

Each gets a row in DECISIONS.md when it is built.

| Today | After |
| --- | --- |
| Real-world scenes are dark | By day where the place is outdoors by day |
| Green is only light, never land | Grass and trees may be green. Arrows and paths still have to stand out |
| Quiet materials without textures | Also metal, glass and clear shells. Still no photos as textures |
| Two views for each lab | A third where it is needed: the motor |
| The formula is folded away | In view, and can be hidden. Notation stays optional |
| An asset's source is its script, never a `.blend` | One exception, if you agree: the public-domain figure below |

## The figure

People are hard to build by script. I suggest starting from **Blender Studio's Human Base Meshes**. They are
[in the public domain (CC0)](https://www.cgchannel.com/2023/06/download-blender-studios-free-human-base-meshes). A script
would then simplify one, dress it and give it joints. It needs one download: `human-base-meshes-bundle-v1.4.1.zip` from
download.blender.org, 51 MB. Only the small finished figure goes into the repository and to visitors.

Without it I would shape a simpler figure by script. It would be better than today's, but clearly less real.

## Order

1. **Quick wins, without new models:** the pendulum (7), the station (6), metal and plastic (5), the lamp and the formula (4).
2. **The pilot: free kick (10), the real world.** It tests daylight, people, a model and new physics in one place. You look at
   it before anything else gets the new style.
3. **Living fields:** compass (2), motor idea (3), charged ball (5).
4. **The car (3).**
5. **Coaster (9), wind farm (4), skater (8), plane (5).**

Every step ends with all tests, new pictures for the cards, and a check of size and speed. It all stays on `feat/next-labs`
until you say otherwise.

## What came out differently

- **Car (3):** drawn by code instead of a Blender model. So its pieces can glow, turn and be put away, and the page loads no
  extra file.
- **Plane (5):** the calm field has depth, and only the stroke stays in one slice, as the plan allowed. The field is worked out
  once from the charges on the skin, not on a grid.
- **Skater (8):** the rink lies in the open among snowy hills, so that it has a landscape.
- **Coaster (9):** the train is drawn by code too. Its riders are still the simple figures.
- **Free kick (10):** see the pilot's rows in [DECISIONS.md](DECISIONS.md).

## Sources

- Station: 109 metres wide, about 400 to 420 km up ([NASA](https://www.nasa.gov/international-space-station/space-station-facts-and-figures/),
  [Wikipedia](https://www.wikipedia.org/wiki/Iss)).
- Bounce of a football on grass: [University of Tennessee thesis](https://trace.tennessee.edu/utk_gradthes/11814).
- CGTrader's terms: [General Terms](https://www.cgtrader.com/terms-and-conditions).
