// What the children make together in the sea (src/lib/worlds/together.ts). When the whole group drags, a
// whirlpool: the current starts to swirl, then a big friendly whirlpool turns in the middle and carries every
// creature round with it, and lets them go a little dizzy (together-whirlpool.ts). When the whole group taps,
// glowing plankton: each tap leaves a little cloud of blue-green sparks and the sea grows dusky, then it's night,
// and everything that moves leaves a glowing trail until the light comes back down from the surface
// (together-plankton.ts).

import type * as THREE from 'three';
import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Creature } from './creature.ts';
import type { Host } from './happenings.ts';
import type { Ocean } from './ocean.ts';
import { Plankton } from './together-plankton.ts';
import { Whirlpool } from './together-whirlpool.ts';

/** What the sea's gatherings need of it, beyond what a happening does. */
export interface Sea extends Host {
	readonly creatures: Creature[];
	readonly ocean: Ocean;
	/** The sea's clock, in seconds. */
	readonly time: number;
	/** The point in the sea under a point on the screen, at depth z. */
	worldAt(x: number, y: number, z?: number): THREE.Vector3;
	/** Where each finger on the screen is now, in the water. */
	fingertips(): { id: number; at: THREE.Vector3 }[];
}

export function gatherings(host: Sea): Record<Gesture, Gathering> {
	return { drag: new Whirlpool(host), tap: new Plankton(host) };
}
