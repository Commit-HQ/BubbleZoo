// Dinosaurs: a warm, ancient valley with palms, ferns, and a smoking
// volcano, which erupts now and then, or when it's touched. Pterosaurs fly over, and a brachiosaurus walks by
// far off with her baby. A touch drops fresh leaves and raises a puff of dust.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

export const dinosaurs: LandWorld = {
	id: 'dinosaurs',
	species,
	scene: {
		sky: {
			top: '#f0a868',
			horizon: '#ffe3b0',
			sun: { x: 0.25, y: 0.22, colour: '#fff1c0', size: 0.058 },
			clouds: { count: 4, colour: '#fff3e2', shade: '#e9b98e' }
		},
		fog: '#f7dfb6',
		ground: { near: '#b9a764', far: '#c9b27a', speckles: '#9a8a4f' },
		hills: { colours: ['#a8794f', '#c09469', '#d9b48a'], height: 2.6 },
		props: [
			{ kind: 'volcano', count: 1, colour: '#6f4a3a', glow: '#ff7a2f' },
			{ kind: 'palm', count: 9, colour: '#5e9a3a' },
			{ kind: 'fern', count: 12, colour: '#4f8a35' },
			{ kind: 'bush', count: 6, colour: '#6f9e3c' },
			{ kind: 'rock', count: 5, colour: '#8c7a62' }
		],
		drift: { kind: 'embers', count: 30, colours: ['#ffb347', '#ff7a2f'] },
		happenings: [
			{ kind: 'eruption' },
			{ kind: 'herd', species: 'brachiosaurus' },
			{ kind: 'flock', bird: 'pterosaur' }
		],
		light: { sun: [-4, 7, 5], colour: '#ffe7c2', ambient: '#f2d9b8' }
	},
	touch: { food: { colours: ['#5fae3a', '#8fd14f'], look: 'leaf' }, burst: 'dust' }
};
