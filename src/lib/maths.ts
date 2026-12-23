// Small sums every world's engine shares.

/** A random number from `low` to `high`. */
export const between = (low: number, high: number) => low + Math.random() * (high - low);

/** Any one of a list, at random, or by a `random` of one's own. */
export const pick = <T>(list: readonly T[], random = Math.random) =>
	list[Math.floor(random() * list.length)];

/** Random numbers from 0 to 1, always the same ones for the same seed. */
export function mulberry(seed: number) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const clamp = (value: number, min: number, max: number) =>
	Math.min(max, Math.max(min, value));
export const clamp01 = (value: number) => clamp(value, 0, 1);

/** An angle brought within -π to π. */
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** 0 to 1, easing in and out (smoothstep), for any `t`. */
export const smooth = (t: number) => {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
};

/** 0 to 1, easing in and out more steeply (cubic), for `t` from 0 to 1. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** 0 before `from`, rising smoothly to 1 at `to`, and 1 after. */
export const rise = (t: number, from: number, to: number) => smooth((t - from) / (to - from));

/** 0 before `a`, rising to 1 at `b`, 1 until `c`, falling to 0 at `d`. */
export const ramp = (t: number, a: number, b: number, c: number, d: number) =>
	rise(t, a, b) * (1 - rise(t, c, d));
