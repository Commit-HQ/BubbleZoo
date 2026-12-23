import { describe, expect, it } from 'vitest';
import { mulberry } from '#lib/maths.ts';
import {
	began,
	due,
	FIRST,
	REST,
	RHYTHMS,
	startSchedule,
	type HappeningKind
} from './happenings.ts';

/** Every start of every kind over `seconds`, a frame at a time. */
function run(kinds: HappeningKind[], seconds: number, random: () => number) {
	const schedule = startSchedule(kinds, random);
	const starts: { kind: HappeningKind; at: number }[] = [];
	for (let now = 0; now < seconds; now += 1 / 30)
		for (const kind of due(schedule, now, random)) starts.push({ kind, at: now });
	return starts;
}

describe('happenings', () => {
	it('brings the first big thing soon after a world opens', () => {
		for (let seed = 1; seed < 40; seed++) {
			const starts = run(['shooting-star', 'comet', 'meteor-shower'], 60, mulberry(seed));
			const first = starts.find(({ kind }) => RHYTHMS[kind].big);
			expect(first, `seed ${seed}`).toBeDefined();
			expect(first!.at, `seed ${seed}`).toBeLessThanOrEqual(FIRST[1] + 1 / 30);
		}
	});

	it('never has two big things on at once, and rests after each one', () => {
		for (let seed = 1; seed < 20; seed++) {
			const starts = run(['eruption', 'herd', 'flock'], 2 * 60 * 60, mulberry(seed)).filter(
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
		const starts = run(['jump', 'rain', 'flock'], 60 * 60, mulberry(7));
		const jumps = starts.filter(({ kind }) => kind === 'jump').map(({ at }) => at);
		const [low, high] = RHYTHMS.jump.every;
		expect(jumps[0]).toBeLessThanOrEqual(high);
		for (let i = 1; i < jumps.length; i++) {
			expect(jumps[i] - jumps[i - 1]).toBeGreaterThanOrEqual(low - 1e-6);
			expect(jumps[i] - jumps[i - 1]).toBeLessThanOrEqual(high + 1 / 30 + 1e-6);
		}
	});

	it('lets a touch start a big thing, which keeps the others waiting', () => {
		const random = mulberry(3);
		const schedule = startSchedule(['eruption', 'herd'], random);
		began(schedule, 'eruption', 5, random);
		expect(schedule.quiet).toBe(5 + RHYTHMS.eruption.length + REST);
		for (let now = 5; now < schedule.quiet - 1e-6; now += 1 / 30)
			expect(due(schedule, now, random).filter((kind) => RHYTHMS[kind].big)).toEqual([]);
	});

	it('leaves kinds a world doesn’t have out of its schedule', () => {
		const schedule = startSchedule(['gust'], mulberry(1));
		began(schedule, 'comet', 1, mulberry(1));
		expect([...schedule.next.keys()]).toEqual(['gust']);
	});
});
