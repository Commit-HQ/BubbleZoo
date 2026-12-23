// What the children make together in space (src/lib/worlds/together.ts). When they all drag, a meteor storm they
// steer: shooting stars come, more and more, the way they drag, and a glow gathers at the edge of the sky, until
// a big, colourful storm streaks across and leaves stardust for the creatures (space-storm.ts). When they all
// tap, a constellation: a star lights where each finger lands, and then the stars fly to the outline of a
// child's creature and are joined into its constellation, big across the sky (space-constellation.ts). It's
// always night in space, so both are made of light: streaks, glows and stars, a few draw calls for all of them
// (src/lib/engine/lights.ts), with soft sounds of their own (space-sounds.ts).

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { Constellation } from './space-constellation.ts';
import { MeteorStorm } from './space-storm.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	return { drag: new MeteorStorm(host), tap: new Constellation(host) };
}
