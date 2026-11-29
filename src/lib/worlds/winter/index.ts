// PROTOTYPE (branch prototip/svjetovi). Winter: a snowy clearing among pines, with falling snow, an igloo,
// and creatures of the cold. A touch drops carrots and throws up a puff of snow.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

const hr: Record<string, [string, string]> = {
	penguin: ['Pingvin', 'Stigao je novi pingvin.'],
	snowman: ['Snjegović', 'Stigao je novi snjegović.'],
	'polar-bear': ['Polarni medvjed', 'Stigao je novi polarni medvjed.'],
	reindeer: ['Sob', 'Stigao je novi sob.'],
	'snowy-owl': ['Snježna sova', 'Stigla je nova snježna sova.'],
	hare: ['Zec', 'Stigao je novi zec.']
};
const en: Record<string, string> = {
	penguin: 'Penguin',
	snowman: 'Snowman',
	'polar-bear': 'Polar bear',
	reindeer: 'Reindeer',
	'snowy-owl': 'Snowy owl',
	hare: 'Hare'
};

export const winter: LandWorld = {
	id: 'winter',
	emoji: '❄️',
	copy: {
		hr: {
			name: 'Zima',
			alive: 'Oživi!',
			species: Object.fromEntries(Object.entries(hr).map(([id, [name]]) => [id, name])),
			arrived: (id) => hr[id]?.[1] ?? 'Stiglo je novo stvorenje.'
		},
		en: {
			name: 'Winter',
			alive: 'It’s alive!',
			species: en,
			arrived: (id) => `A new ${(en[id] ?? 'creature').toLowerCase()} has arrived.`
		}
	},
	species,
	scene: {
		sky: {
			top: '#7fb2e5',
			horizon: '#e2f2ff',
			sun: { x: 0.78, y: 0.3, colour: '#fff6dc', size: 26 }
		},
		fog: '#e6f3ff',
		ground: { near: '#f8fbff', far: '#d9e9f7', speckles: '#e2edf9' },
		hills: { colours: ['#b6cfe6', '#c9dcef', '#dce8f5'], height: 2.4, snow: '#ffffff' },
		props: [
			{ kind: 'pine', count: 16, colour: '#2f6b4f', snow: true },
			{ kind: 'igloo', count: 1, colour: '#eaf4ff' },
			{ kind: 'rock', count: 4, colour: '#a9b8c9' }
		],
		drift: { kind: 'snow', count: 280, colours: ['#ffffff'] },
		light: { sun: [4, 8, 6], colour: '#fff4e0', ambient: '#d2e4ff' }
	},
	touch: { food: { colours: ['#ff8a3d'], look: 'carrot' }, burst: 'snow' }
};
