# Worlds (prototype)

On the branch `prototip/svjetovi`, BubbleZoo has more worlds than the sea: winter, the Kopački rit wetland, space, the forest, and dinosaurs. They're prototypes, to see which worlds children and teachers want and how they should feel, before any of them is finished the way the sea is. A grown-up chooses the world in the settings, behind the sum; `?world=winter` in the address opens one directly, for trying them out. The sheets page shows each world's sheets behind a row of tabs.

## The worlds

| World       | Numbers | Its creatures, how they get around, and what a touch makes them do                                                                                                      |
| ----------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The sea     | 0–5     | fish, dolphin, octopus, jellyfish, turtle, seahorse (its own engine)                                                                                                    |
| Winter      | 6–11    | penguin (waddles; slides off), snowman (hops; puffs up), polar bear (walks; rolls), reindeer (walks; jumps), snowy owl (flies; spins), hare (hops; flips)               |
| Kopački rit | 12–16   | frog (hops; jumps), duck (paddles; wiggles), white stork (wades; jumps), dragonfly (flies; spins), pond turtle (walks slowly; hides)                                    |
| Space       | 18–23   | rocket (floats; dashes), astronaut (floats; flips), alien (floats; wiggles), UFO (floats; glows), ringed planet (floats; spins), comet (floats; dashes)                 |
| The forest  | 24–29   | hedgehog (walks; rolls), squirrel (hops; flips), fox (walks; dashes off), tawny owl (flies; spins), deer (walks; jumps), brown bear (walks; roars)                      |
| Dinosaurs   | 30–35   | T-rex (walks; roars), triceratops (walks; charges), brachiosaurus (walks; grows), stegosaurus (walks; wiggles), pterodactyl (flies; flips), baby dinosaur (hops; jumps) |

Number 17 is free: a carp didn't suit the wetland, where a paddler sits upright on the water.

## A world is data

A world other than the sea is plain data in `src/lib/worlds/<world>/` (`index.ts` and `species.ts`), described by the types in `src/lib/worlds/types.ts`:

- **Its species**: each one's drawing, as the sea's are (shapes, inner lines, eyes, mouth), and how it moves (`motion`): walking on legs that swing, hopping, flying on wings that flap, floating without weight, or paddling in water, with an optional tail that wags and a head that nods. And what it does when a child touches it (`reaction`): jump, spin, flip, roll, wiggle, grow, dash, hide, glow, or roar.
- **Its scene**: the sky, the ground, a strip of water, rows of hills, props scattered around (pines, trees, palms, bushes, rocks, reeds, lilies, ferns, mushrooms, a volcano, planets, a snowman, an igloo), and small things in the air (snow, leaves, fireflies, stars, dust, embers), with the light.
- **Its touch**: the food a touch drops for the creatures (a pellet, a carrot, a leaf, or a little star) and what bursts where a finger lands.
- **Its words**: the world's name and each species' name, in Croatian and English, the sentence said to screen readers when one arrives, and the word for "it's alive" on its sheets and in the porthole.

The land engine in `src/lib/land` draws every such world: `stage.ts` holds the scene, the touches, and the creatures, as the sea's `aquarium.ts` does; `critter.ts` moves a creature, bending its body in the vertex shader by its `motion`; `scenery.ts` builds the scenery from the data; `particles.ts` draws the air's small things and the food. The creatures' bodies are made from their outlines exactly as the sea's are (`src/lib/sea/mesh.ts`), and their textures the same way (`src/lib/sea/paint.ts`).

## Species numbers

Every species of every world has its own number, which its sheets carry in their markers, so a sheet is known whichever world is on the screen ([ADR 0002](adr/0002-a-sheet-that-names-itself.md)). Each world has a block of six: the sea 0 to 5, winter 6 to 11, the wetland 12 to 17, space 18 to 23, the forest 24 to 29, and dinosaurs 30 to 35. `src/lib/worlds/worlds.test.ts` checks that no two species share a number or an id. A sheet of a creature from another world than the one on the screen isn't added: the porthole says which world it lives in.

The numbers become permanent once sheets are printed for real, which these prototypes' sheets aren't meant to be yet: until a world is finished, its numbers can still change.

## Adding a world

1. Add its id to `WorldId` in `src/lib/worlds/types.ts`, and a folder with `index.ts` and `species.ts`, following `winter/`.
2. Give its species the next free block of numbers, and register it in `src/lib/worlds/index.ts`.
3. Look at its sheets and its scene: the sheets with `pageSvg`, and the world at `/?world=<id>`, with `npm run fake-camera -- <species>` to catch a sheet.

## Not yet

- Only the sea has its own engine with food that sinks, schools, and creatures made for water; the land engine is generic, so its creatures move in fewer, simpler ways.
- The worlds have no sounds of their own beyond a growl for a roar and a boing for a hop.
- Nothing is kept: changing the world lets the creatures on the screen go.
