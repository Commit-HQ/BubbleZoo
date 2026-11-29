// PROTOTYPE (branch prototip/svjetovi). The sea, BubbleZoo's first world, as the registry sees it: its species
// and their names. Its engine is src/lib/sea.

import { en } from '#lib/i18n/en.ts';
import { hr } from '#lib/i18n/hr.ts';
import { species, type SpeciesId } from '#lib/sea/species.ts';
import type { World } from './types.ts';

export const sea: World = {
	id: 'sea',
	emoji: '🐠',
	copy: {
		hr: { name: 'More', species: hr.species, arrived: (id) => hr.app.sea.arrived[id as SpeciesId] },
		en: {
			name: 'The sea',
			species: en.species,
			arrived: (id) => en.app.sea.arrived[id as SpeciesId]
		}
	},
	species
};
