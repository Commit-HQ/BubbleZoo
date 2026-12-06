// What the children make together in the dinosaurs' valley (src/lib/worlds/together.ts). When they all drag, a
// dust storm rolls over it, and afterwards the wind has uncovered an egg in the sand, which hatches
// (dinosaurs-dust.ts, dinosaurs-egg.ts). When they all tap, they stomp like dinosaurs, leaving footprints, until
// the volcano wakes and has its biggest eruption of all (dinosaurs-quake.ts).

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { DustStorm } from './dinosaurs-dust.ts';
import { Quake } from './dinosaurs-quake.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	return { drag: new DustStorm(host), tap: new Quake(host) };
}
