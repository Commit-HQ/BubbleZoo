// What the children make together in this world: a storm when they all drag, its wonder when they all tap
// (src/lib/worlds/together.ts). Not made yet.

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { quiet } from './quiet.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	void host;
	return { drag: quiet(), tap: quiet() };
}
