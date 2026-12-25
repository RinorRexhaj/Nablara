# Prototype: steer a particle

A rough playable version of lab 1, made to answer one question: **does this idea appeal to someone with no physics
background?** It is throwaway code. Take the lessons into the real lab, not the files.

```bash
npm ci
npm run dev        # then open http://localhost:5181
npm test           # checks the physics against exact answers
```

1. **The idea:** launch a proton in an even magnetic field. Change the aim, magnet strength, speed and charge.
2. **In the real world:** the same physics at Earth's true scale. Trap the particle, then make the sky glow.

## What to watch when someone tries it

- Do they press launch and move a slider without being told to?
- Can they say, in their own words, why the lights are near the poles?
- Do they notice that the push is always sideways?
- Where do they get stuck or bored?

## What is real and what is rough

- The physics is computed live, using the reference kit's runner. Orbit radius is within 0.1% of theory at the slider
  corners, and speed stays constant around Earth.
- The textbook escape angle is 8.7°. Here it is about 13°, because this particle's spiral is unusually wide. The gap
  shrinks to 0.3° at a tenth of the speed.
- Left out: scrubbing, embedding, a full accessibility pass, screenshot tests, device testing, Blender apparatus.
- Vite is used here for convenience. It does not settle the project's tooling choice.
