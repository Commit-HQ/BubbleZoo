// Winter: a snowy clearing among pines, with falling snow, an igloo,
// and creatures of the cold. Gusts blow the snow about, and now and then Santa's sleigh flies over. A touch
// drops carrots and throws up a puff of snow.

import type { LandWorld } from '../types.ts';
import { species } from './species.ts';

export const winter: LandWorld = {
	id: 'winter',
	species,
	scene: {
		sky: {
			top: '#7fb2e5',
			horizon: '#e2f2ff',
			sun: { x: 0.78, y: 0.3, colour: '#fff6dc', size: 0.05 },
			clouds: { count: 5, colour: '#ffffff', shade: '#c2d3e8' }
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
		happenings: [{ kind: 'sleigh' }, { kind: 'gust' }],
		light: { sun: [4, 8, 6], colour: '#fff4e0', ambient: '#d2e4ff' }
	},
	touch: { food: { colours: ['#ff8a3d'], look: 'carrot' }, burst: 'snow' }
};
