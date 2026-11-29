// Every world BubbleZoo has, and every species of every world by its permanent number, so a sheet from any world
// is known by its markers (docs/adr/0002-a-sheet-that-names-itself.md). Light enough for the scanning worker:
// drawings and plain data, no words and no scenes; the words are in src/lib/i18n, through words.ts.

import { dinosaurs } from './dinosaurs/index.ts';
import { forest } from './forest/index.ts';
import { sea } from './sea.ts';
import { space } from './space/index.ts';
import type { Figure, LandWorld, World, WorldId } from './types.ts';
import { wetland } from './wetland/index.ts';
import { winter } from './winter/index.ts';

export type { Figure, LandWorld, World, WorldId } from './types.ts';

export const worlds: World[] = [sea, winter, wetland, space, forest, dinosaurs];

export const worldById = Object.fromEntries(worlds.map((world) => [world.id, world])) as Record<
	WorldId,
	World
>;

export function isWorld(value: unknown): value is WorldId {
	return typeof value === 'string' && value in worldById;
}

export function isLand(world: World): world is LandWorld {
	return world.id !== 'sea';
}

/** Every species of every world, by number. */
export const allSpecies: Figure[] = worlds
	.flatMap((world) => world.species)
	.sort((a, b) => a.index - b.index);

/** One more than the highest species number: the markers the scanner looks for are below 4 × this. */
export const speciesCount = Math.max(...allSpecies.map((s) => s.index)) + 1;

export const speciesByIndex = new Map(allSpecies.map((s) => [s.index, s]));
export const speciesById = new Map(allSpecies.map((s) => [s.id, s]));

const homes = new Map(worlds.flatMap((world) => world.species.map((s) => [s.id, world])));

/** The world a species lives in. */
export function worldOf(id: string): World {
	return homes.get(id) ?? sea;
}

/** The colours a world is shown in where it's chosen: its sky's, from the top down. */
export function skyOf(world: World): [string, string] {
	return isLand(world) ? [world.scene.sky.top, world.scene.sky.horizon] : ['#3fa9d8', '#06244f'];
}
