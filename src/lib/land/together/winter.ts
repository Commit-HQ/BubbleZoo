// What the children make together in the winter world (src/lib/worlds/together.ts): when they all drag across
// the board, a blizzard blows, and leaves snowdrifts that slowly melt (winter-blizzard.ts); when they all tap,
// sparks fly up from their fingers, night falls, and the northern lights ripple across the sky
// (winter-aurora.ts).

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { Aurora } from './winter-aurora.ts';
import { Blizzard } from './winter-blizzard.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	return { drag: new Blizzard(host), tap: new Aurora(host) };
}
