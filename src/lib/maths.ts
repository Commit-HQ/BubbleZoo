// Small sums every world's engine shares.

/** A random number from `low` to `high`. */
export const between = (low: number, high: number) => low + Math.random() * (high - low);

/** Any one of a list, at random. */
export const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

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

/** 0 before `a`, rising to 1 at `b`, 1 until `c`, falling to 0 at `d`. */
export const ramp = (t: number, a: number, b: number, c: number, d: number) =>
	smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
