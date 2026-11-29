// PROTOTYPE (branch prototip/svjetovi). Kopački rit: a wetland in the afternoon, with a pond across the middle,
// reeds, water lilies and willows. A touch drops crumbs and rings the water.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

const hr: Record<string, [string, string]> = {
	frog: ['Žaba', 'Stigla je nova žaba.'],
	duck: ['Patka', 'Stigla je nova patka.'],
	stork: ['Roda', 'Stigla je nova roda.'],
	dragonfly: ['Vretenac', 'Stigao je novi vretenac.'],
	'pond-turtle': ['Barska kornjača', 'Stigla je nova barska kornjača.']
};
const en: Record<string, string> = {
	frog: 'Frog',
	duck: 'Duck',
	stork: 'Stork',
	dragonfly: 'Dragonfly',
	'pond-turtle': 'Pond turtle'
};

export const wetland: LandWorld = {
	id: 'wetland',
	emoji: '🐸',
	copy: {
		hr: {
			name: 'Kopački rit',
			alive: 'Oživi!',
			species: Object.fromEntries(Object.entries(hr).map(([id, [name]]) => [id, name])),
			arrived: (id) => hr[id]?.[1] ?? 'Stiglo je novo stvorenje.'
		},
		en: {
			name: 'Kopački rit wetland',
			alive: 'It’s alive!',
			species: en,
			arrived: (id) => `A new ${(en[id] ?? 'creature').toLowerCase()} has arrived.`
		}
	},
	species,
	scene: {
		sky: {
			top: '#6fb7e8',
			horizon: '#f6efd2',
			sun: { x: 0.2, y: 0.32, colour: '#fff3c4', size: 24 }
		},
		fog: '#eef0d8',
		ground: { near: '#8cc35a', far: '#a9c97a', speckles: '#76ad48' },
		water: { colour: '#4f9fb8', from: -3.2, to: 0.6 },
		hills: { colours: ['#6f9b5a', '#8fb07a', '#b4c79c'], height: 1.4 },
		// The props are scattered by a seeded random, so their order and counts decide where each one lands: these
		// put the reeds on the pond's near bank at the sides, where they frame the pond instead of hiding creatures.
		props: [
			{ kind: 'rock', count: 1, colour: '#a9a48f' },
			{ kind: 'tree', count: 7, colour: '#9cc06a', trunk: '#7a6248' },
			{ kind: 'reed', count: 11, colour: '#7aa24a' },
			{ kind: 'lily', count: 14, colour: '#3f8f4a', flower: '#ffb3d1' }
		],
		drift: { kind: 'fireflies', count: 40, colours: ['#fff3a0'] },
		light: { sun: [-5, 7, 5], colour: '#fff1d0', ambient: '#e3edcf' }
	},
	touch: { food: { colours: ['#e9c46a', '#d9a84e'], look: 'pellet' }, burst: 'ripple' }
};
