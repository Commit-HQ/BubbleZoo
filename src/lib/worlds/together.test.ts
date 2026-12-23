import { describe, expect, it } from 'vitest';
import {
	AFTER,
	FALL,
	REST,
	shown,
	STRIPS,
	Together,
	type Gathering,
	type Gesture,
	type Sensitivity
} from './together.ts';

const WIDTH = 1920;
const HEIGHT = 1080;
const FRAME = 1 / 30;

/** A gathering that remembers what it was told, and bursts for `length` seconds. */
function watch(length = 20) {
	const seen = {
		levels: [] as number[],
		touched: [] as number[][],
		bursts: 0,
		left: 0,
		disposed: false
	};
	const gathering: Gathering = {
		gather: (_, level) => seen.levels.push(level),
		touched: (...touch) => seen.touched.push(touch),
		burst: () => {
			seen.bursts++;
			seen.left = length;
		},
		update: (dt) => (seen.left -= dt) > 0,
		touch: () => true,
		dispose: () => (seen.disposed = true)
	};
	return { gathering, seen };
}

function world(sensitivity: Sensitivity = 'medium') {
	const drag = watch();
	const tap = watch();
	const hushed: number[] = [];
	const together = new Together({ drag: drag.gathering, tap: tap.gathering }, (s) =>
		hushed.push(s)
	);
	together.sensitivity = sensitivity;
	return { together, drag: drag.seen, tap: tap.seen, hushed };
}

/** Children at these places across the board (0 to 1), each tapping `rate` times a second, for `seconds`. */
function tapping(together: Together, at: number[], rate: number, seconds: number) {
	let first: number | undefined;
	const every = 1 / rate;
	const next = at.map((_, i) => (i * every) / at.length);
	for (let t = 0; t < seconds; t += FRAME) {
		at.forEach((x, i) => {
			if (t < next[i]) return;
			next[i] += every;
			together.tap(x * WIDTH, HEIGHT / 2, WIDTH);
		});
		together.update(FRAME);
		if (first === undefined && together.bursting === 'tap') first = t;
	}
	return first;
}

/** Children at these places scribbling `speed` screen heights a second, each within a hand's reach. */
function scribbling(together: Together, at: number[], speed: number, seconds: number) {
	let first: number | undefined;
	for (let t = 0; t < seconds; t += FRAME) {
		for (const x of at) {
			const step = speed * HEIGHT * FRAME;
			const from = x * WIDTH + Math.sin(t * 7) * 60;
			together.drag(
				from,
				HEIGHT / 2,
				from + step * 0.6,
				HEIGHT / 2 + step * 0.8,
				WIDTH,
				HEIGHT,
				x * WIDTH
			);
		}
		together.update(FRAME);
		if (first === undefined && together.bursting === 'drag') first = t;
	}
	return first;
}

const spread = (n: number) => Array.from({ length: n }, (_, i) => (i + 0.5) / n);

describe('made together', () => {
	it('never bursts for one child, however hard they tap or scribble', () => {
		for (const at of [0.1, 0.5, 0.92]) {
			expect(tapping(world().together, [at], 6, 60)).toBeUndefined();
			expect(scribbling(world().together, [at], 2, 60)).toBeUndefined();
		}
	});

	it('never bursts for one child sweeping along the whole board', () => {
		const { together } = world();
		for (let t = 0; t < 60; t += FRAME) {
			// Across and back every two seconds, tapping three times a second.
			const x = Math.abs(((t / 2) % 2) - 1);
			if (Math.floor(t * 3) !== Math.floor((t - FRAME) * 3)) together.tap(x * WIDTH, 500, WIDTH);
			together.update(FRAME);
			expect(together.bursting).toBeUndefined();
		}
	});

	it('never bursts for one finger dragging along the board, in one stroke or many', () => {
		for (const sweep of [0.5, 1]) {
			// Half the board or all of it, there and back every second, as fast as a child can.
			const along = (t: number) => (0.5 - sweep / 2 + sweep * Math.abs((t % 1) * 2 - 1)) * WIDTH;
			const stroke = world().together;
			const strokes = world().together;
			for (let t = 0; t < 60; t += FRAME) {
				const [x0, x1] = [along(t), along(t + FRAME)];
				stroke.drag(x0, 500, x1, 500, WIDTH, HEIGHT, along(0));
				// Lifting the finger at each end and going down again there.
				const down = along(Math.floor(t * 2) / 2);
				strokes.drag(x0, 500, x1, 500, WIDTH, HEIGHT, down);
				stroke.update(FRAME);
				strokes.update(FRAME);
				expect(stroke.bursting, `sweep ${sweep}`).toBeUndefined();
				expect(strokes.bursting, `sweep ${sweep}`).toBeUndefined();
			}
		}
	});

	it('never bursts for one child with a hand tapping in each of two places', () => {
		expect(tapping(world().together, [0.3, 0.5], 4, 60)).toBeUndefined();
		expect(scribbling(world().together, [0.3, 0.5], 2, 60)).toBeUndefined();
	});

	it('takes more than one child drumming with both hands across three strips, six taps a second', () => {
		// The hands go round three neighbouring strips, two taps a second in each.
		expect(tapping(world().together, [0.42, 0.58, 0.75], 2, 60)).toBeUndefined();
	});

	it('shows nothing of it while one child plays alone, though each tap counts', () => {
		const { together, tap } = world();
		tapping(together, [0.5], 6, 20);
		expect(Math.max(...tap.levels)).toBeLessThanOrEqual(shown(0.4) + 0.01);
		expect(tap.touched.length).toBeGreaterThan(100);
	});

	it('bursts for children spread along the board, after a few seconds of it', () => {
		const at = tapping(world().together, spread(4), 3, 30);
		expect(at).toBeDefined();
		expect(at!).toBeGreaterThan(3);
		expect(at!).toBeLessThan(8);
		expect(scribbling(world().together, spread(4), 0.8, 30)).toBeDefined();
	});

	it('takes more children the harder a grown-up made it, and none when it’s off', () => {
		const needs = (sensitivity: Sensitivity) => {
			for (let children = 1; children <= STRIPS; children++)
				if (tapping(world(sensitivity).together, spread(children), 3, 20) !== undefined)
					return children;
			return Infinity;
		};
		expect(needs('easy')).toBe(2);
		expect(needs('medium')).toBe(3);
		expect(needs('hard')).toBe(4);
		expect(needs('off')).toBe(Infinity);
	});

	it('shows the group gathering, and lets it fade when they stop', () => {
		const { together, tap } = world();
		tapping(together, spread(2), 3, 6);
		const reached = together.level.tap;
		expect(reached).toBeGreaterThan(0.3);
		expect(reached).toBeLessThan(1);
		expect(tap.touched.length).toBeGreaterThan(10);
		for (let t = 0; t < 2; t += FRAME) together.update(FRAME);
		// It falls slowly, so a pause to breathe doesn't lose it all.
		expect(together.level.tap).toBeGreaterThan(reached - 2 * FALL - 0.01);
		expect(together.level.tap).toBeLessThan(reached);
		for (let t = 0; t < 20; t += FRAME) together.update(FRAME);
		expect(together.level.tap).toBe(0);
		expect(tap.levels.at(-1)).toBe(0);
	});

	it('tells the world which way each finger goes, whoever else drags at the same time', () => {
		const { together, drag, tap } = world();
		// One finger goes across and another down, by turns, and each fifth of their steps counts.
		for (let i = 0; i < 40; i++) {
			together.drag(100 + i * 12, 300, 112 + i * 12, 300, WIDTH, HEIGHT, 100);
			together.drag(900, 200 + i * 12, 900, 212 + i * 12, WIDTH, HEIGHT, 900);
		}
		const across = drag.touched.filter(([x]) => x < 900);
		const down = drag.touched.filter(([x]) => x === 900);
		expect(across.length).toBeGreaterThan(3);
		expect(down.length).toBeGreaterThan(3);
		for (const [, , dx, dy] of across) expect([dx, dy]).toEqual([12, 0]);
		for (const [, , dx, dy] of down) expect([dx, dy]).toEqual([0, 12]);
		together.tap(500, 400, WIDTH);
		expect(tap.touched).toEqual([[500, 400, 0, 0]]);
	});

	it('bursts one gesture at a time, rests after it, and keeps the world’s happenings quiet', () => {
		const { together, drag, tap, hushed } = world();
		const first = tapping(together, spread(4), 3, 10)!;
		expect(tap.bursts).toBe(1);
		// While it bursts, scribbling does nothing, and the world's own big happenings wait.
		scribbling(together, spread(5), 1, 5);
		expect(drag.bursts).toBe(0);
		expect(together.bursting).toBe('tap');
		expect(hushed.at(-1)).toBe(2);
		// It's over 20 seconds after it began; then the world's happenings wait a little longer.
		for (let t = 0; t < 20 - 5 - (10 - first) + 1; t += FRAME) together.update(FRAME);
		expect(together.bursting).toBeUndefined();
		expect(hushed.at(-1)).toBe(AFTER);
		// The other gesture rests a little, the same one a minute.
		expect(scribbling(together, spread(5), 1, REST.other - 2)).toBeUndefined();
		expect(scribbling(together, spread(5), 1, 10)).toBeDefined();
		expect(drag.bursts).toBe(1);
		for (let t = 0; t < 25; t += FRAME) together.update(FRAME);
		expect(tapping(together, spread(5), 3, 10)).toBeUndefined();
		expect(tap.bursts).toBe(1);
		for (let t = 0; t < REST.same; t += FRAME) together.update(FRAME);
		expect(tapping(together, spread(5), 3, 10)).toBeDefined();
		expect(tap.bursts).toBe(2);
	});

	it('lets the other gesture’s build-up fade, not vanish, as one bursts', () => {
		const { together, tap } = world();
		together.hold('tap', 0.9);
		for (let t = 0; t < 2; t += FRAME) together.update(FRAME);
		together.hold('tap');
		together.burst('drag');
		together.update(FRAME);
		expect(tap.levels.at(-1)!).toBeGreaterThan(shown(0.85));
		for (let t = 0; t < 5; t += FRAME) together.update(FRAME);
		expect(tap.levels.at(-1)).toBe(0);
	});

	it('gives touches to what bursts, and only then', () => {
		const { together } = world();
		expect(together.touch(10, 10)).toBe(false);
		together.burst('drag');
		expect(together.touch(10, 10)).toBe(true);
	});

	it('holds a level while developing, and bursts at once when asked', () => {
		const { together, drag } = world();
		together.hold('drag', 0.6);
		for (let t = 0; t < 5; t += FRAME) together.update(FRAME);
		expect(together.level.drag).toBeCloseTo(0.6);
		expect(drag.levels.at(-1)).toBeCloseTo(shown(0.6));
		together.burst('drag' as Gesture);
		expect(drag.bursts).toBe(1);
		// One burst at a time, even when asked for another.
		together.burst('tap');
		expect(together.bursting).toBe('drag');
		together.dispose();
		expect(drag.disposed).toBe(true);
	});
});
