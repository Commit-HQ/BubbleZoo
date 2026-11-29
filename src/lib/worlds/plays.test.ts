import { describe, expect, it } from 'vitest';
import { nextPlay, startPlays, SURPRISE } from './plays.ts';

/** A random source that plays back the numbers given, round and round. */
const sequence = (...numbers: number[]) => {
	let i = 0;
	return () => numbers[i++ % numbers.length];
};

describe('plays', () => {
	it('comes to a surprise on the third to the sixth touch, and starts counting again', () => {
		const random = sequence(0.99, 0.1, 0.6, 0.3, 0.8);
		const plays = startPlays(() => 0);
		expect(plays.surpriseAt).toBe(SURPRISE[0]);
		const touches = Array.from({ length: 3 }, () => nextPlay(plays, 2, random));
		expect(touches.slice(0, 2).every((play) => typeof play === 'number')).toBe(true);
		expect(touches[2]).toBe('surprise');
		expect(plays.touches).toBe(0);
		expect(plays.surpriseAt).toBeGreaterThanOrEqual(SURPRISE[0]);
		expect(plays.surpriseAt).toBeLessThanOrEqual(SURPRISE[1]);
	});

	it('never waits longer than the most, nor less than the least', () => {
		for (const r of [0, 0.25, 0.5, 0.75, 0.9999]) {
			const plays = startPlays(() => r);
			let touches = 0;
			while (nextPlay(plays, 3, () => r) !== 'surprise') touches++;
			expect(touches + 1).toBeGreaterThanOrEqual(SURPRISE[0]);
			expect(touches + 1).toBeLessThanOrEqual(SURPRISE[1]);
		}
	});

	it('picks an everyday play within the ones it has, and tries another for a repeat', () => {
		const plays = startPlays(() => 0.99);
		expect(nextPlay(plays, 2, sequence(0.2))).toBe(0);
		// The same pick again is drawn a second time.
		expect(nextPlay(plays, 2, sequence(0.2, 0.7))).toBe(1);
		expect(nextPlay(plays, 1, () => 0.5)).toBe(0);
	});
});
