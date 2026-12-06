// What the children make together in Kopački rit (src/lib/worlds/together.ts). When the whole group drags,
// weather comes: grey clouds gather over the pond, a heavy, happy summer downpour pours down, and a big bright
// rainbow comes out after it (wetland-downpour.ts). When the whole group taps, the wetland's wonder happens: a
// frog comes up out of the pond for every tap and croaks its note, dusk falls, and the frogs sing a song
// together as a choir by moonlight (wetland-choir.ts).

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { Choir } from './wetland-choir.ts';
import { Downpour } from './wetland-downpour.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	return { drag: new Downpour(host), tap: new Choir(host) };
}
