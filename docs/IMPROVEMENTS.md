# Improvements for later

Things the owner wants better. **Everything open here was approved on 2026-12-27.** The order and the checks are in
[PLAN-IMPROVEMENTS.md](PLAN-IMPROVEMENTS.md). A new item isn't approved until the owner picks it. Then it gets a plan, or is built straight away if it is small.

How to use it:

- One line for each item: what should be better, and why if that isn't clear. Add the date.
- Put it under its lab, or under "Every lab".
- When an item moves into a plan or is built, take it out of here.

## Every lab

- [ ] Try the labs with landscapes on a real Chromebook. Only a desktop computer and an iPhone have been tried. (2026-12-26)
- [ ] **Earth:** show terrain on the land. Where no sunlight falls, show the lights of cities. Several labs show Earth, and so
  does the opening page. (2026-12-26)
  - *Now:* the land is flat, drawn from outlines. Terrain and city lights would each need a source we may use.

## Better 3D scenes in general

From a list by a 3D game expert that the owner passed on, sorted by what suits these labs. (2026-12-26)

**Try it on the electric car first**, in the order below, because even a great model looks fake in flat light. Compare before and
after, and measure the speed, before any other lab gets it.

- [ ] **1. Light:** one warm sun with soft shadows, about 30 to 40° above the horizon (proposed). The expert said 14°, but such long shadows
  would cover what the lab explains.
- [ ] **2. Filmic colours (ACES tone mapping):** a trial, in daylight scenes only. It shifts every colour, and ours carry meaning.
  - *Now:* there is no tone mapping.
- [ ] **3. Surfaces:** break up flat colours on roads, grass and walls with large soft patches and fine grain, with no repeats that show.
  Give the road small cracks that catch the light (a normal map), and make each material as rough or smooth as the real one.
  - *Now:* only the land has a fine relief.
- [ ] **4. Darker corners:** shade in corners and wheel arches (ambient occlusion), baked into the models in Blender.
- [ ] **5. Shiny paint:** a clear coat on the car's paint, together with the more detailed car under "3. Electric car".
- [ ] **6. Glow:** only on things that really shine, such as lamps and lightning, and without redrawing the whole screen.

**Left out for now:** reflections in the road, puddles, light rays, and shade or motion blur worked out over the whole screen. They cost too much:
without a graphics chip, the labs with landscapes draw only about 20 to 35 frames a second (**measured**,
[PLAN-LANDSCAPES.md](PLAN-LANDSCAPES.md)). Simple haze and the blurred wheels stay as they are.

## Single labs

The owner's notes, all from 2026-12-26. *Now* is what the code does today.

### 3. Electric car

- [ ] Make the car more realistic, above all the lights, windows and wheels.

### 4. Wind turbine

- [ ] Make the water of the river flow more realistically.
- [ ] The single piece of land looks a bit off against the clouds and the sky. Make them belong together.

### 5. Plane in a storm

- [ ] **Fix the plane's model**, so that its parts join at every zoom. Limit the zoom only if something still looks wrong up close.
  - [ ] Join the upright wing tips to the wings. *Now:* they float above them, with a gap of 0.75% of the plane's length (**measured**).
  - [ ] Hang the engines from the wings with a visible mount. *Now:* there is none, and a thin gap shows between engine and wing.
  - [ ] Blend the wings and the tail into the body. *Now:* they are flat plates pushed into it, with a hard line where they meet.
  - [ ] Give the wings and the tail a rounded front edge and a thin back edge. *Now:* they are equally thick all over, with square edges.
  - [ ] Check that the windows and the cockpit glass lie cleanly on the body when seen up close.
  - *Watch out:* the solver has the same body and wings in pieces. If the outline changes, both have to match.
- [ ] Make the lightning slightly faster.
  - *Now:* the stroke is shown hundreds of times slower than real, and the lab says so. That label has to stay true.

### 10. Free kick

- [ ] Make the ball more realistic.
- [ ] Make it easier to see the net respond when the ball hits it.
  - *Now:* the newest net bulges and swings back, but the owner could barely notice it. A ball that meets it at 20 m/s pushes it
    about 0.55 m out in 0.08 s, and the wave is nearly gone after a second (worked out from the code).
  - *Ideas:* a softer net that gives way further, and a wave that lasts longer. The closer camera is in the next item.
- [ ] **The kick and the goal, as in a football game.** One item, to be planned together:
  - The player runs up and strikes the ball as in real life, to suit the angle, height and so on.
  - When the ball goes in, the camera moves closer to the goal, or time slows down for a moment, so that you see the net move.
  - *Now:* there is no run-up. The scene starts as the foot meets the ball, and every kick uses the same movement.

### Gyroscope, "In the real world": the space station

- [ ] The station is too simple. Add details, and join its pieces together.
- [ ] The spinning wheels look disconnected, as if they float.
  - *Now:* they are drawn enlarged on a tray above the station, with two lines to where they really are.

## The site: opening page, page of labs

Nothing yet.

## Already in a plan

Their details are in [PLAN-LANDSCAPES.md](PLAN-LANDSCAPES.md). Don't repeat them here.

- **Lab 4, wind turbine:** gusts, softer ribbons of wind, and whirls behind the blades.
