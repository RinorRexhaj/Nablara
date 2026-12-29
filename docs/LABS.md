# LABS.md

How the 54 labs that followed lab 1 were chosen, and which ones could come next. What a lab must be is in
[PRODUCT.md](PRODUCT.md). How to write one is in [labs/collection/README.md](../labs/collection/README.md).

**The owner asked for 50 more labs, mostly physics, with some astronomy and chemistry.** 166 questions were compared on
2026-12-26. The four labs already planned were built too, so they don't count toward the 50.

**All 54 work, and 22 of them rest since 2026-12-29.** The owner asked for that ([DECISIONS.md](DECISIONS.md)). The page of labs
shows the other 32 and lab 1 under seven subjects, in the order of [`catalogue.ts`](../labs/collection/src/catalogue.ts). The list
`ARCHIVED` there says which ones rest. They still count as chosen below. Nobody without a physics background has tried them yet.

## How they were ranked

A question had to pass all of these first:

- Depth matters: it isn't a flat topic (PRODUCT.md).
- The physics can run live, and there is an exact answer to check it against.
- A real example runs on the same physics.
- It works without sound, and needs no data or training from outside.

Then each was scored from 0 to 5. The scores are a **judgement**, not a measurement. Two labs a few points apart are equal.

| Column | What it asks | Weight |
| --- | --- | --- |
| Asked | Do curious people wonder about this? | 3 |
| 3D | How much is lost in a flat picture? | 2 |
| Real | Is the real example one that people know? | 2 |
| Doing | Is there something to try, not only to watch? | 2 |
| Check | How exact is the check on the physics? | 1 |
| Overlap | Points off if a lab higher up already shows the same idea | −3 |
| Views | Visits to the English Wikipedia article on the subject in 60 days, on a log scale, as a tie-breaker (**sourced**, Wikimedia, 2026-12-26) | 1 |

Room was kept for each kind: about 30 physics, 9 space, 4 chemistry, 3 Earth and 4 body. So some labs passed others with a
slightly higher score.

## Chosen

| Rank | Question | Subject | Score | Asked | 3D | Check | Real | Doing | Overlap | Views |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Where should you put your Wi-Fi router? | Physics | 97 | 5 | 5 | 4 | 5 | 5 | 0 | 101,064 |
| 2 | What does a black hole look like? | Space | 96 | 5 | 5 | 5 | 5 | 4 | 0 | 254,316 |
| 3 | How do we know what is inside the Earth? | Earth | 96 | 5 | 5 | 5 | 5 | 4 | 0 | 157,178 |
| 4 | Why doesn’t the space station fall down? | Space | 95 | 5 | 5 | 5 | 5 | 5 | 0 | 15,705 |
| 5 | Why is it hot in summer? | Space | 95 | 5 | 5 | 5 | 5 | 4 | 0 | 70,075 |
| 6 | How do fireworks get their colours and shapes? | Chemistry | 95 | 5 | 5 | 4 | 5 | 5 | 0 | 27,749 |
| 7 | Why can you never reach the end of a rainbow? | Physics | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 56,025 |
| 8 | How does your phone know where you are? | Physics | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 50,565 |
| 9 | Why does the Moon change its shape? | Space | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 49,207 |
| 10 | How can a magnet take a picture of your brain? | Body | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 47,540 |
| 11 | How do we find planets we can’t see? | Space | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 46,372 |
| 12 | Why does a compass point north? | Physics | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 45,118 |
| 13 | Why do hurricanes almost never form near the equator? | Earth | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 44,943 |
| 14 | Why does a microwave need a turning plate? | Physics | 94 | 5 | 5 | 5 | 5 | 4 | 0 | 42,540 |
| 15 | How do you bend a free kick around a wall? | Physics | 93 | 5 | 5 | 4 | 5 | 5 | 0 | 13,946 |
| 16 | Why isn’t there an eclipse every month? | Space | 93 | 5 | 5 | 5 | 5 | 4 | 0 | 34,112 |
| 17 | How can a swinging weight prove that the Earth turns? | Physics | 93 | 5 | 5 | 5 | 5 | 4 | 0 | 33,117 |
| 18 | How does an engine turn fire into motion? | Physics | 93 | 5 | 5 | 5 | 5 | 4 | 0 | 32,420 |
| 19 | Why is the sky blue and the sunset red? | Physics | 93 | 5 | 5 | 5 | 5 | 4 | 0 | 28,142 |
| 20 | Why is diamond hard and pencil lead soft? | Chemistry | 93 | 5 | 5 | 4 | 5 | 4 | 0 | 66,215 |
| 21 | Why is a slightly narrower artery so dangerous? | Body | 93 | 5 | 4 | 5 | 5 | 4 | 0 | 156,485 |
| 22 | Why don’t you fall out at the top of a loop? | Physics | 93 | 5 | 4 | 5 | 5 | 5 | 0 | 24,711 |
| 23 | How can a space station turn without fuel? | Physics | 93 | 5 | 5 | 5 | 5 | 4 | 0 | 24,159 |
| 24 | Why does a sonic boom come after the plane? | Physics | 93 | 5 | 5 | 5 | 5 | 4 | 0 | 22,797 |
| 25 | Why are there two tides a day? | Space | 92 | 5 | 5 | 4 | 5 | 4 | 0 | 42,929 |
| 26 | How can lightning hit a plane and not hurt the people inside? | Physics | 92 | 5 | 5 | 4 | 5 | 4 | 0 | 40,145 |
| 27 | Why is the three-body problem so hard? | Space | 91 | 5 | 5 | 5 | 4 | 4 | 0 | 81,423 |
| 28 | How does a nuclear reactor keep from running away? | Physics | 91 | 5 | 5 | 4 | 5 | 4 | 0 | 29,016 |
| 29 | Why does the room keep spinning after you stop? | Body | 91 | 5 | 5 | 5 | 5 | 4 | 0 | 10,885 |
| 30 | What turns the wheels of an electric car? | Physics | 91 | 5 | 5 | 4 | 5 | 4 | 0 | 24,219 |
| 31 | Why don’t ships notice a tsunami passing under them? | Earth | 91 | 5 | 4 | 5 | 5 | 4 | 0 | 57,086 |
| 32 | What happens when two galaxies collide? | Space | 90 | 5 | 5 | 4 | 5 | 4 | 0 | 16,126 |
| 33 | How does a wind turbine make electricity? | Physics | 90 | 5 | 5 | 4 | 5 | 4 | 0 | 15,863 |
| 34 | How do doctors look inside you without cutting? | Body | 90 | 5 | 4 | 5 | 5 | 4 | 0 | 38,659 |
| 35 | Why did a probe to the Sun’s poles fly to Jupiter first? | Space | 90 | 4 | 5 | 5 | 5 | 5 | 0 | 14,664 |
| 36 | Why does a siren change its note as it passes? | Physics | 90 | 5 | 4 | 5 | 5 | 4 | 0 | 31,401 |
| 37 | How does a fridge make cold? | Physics | 89 | 5 | 4 | 5 | 5 | 4 | 0 | 30,800 |
| 38 | Why do skaters spin faster when they pull their arms in? | Physics | 89 | 5 | 4 | 5 | 5 | 4 | 0 | 27,785 |
| 39 | What does an atom really look like? | Physics | 89 | 5 | 5 | 5 | 4 | 4 | 0 | 27,042 |
| 40 | How do glasses make a blurry world sharp? | Physics | 89 | 5 | 4 | 5 | 5 | 4 | 0 | 25,069 |
| 41 | How does light carry the internet under the sea? | Physics | 89 | 5 | 4 | 5 | 5 | 4 | 0 | 24,608 |
| 42 | How can a boat sail against the wind? | Physics | 89 | 5 | 4 | 4 | 5 | 5 | 0 | 9,342 |
| 43 | What is heat, really? | Physics | 89 | 5 | 5 | 5 | 4 | 4 | 0 | 23,181 |
| 44 | Why does a mirror swap left and right, but not up and down? | Physics | 89 | 5 | 5 | 5 | 4 | 4 | 0 | 22,718 |
| 45 | Can a singer really break a glass? | Physics | 89 | 5 | 4 | 5 | 5 | 4 | 0 | 22,069 |
| 47 | Why does a steel ship float? | Physics | 88 | 5 | 4 | 5 | 5 | 4 | 0 | 18,377 |
| 48 | How does a pool player make the ball come back? | Physics | 88 | 4 | 5 | 4 | 5 | 5 | 0 | 18,049 |
| 49 | How does a drone steer with only four propellers? | Physics | 88 | 4 | 5 | 5 | 5 | 5 | 0 | 6,715 |
| 50 | How does a cat land on its feet? | Physics | 88 | 5 | 5 | 4 | 5 | 4 | 0 | 6,102 |
| 51 | How can a wing hold up a jumbo jet? | Physics | 87 | 5 | 4 | 5 | 5 | 4 | 0 | 10,571 |
| 52 | Why do snowflakes have six sides? | Chemistry | 87 | 5 | 4 | 4 | 5 | 4 | 0 | 26,050 |
| 53 | How do you steer a hot-air balloon? | Physics | 87 | 4 | 4 | 5 | 5 | 5 | 0 | 24,743 |
| 56 | How can one particle go through two holes? | Physics | 87 | 5 | 4 | 5 | 4 | 4 | 0 | 51,431 |
| 65 | How does a battery push electricity? | Chemistry | 85 | 5 | 3 | 4 | 5 | 4 | 0 | 43,602 |

## Next in line

| Rank | Question | Subject | Score | Asked | 3D | Check | Real | Doing | Overlap | Views |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 46 | Where can you park a space telescope? | Space | 89 | 4 | 5 | 5 | 5 | 4 | 0 | 55,251 |
| 54 | Why does a boomerang come back? | Physics | 87 | 5 | 5 | 4 | 4 | 4 | 0 | 23,455 |
| 55 | How can more sound make silence? | Physics | 87 | 5 | 4 | 5 | 5 | 4 | 0 | 8,221 |
| 57 | Why do telescopes keep getting bigger? | Physics | 87 | 4 | 5 | 5 | 5 | 4 | 0 | 17,935 |
| 58 | What would you see at nearly the speed of light? | Space | 86 | 5 | 5 | 5 | 3 | 4 | 0 | 34,365 |
| 59 | How can a flat dish follow a satellite without moving? | Physics | 86 | 4 | 5 | 5 | 5 | 4 | 0 | 12,859 |
| 60 | Why are bridges built from triangles? | Physics | 86 | 4 | 4 | 5 | 5 | 5 | 0 | 11,399 |
| 61 | How can two wheels on one car turn at different speeds? | Physics | 86 | 4 | 5 | 5 | 5 | 4 | 0 | 10,245 |
| 62 | Is everything moving away from us? | Space | 85 | 5 | 5 | 5 | 4 | 3 | 0 | 24,259 |
| 63 | How does the LHC keep its particles on track? | Physics | 85 | 5 | 5 | 5 | 4 | 4 | -1 | 58,623 |
| 64 | Why can’t anyone predict next month’s weather? | Physics | 85 | 5 | 4 | 4 | 4 | 4 | 0 | 52,119 |
| 66 | What would happen if a moon came too close? | Space | 85 | 4 | 5 | 4 | 5 | 4 | 0 | 16,825 |
| 67 | Why are salt crystals little cubes? | Chemistry | 85 | 4 | 5 | 5 | 4 | 4 | 0 | 39,239 |
| 68 | How could a trebuchet throw a stone over 200 metres? | Physics | 84 | 4 | 3 | 5 | 5 | 5 | 0 | 34,036 |
| 69 | Why does ice float? | Chemistry | 84 | 5 | 4 | 4 | 5 | 3 | 0 | 31,776 |
| 70 | How do polarised sunglasses kill the glare? | Physics | 84 | 4 | 5 | 5 | 5 | 4 | 0 | 4,876 |
| 71 | How does a robot arm find your cup? | Physics | 83 | 4 | 5 | 5 | 5 | 4 | 0 | 2,909 |
| 72 | Why does a magnet fall so slowly through a copper pipe? | Physics | 83 | 4 | 4 | 5 | 5 | 4 | 0 | 16,348 |
| 73 | How can a trace of gas warm a planet? | Earth | 83 | 5 | 3 | 4 | 5 | 4 | 0 | 16,301 |
| 74 | Why does a comet have two tails? | Space | 83 | 4 | 5 | 4 | 5 | 3 | 0 | 35,915 |
| 75 | How can a train float? | Physics | 82 | 4 | 4 | 4 | 5 | 4 | 0 | 34,599 |
| 76 | What stops radiation? | Physics | 82 | 5 | 4 | 5 | 4 | 4 | 0 | 4,559 |
| 77 | Why does a spinning wing nut flip over by itself in space? | Physics | 82 | 4 | 5 | 5 | 4 | 4 | 0 | 10,753 |
| 78 | Why is a water molecule bent? | Chemistry | 82 | 4 | 5 | 5 | 4 | 4 | 0 | 10,664 |
| 79 | How does a phone charge without a wire? | Physics | 82 | 4 | 4 | 5 | 5 | 4 | 0 | 9,344 |
| 80 | How could a space station make its own gravity? | Physics | 81 | 4 | 5 | 5 | 4 | 4 | 0 | 8,014 |
| 81 | Why does lightning strike tall things? | Earth | 81 | 5 | 5 | 3 | 5 | 3 | -1 | 40,996 |
| 82 | How did Gaudi design a church with string and weights? | Physics | 81 | 4 | 5 | 4 | 5 | 3 | 0 | 15,703 |
| 83 | How does an ultrasound scan see a baby? | Body | 81 | 4 | 4 | 4 | 5 | 4 | 0 | 14,848 |
| 84 | What makes a tornado spin so fast? | Earth | 80 | 5 | 5 | 4 | 4 | 3 | -1 | 77,472 |

The other 63 scored lower.

## Ruled out

| Question | Why |
| --- | --- |
| How can a computer read your handwriting? | Needs data or training from outside |
| Why does a guitar sound like a guitar? | Only makes sense with sound, which is undecided |
| Do heavy things fall faster? | Flat, so 3D adds nothing |
| What is a quantum computer? | No everyday example that runs on the same calculation |
| What would a four-dimensional ball look like? | No everyday example that runs on the same calculation |
| Why does metal feel colder than wood? | Flat, so 3D adds nothing |
| How do circuits work? | Flat, so 3D adds nothing |
| How does a chip count? | Flat, so 3D adds nothing |
| Why do traffic jams appear from nothing? | Flat, so 3D adds nothing |
| How does a disease spread? | Flat, so 3D adds nothing |
| How do we know how old a mummy is? | Flat, so 3D adds nothing |
| What is quantum entanglement? | No everyday example that runs on the same calculation |
| How do secret codes work? | Flat, so 3D adds nothing |
| Why do cables always tangle? | No honest live calculation with an exact check |
| How do fireflies flash together? | Flat, so 3D adds nothing |
| Why does a falling slinky hang in the air? | Flat, so 3D adds nothing |
| Why does the Sun have spots? | No honest live calculation with an exact check |
| Why are golf balls dimpled? | No honest live calculation with an exact check |
| Why does popcorn pop? | Flat, so 3D adds nothing |
