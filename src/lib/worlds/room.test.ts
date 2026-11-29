import { describe, expect, it } from 'vitest';
import { goingHome, makingWay, PLAYING, type Resident } from './room.ts';

type Creature = Resident & { name: string };

const creature = (name: string, extra: Partial<Creature> = {}): Creature => ({
	name,
	mode: 'live',
	touched: -Infinity,
	options: {},
	...extra
});
const sample = (name: string) => creature(name, { options: { demo: true } });
const arrived = (name: string) => creature(name, { mode: 'enter' });
const many = (count: number) => Array.from({ length: count }, (_, i) => creature(`child ${i}`));

describe('a child’s drawing arriving', () => {
	it('sends a sample creature away, even with room to spare', () => {
		expect(makingWay([creature('a'), sample('b'), sample('c'), arrived('new')])?.name).toBe('b');
	});

	it('sends nobody away once the samples have gone', () => {
		const gone = creature('gone', { mode: 'leave', options: { demo: true } });
		expect(makingWay([gone, creature('a'), arrived('new')])).toBeUndefined();
	});
});

describe('who goes home when a world is full', () => {
	it('sends nobody home while there is room', () => {
		expect(goingHome([...many(23), arrived('new')], 0, 24)).toBeUndefined();
	});

	it('sends home the one that has been there longest', () => {
		expect(goingHome([...many(24), arrived('new')], 0, 24)?.name).toBe('child 0');
	});

	it('sends samples home before any child’s creature', () => {
		expect(goingHome([...many(3), sample('s'), arrived('new')], 0, 4)?.name).toBe('s');
	});

	it('lets a creature a child is playing with stay, and sends the next one', () => {
		const world = [...many(24), arrived('new')];
		world[0].touched = 100;
		expect(goingHome(world, 100 + PLAYING - 1, 24)?.name).toBe('child 1');
		expect(goingHome(world, 100 + PLAYING + 1, 24)?.name).toBe('child 0');
	});

	it('sends the longest-staying home anyway when every creature is being played with', () => {
		const world = [...many(3), arrived('new')];
		for (const resident of world) resident.touched = 50;
		expect(goingHome(world, 55, 3)?.name).toBe('child 0');
	});

	it('leaves out creatures already on their way home, and never sends one still coming in', () => {
		const world = [creature('gone', { mode: 'leave' }), ...many(3), arrived('new')];
		expect(goingHome(world, 0, 3)?.name).toBe('child 0');
		expect(goingHome([arrived('first'), arrived('second')], 0, 1)).toBeUndefined();
	});

	it('goes on sending creatures home, one at a time, until a smaller room is reached', () => {
		const world = many(12);
		let sent = 0;
		for (let leaving = goingHome(world, 0, 8); leaving; leaving = goingHome(world, 0, 8)) {
			leaving.mode = 'leave';
			sent++;
		}
		expect(sent).toBe(4);
		expect(world.filter((c) => c.mode === 'leave').map((c) => c.name)).toEqual([
			'child 0',
			'child 1',
			'child 2',
			'child 3'
		]);
	});
});
