// What the children make together in the sea: weather when they all drag, its wonder when they all tap
// (src/lib/worlds/together.ts). Not made yet.

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from './happenings.ts';

export function gatherings(host: Host): Record<Gesture, Gathering> {
	void host;
	const quiet = (): Gathering => {
		let left = 0;
		return {
			gather() {},
			burst() {
				left = 1;
			},
			update(dt) {
				left -= dt;
				return left > 0;
			},
			dispose() {}
		};
	};
	return { drag: quiet(), tap: quiet() };
}
