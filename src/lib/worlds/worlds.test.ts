import { expect, it } from 'vitest';
import { allSpecies, speciesCount, worlds } from './index.ts';

// PROTOTYPE (branch prototip/svjetovi): every world's species share one row of numbers, which printed sheets
// carry in their markers, so no two may share a number or a name.
it('gives every species of every world a number and an id of its own', () => {
	const numbers = allSpecies.map((s) => s.index);
	expect(new Set(numbers).size).toBe(numbers.length);
	const ids = allSpecies.map((s) => s.id);
	expect(new Set(ids).size).toBe(ids.length);
	expect(speciesCount).toBeLessThanOrEqual(62);
});

it('keeps each world’s species in its own block of numbers', () => {
	const blocks = { sea: 0, winter: 6, wetland: 12, space: 18, forest: 24, dinosaurs: 30 };
	for (const world of worlds)
		for (const s of world.species) {
			expect(s.index).toBeGreaterThanOrEqual(blocks[world.id]);
			expect(s.index).toBeLessThan(blocks[world.id] + 6);
		}
});

it('names every species in both languages', () => {
	for (const world of worlds)
		for (const s of world.species) {
			expect(world.copy.hr.species[s.id], `${s.id} in Croatian`).toBeTruthy();
			expect(world.copy.en.species[s.id], `${s.id} in English`).toBeTruthy();
		}
});
