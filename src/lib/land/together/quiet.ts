// A gathering that shows nothing and bursts into nothing: what a world has until its own is made.

import type { Gathering } from '#lib/worlds/together.ts';

export function quiet(): Gathering {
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
}
