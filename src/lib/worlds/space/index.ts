// Space: no ground and no weight, planets far off, and stars that
// twinkle. Shooting stars flash by, now and then a comet glides past or a shower of meteors falls. A touch
// leaves little stars for the creatures and a burst of sparkles.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

export const space: LandWorld = {
	id: 'space',
	species,
	scene: {
		sky: {
			top: '#070a26',
			horizon: '#2b1a5c',
			stars: 1.6,
			sun: { x: 0.82, y: 0.17, colour: '#fff1c4', size: 0.034 }
		},
		fog: '#1a1440',
		// Fewer ringed planets than kinds of planet, so the ringed planet that a child coloured stands out.
		props: [
			{ kind: 'planet', count: 1, colours: ['#ff8fc8', '#c86bfa', '#ffc1e3'] },
			{ kind: 'planet', count: 2, colours: ['#ff9f6b', '#ffd27a', '#d96b5a'], ring: '#f3d9a8' },
			{ kind: 'planet', count: 2, colours: ['#6bc7ff', '#4f7cff', '#9fe8ff'] }
		],
		drift: { kind: 'stars', count: 260, colours: ['#ffffff', '#cfe3ff', '#fff3c4'] },
		happenings: [{ kind: 'shooting-star' }, { kind: 'comet' }, { kind: 'meteor-shower' }],
		light: { sun: [5, 4, 8], colour: '#ffffff', ambient: '#b9b6ff' }
	},
	touch: { food: { colours: ['#fff3a0', '#ffe066'], look: 'star' }, burst: 'sparkles' }
};
