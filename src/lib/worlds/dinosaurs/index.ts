// PROTOTYPE (branch prototip/svjetovi). Dinosaurs: a warm, ancient valley with palms, ferns, and a smoking
// volcano. A touch drops fresh leaves and raises a puff of dust.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

const hr: Record<string, [string, string]> = {
	't-rex': ['T-rex', 'Stigao je novi T-rex.'],
	triceratops: ['Triceratops', 'Stigao je novi triceratops.'],
	brachiosaurus: ['Brahiosaurus', 'Stigao je novi brahiosaurus.'],
	stegosaurus: ['Stegosaurus', 'Stigao je novi stegosaurus.'],
	pterodactyl: ['Pterodaktil', 'Stigao je novi pterodaktil.'],
	'dino-egg': ['Dinosaurić u jajetu', 'Izlegao se novi dinosaurić.']
};
const en: Record<string, [string, string]> = {
	't-rex': ['T-rex', 'A new T-rex has arrived.'],
	triceratops: ['Triceratops', 'A new triceratops has arrived.'],
	brachiosaurus: ['Brachiosaurus', 'A new brachiosaurus has arrived.'],
	stegosaurus: ['Stegosaurus', 'A new stegosaurus has arrived.'],
	pterodactyl: ['Pterodactyl', 'A new pterodactyl has arrived.'],
	'dino-egg': ['Baby dinosaur', 'A new baby dinosaur has hatched.']
};
const names = (copy: Record<string, [string, string]>) =>
	Object.fromEntries(Object.entries(copy).map(([id, [name]]) => [id, name]));

export const dinosaurs: LandWorld = {
	id: 'dinosaurs',
	emoji: '🦕',
	copy: {
		hr: {
			name: 'Dinosauri',
			alive: 'Oživi!',
			species: names(hr),
			arrived: (id) => hr[id]?.[1] ?? 'Stiglo je novo stvorenje.'
		},
		en: {
			name: 'Dinosaurs',
			alive: 'It’s alive!',
			species: names(en),
			arrived: (id) => en[id]?.[1] ?? 'A new creature has arrived.'
		}
	},
	species,
	scene: {
		sky: {
			top: '#f0a868',
			horizon: '#ffe3b0',
			sun: { x: 0.25, y: 0.22, colour: '#fff1c0', size: 30 }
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
		light: { sun: [-4, 7, 5], colour: '#ffe7c2', ambient: '#f2d9b8' }
	},
	touch: { food: { colours: ['#5fae3a', '#8fd14f'], look: 'leaf' }, burst: 'dust' }
};
