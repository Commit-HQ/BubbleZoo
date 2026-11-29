// PROTOTYPE (branch prototip/svjetovi). Space: no ground and no weight, planets far off, and stars that
// twinkle. A touch leaves little stars for the creatures and a burst of sparkles.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

const hr: Record<string, [string, string]> = {
	rocket: ['Raketa', 'Stigla je nova raketa.'],
	astronaut: ['Astronaut', 'Stigao je novi astronaut.'],
	alien: ['Svemirac', 'Stigao je novi svemirac.'],
	ufo: ['NLO', 'Stigao je novi NLO.'],
	'ringed-planet': ['Planet s prstenom', 'Stigao je novi planet s prstenom.'],
	comet: ['Komet', 'Stigao je novi komet.']
};
const en: Record<string, [string, string]> = {
	rocket: ['Rocket', 'A new rocket has arrived.'],
	astronaut: ['Astronaut', 'A new astronaut has arrived.'],
	alien: ['Alien', 'A new alien has arrived.'],
	ufo: ['UFO', 'A new UFO has arrived.'],
	'ringed-planet': ['Ringed planet', 'A new ringed planet has arrived.'],
	comet: ['Comet', 'A new comet has arrived.']
};
const names = (copy: Record<string, [string, string]>) =>
	Object.fromEntries(Object.entries(copy).map(([id, [name]]) => [id, name]));

export const space: LandWorld = {
	id: 'space',
	emoji: '🚀',
	copy: {
		hr: {
			name: 'Svemir',
			alive: 'Leti!',
			species: names(hr),
			arrived: (id) => hr[id]?.[1] ?? 'Stiglo je novo stvorenje.'
		},
		en: {
			name: 'Space',
			alive: 'It flies!',
			species: names(en),
			arrived: (id) => en[id]?.[1] ?? 'A new creature has arrived.'
		}
	},
	species,
	scene: {
		sky: {
			top: '#070a26',
			horizon: '#2b1a5c',
			stars: 1.6,
			sun: { x: 0.82, y: 0.17, colour: '#fff1c4', size: 14 }
		},
		fog: '#1a1440',
		// Fewer ringed planets than kinds of planet, so the ringed planet that a child coloured stands out.
		props: [
			{ kind: 'planet', count: 1, colours: ['#ff8fc8', '#c86bfa', '#ffc1e3'] },
			{ kind: 'planet', count: 2, colours: ['#ff9f6b', '#ffd27a', '#d96b5a'], ring: '#f3d9a8' },
			{ kind: 'planet', count: 2, colours: ['#6bc7ff', '#4f7cff', '#9fe8ff'] }
		],
		drift: { kind: 'stars', count: 260, colours: ['#ffffff', '#cfe3ff', '#fff3c4'] },
		light: { sun: [5, 4, 8], colour: '#ffffff', ambient: '#b9b6ff' }
	},
	touch: { food: { colours: ['#fff3a0', '#ffe066'], look: 'star' }, burst: 'sparkles' }
};
