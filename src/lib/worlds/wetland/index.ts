// Kopački rit: a wetland in the afternoon, with a pond across the middle,
// reeds, water lilies, willows, and butterflies over the grass. Fish jump out of the pond, storks fly over, and
// now and then it rains, with a rainbow after. A touch drops crumbs and rings the water.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

export const wetland: LandWorld = {
	id: 'wetland',
	species,
	scene: {
		sky: {
			top: '#6fb7e8',
			horizon: '#f6efd2',
			sun: { x: 0.2, y: 0.32, colour: '#fff3c4', size: 0.047 },
			clouds: { count: 6, colour: '#ffffff', shade: '#d0dce6' }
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
		drift: {
			kind: 'butterflies',
			count: 16,
			colours: ['#ffd84d', '#ffffff', '#ff9ec4', '#8fd3ff', '#ffa94d']
		},
		happenings: [{ kind: 'jump' }, { kind: 'flock', bird: 'stork' }, { kind: 'rain' }],
		light: { sun: [-5, 7, 5], colour: '#fff1d0', ambient: '#e3edcf' }
	},
	touch: { food: { colours: ['#e9c46a', '#d9a84e'], look: 'pellet' }, burst: 'ripple' }
};
