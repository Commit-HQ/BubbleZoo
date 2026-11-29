// PROTOTYPE (branch prototip/svjetovi). Every world BubbleZoo has, and every species of every world by its
// permanent number, so a sheet from any world is known by its markers (docs/adr/0002-a-sheet-that-names-itself.md).
// Light enough for the scanning worker: drawings and words, no scenes.

import type { Locale } from '#lib/i18n/locales.ts';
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

/** A species' name, a sheet's title, in a language. */
export function speciesName(locale: Locale, id: string) {
	return worldOf(id).copy[locale].species[id] ?? id;
}
