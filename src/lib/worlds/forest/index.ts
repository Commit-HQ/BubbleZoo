// PROTOTYPE (branch prototip/svjetovi). The forest in autumn: a clearing among trees and pines, with
// mushrooms, ferns and falling leaves. A touch drops acorns and berries and shakes down leaves.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

const hr: Record<string, [string, string]> = {
	hedgehog: ['Jež', 'Stigao je novi jež.'],
	squirrel: ['Vjeverica', 'Stigla je nova vjeverica.'],
	fox: ['Lisica', 'Stigla je nova lisica.'],
	'tawny-owl': ['Sova', 'Stigla je nova sova.'],
	deer: ['Srna', 'Stigla je nova srna.'],
	'brown-bear': ['Smeđi medvjed', 'Stigao je novi smeđi medvjed.']
};
const en: Record<string, string> = {
	hedgehog: 'Hedgehog',
	squirrel: 'Squirrel',
	fox: 'Fox',
	'tawny-owl': 'Tawny owl',
	deer: 'Deer',
	'brown-bear': 'Brown bear'
};

export const forest: LandWorld = {
	id: 'forest',
	emoji: '🦔',
	copy: {
		hr: {
			name: 'Šuma',
			alive: 'Oživi!',
			species: Object.fromEntries(Object.entries(hr).map(([id, [name]]) => [id, name])),
			arrived: (id) => hr[id]?.[1] ?? 'Stiglo je novo stvorenje.'
		},
		en: {
			name: 'The forest',
			alive: 'It’s alive!',
			species: en,
			arrived: (id) => `A new ${(en[id] ?? 'creature').toLowerCase()} has arrived.`
		}
	},
	species,
	scene: {
		sky: {
			top: '#8cc8e8',
			horizon: '#f1ecd0',
			sun: { x: 0.7, y: 0.25, colour: '#fff2c8', size: 22 }
		},
		fog: '#e9ead2',
		ground: { near: '#8f9f4a', far: '#a7ad6a', speckles: '#c98a3d' },
		hills: { colours: ['#4f7a45', '#6d9058', '#94ab7c'], height: 2.0 },
		props: [
			{ kind: 'tree', count: 6, colour: '#d98a3a', trunk: '#6b4a2f' },
			{ kind: 'tree', count: 4, colour: '#c75a34', trunk: '#6b4a2f' },
			{ kind: 'tree', count: 3, colour: '#e3b542', trunk: '#6b4a2f' },
			{ kind: 'pine', count: 8, colour: '#2f5d3f' },
			{ kind: 'mushroom', count: 6, colour: '#d94a3a' },
			{ kind: 'fern', count: 6, colour: '#5f8f3f' },
			{ kind: 'bush', count: 5, colour: '#6f9a45' },
			{ kind: 'rock', count: 3, colour: '#8c8a7a' }
		],
		drift: { kind: 'leaves', count: 90, colours: ['#e8a33d', '#d9552b', '#c9b03d'] },
		light: { sun: [5, 8, 4], colour: '#fff0d6', ambient: '#e8e2c8' }
	},
	touch: { food: { colours: ['#8a5a2b', '#c0392b'], look: 'pellet' }, burst: 'leaves' }
};
