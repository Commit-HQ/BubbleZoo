import { expect, it } from 'vitest';
import { messages } from '#lib/i18n/index.ts';
import { allSpecies, isLand, worlds } from './index.ts';

// Every world's species share one row of numbers, which printed sheets carry in their markers, so no two may
// share a number or an id (docs/adr/0002-a-sheet-that-names-itself.md).
it('gives every species of every world a number and an id of its own', () => {
	const numbers = allSpecies.map((s) => s.index);
	expect(new Set(numbers).size).toBe(numbers.length);
	const ids = allSpecies.map((s) => s.id);
	expect(new Set(ids).size).toBe(ids.length);
	// The markers' dictionary has enough for 62 of them, four each.
	expect(Math.max(...numbers)).toBeLessThan(62);
});

it('keeps each world’s species in its own block of numbers', () => {
	const blocks = { sea: 0, winter: 6, wetland: 12, space: 18, forest: 24, dinosaurs: 30 };
	for (const world of worlds)
		for (const s of world.species) {
			expect(s.index).toBeGreaterThanOrEqual(blocks[world.id]);
			expect(s.index).toBeLessThan(blocks[world.id] + 6);
		}
});

it('names every species, and says when one arrives, in both languages', () => {
	for (const locale of ['hr', 'en'] as const)
		for (const world of worlds) {
			const words = messages[locale].worlds[world.id];
			const ids = world.species.map((s) => s.id).sort();
			expect(Object.keys(words.species).sort()).toEqual(ids);
			expect(Object.keys(words.arrived).sort()).toEqual(ids);
		}
});

/** The box of an outline's paths: straight lines through points (M, L) and the arcs of circles (a). */
function bounds(paths: string[]) {
	let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
	const take = (x: number, y: number) => {
		[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
	};
	for (const path of paths) {
		const tokens = path.match(/[MLZa]|-?\d+(\.\d+)?/g)!;
		let [cx, cy] = [0, 0];
		let command = 'M';
		for (let i = 0; i < tokens.length;) {
			if (/[MLZa]/.test(tokens[i])) command = tokens[i++];
			if (command === 'Z') continue;
			if (command === 'a') {
				const [rx, ry, , , , dx, dy] = tokens.slice(i, i + 7).map(Number);
				take(cx + dx / 2 - rx, cy + dy / 2 - ry);
				take(cx + dx / 2 + rx, cy + dy / 2 + ry);
				[cx, cy] = [cx + dx, cy + dy];
				i += 7;
			} else {
				[cx, cy] = [Number(tokens[i]), Number(tokens[i + 1])];
				take(cx, cy);
				i += 2;
			}
		}
	}
	return [x0, y0, x1, y1];
}

it('draws every creature inside the drawing area, with its eyes inside its outline’s box', () => {
	for (const s of allSpecies) {
		const [x0, y0, x1, y1] = bounds(s.shapes);
		expect(x0, s.id).toBeGreaterThanOrEqual(0);
		expect(y0, s.id).toBeGreaterThanOrEqual(0);
		expect(x1, s.id).toBeLessThanOrEqual(1000);
		expect(y1, s.id).toBeLessThanOrEqual(560);
		for (const eye of s.eyes) {
			expect(eye.x, s.id).toBeGreaterThan(x0);
			expect(eye.x, s.id).toBeLessThan(x1);
			expect(eye.y, s.id).toBeGreaterThan(y0);
			expect(eye.y, s.id).toBeLessThan(y1);
		}
	}
});

it('puts every sun in the sky, above the hills, and not too big', () => {
	for (const world of worlds) {
		if (!isLand(world) || !world.scene.sky.sun) continue;
		const { x, y, size } = world.scene.sky.sun;
		expect(x, world.id).toBeGreaterThan(0);
		expect(x, world.id).toBeLessThan(1);
		expect(y, world.id).toBeGreaterThan(0);
		expect(y, world.id).toBeLessThan(0.36);
		expect(size, world.id).toBeGreaterThan(0.02);
		expect(size, world.id).toBeLessThan(0.08);
	}
});

// What happens now and then needs something in the world to happen with (src/lib/land/happenings.ts).
it('has something happen in every world, with what it needs there', () => {
	for (const world of worlds) {
		if (!isLand(world)) continue;
		const { scene } = world;
		const happenings = scene.happenings ?? [];
		expect(happenings.length, world.id).toBeGreaterThan(1);
		expect(new Set(happenings.map((h) => h.kind)).size, world.id).toBe(happenings.length);
		for (const happening of happenings) {
			if (happening.kind === 'herd')
				expect(world.species.map((s) => s.id)).toContain(happening.species);
			if (happening.kind === 'jump') expect(scene.water, world.id).toBeDefined();
			if (happening.kind === 'rain') expect(scene.sky.clouds, world.id).toBeDefined();
			if (happening.kind === 'eruption')
				expect(
					scene.props?.some((prop) => prop.kind === 'volcano'),
					world.id
				).toBe(true);
			if (happening.kind === 'gust') expect(['snow', 'leaves']).toContain(scene.drift?.kind);
		}
	}
});
