import { describe, expect, it } from 'vitest';
import {
	began,
	due,
	FIRST,
	REST,
	RHYTHMS,
	startSchedule,
	type HappeningKind
} from './happenings.ts';

/** A random source that's the same every run. */
function seeded(seed: number) {
	return () => {
		seed = (seed * 1664525 + 1013904223) % 4294967296;
		return seed / 4294967296;
	};
}

/** Every start of every kind over `seconds`, a frame at a time. */
function run(kinds: HappeningKind[], seconds: number, random: () => number) {
	const schedule = startSchedule(kinds, 0, random);
	const starts: { kind: HappeningKind; at: number }[] = [];
	for (let now = 0; now < seconds; now += 1 / 30)
		for (const kind of due(schedule, now, random)) starts.push({ kind, at: now });
	return starts;
}

describe('happenings', () => {
	it('brings the first big thing soon after a world opens', () => {
		for (let seed = 1; seed < 40; seed++) {
			const starts = run(['shooting-star', 'comet', 'meteor-shower'], 60, seeded(seed));
			const first = starts.find(({ kind }) => RHYTHMS[kind].big);
			expect(first, `seed ${seed}`).toBeDefined();
			expect(first!.at, `seed ${seed}`).toBeLessThanOrEqual(FIRST[1] + 1 / 30);
		}
	});

	it('never has two big things on at once, and rests after each one', () => {
		for (let seed = 1; seed < 20; seed++) {
			const starts = run(['eruption', 'herd', 'flock'], 2 * 60 * 60, seeded(seed)).filter(
				({ kind }) => RHYTHMS[kind].big
			);
			expect(starts.length).toBeGreaterThan(50);
			for (let i = 1; i < starts.length; i++) {
				const before = starts[i - 1];
				expect(starts[i].at - before.at).toBeGreaterThanOrEqual(
					RHYTHMS[before.kind].length + REST - 1e-6
				);
			}
		}
	});

	it('brings each small thing again and again, within its wait, whatever the big ones do', () => {
		const starts = run(['jump', 'rain', 'flock'], 60 * 60, seeded(7));
		const jumps = starts.filter(({ kind }) => kind === 'jump').map(({ at }) => at);
		const [low, high] = RHYTHMS.jump.every;
		expect(jumps[0]).toBeLessThanOrEqual(high);
		for (let i = 1; i < jumps.length; i++) {
			expect(jumps[i] - jumps[i - 1]).toBeGreaterThanOrEqual(low - 1e-6);
			expect(jumps[i] - jumps[i - 1]).toBeLessThanOrEqual(high + 1 / 30 + 1e-6);
		}
	});

	it('lets a touch start a big thing, which keeps the others waiting', () => {
		const random = seeded(3);
		const schedule = startSchedule(['eruption', 'herd'], 0, random);
		began(schedule, 'eruption', 5, random);
		expect(schedule.quiet).toBe(5 + RHYTHMS.eruption.length + REST);
		for (let now = 5; now < schedule.quiet - 1e-6; now += 1 / 30)
			expect(due(schedule, now, random).filter((kind) => RHYTHMS[kind].big)).toEqual([]);
	});

	it('leaves kinds a world doesn’t have out of its schedule', () => {
		const schedule = startSchedule(['gust'], 0, seeded(1));
		began(schedule, 'comet', 1, seeded(1));
		expect([...schedule.next.keys()]).toEqual(['gust']);
	});
});
