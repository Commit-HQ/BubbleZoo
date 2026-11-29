import { expect, it } from 'vitest';
import { species, speciesById } from '#lib/sea/species.ts';
import { AR } from './aruco/aruco.js';
import { DICTIONARY, markerId, markerOf, pageSvg } from './sheet.ts';

const words = {
	title: 'Fish',
	name: 'Name:',
	steps: ['Colour it.', 'Show it.', 'It swims!'] as [string, string, string],
	footer: 'BubbleZoo'
};

it('keeps every species’ number, which the sheets already printed carry in their markers', () => {
	// A sheet is known by its markers alone, so a species keeps its number for good, and a new species takes the
	// next one (docs/adr/0002-a-sheet-that-names-itself.md).
	expect(species.map(({ id, index }) => [id, index])).toEqual([
		['fish', 0],
		['dolphin', 1],
		['octopus', 2],
		['jellyfish', 3],
		['turtle', 4],
		['seahorse', 5]
	]);
});

it('gives every corner of every sheet a marker of its own, from the dictionary', () => {
	const { codeList } = new AR.Dictionary(DICTIONARY) as unknown as { codeList: string[] };
	const ids = species.flatMap((s) => [0, 1, 2, 3].map((corner) => markerId(s.index, corner)));
	expect(new Set(ids).size).toBe(ids.length);
	expect(Math.max(...ids)).toBeLessThan(codeList.length);
	for (const s of species)
		for (const corner of [0, 1, 2, 3])
			expect(markerOf(markerId(s.index, corner))).toEqual({ speciesIndex: s.index, corner });
});

it('prints four markers and the words, escaped', () => {
	const svg = pageSvg(speciesById.fish, { ...words, title: 'Fish <&> "x"' });
	expect(svg.match(/width="20" height="20"/g)).toHaveLength(4);
	expect(svg).toContain('Fish &lt;&amp;&gt; "x"');
	expect(svg).not.toContain('<&>');
	expect(svg).toContain('>It swims!</tspan>');
});
