// What the forest's children make together (src/lib/worlds/together.ts): a storm when they all drag across
// the board, and fireflies with an owl at night when they all tap.
//
// The storm (forest-storm.ts): grey clouds gather from the sides of the sky, the wind rises and the trees
// bend, leaves blow; then gusts swing both ways, leaves are torn off the trees by the hundred, it rains and
// thunder rolls softly far away, while the creatures crouch and huddle. After it, the clouds part, a sunbeam
// slants down, and mushrooms pop up where the creatures walk.
//
// The night (forest-night.ts): every tap lights a firefly where it landed and dusk begins; then night falls,
// the moon comes up, fireflies light the whole clearing, and an owl flies in to a branch of one of the trees,
// blinking and hooting softly, until dawn brings the day back.

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { Night } from './forest-night.ts';
import { Storm } from './forest-storm.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	return { drag: new Storm(host), tap: new Night(host) };
}
