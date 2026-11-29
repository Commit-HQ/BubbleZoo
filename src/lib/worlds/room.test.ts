import { describe, expect, it } from 'vitest';
import { goingHome, PLAYING, type Resident } from './room.ts';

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

describe('who goes home when a drawing arrives', () => {
	it('sends a sample creature home first, even with room to spare', () => {
		const world = [sample('a'), creature('b'), sample('c'), arrived('new')];
		expect(goingHome(world, 0, 24)?.name).toBe('a');
	});

	it('sends nobody home while there is room', () => {
		expect(goingHome([...many(23), arrived('new')], 0, 24)).toBeUndefined();
	});

	it('sends home the one that has been there longest once the world is full', () => {
		expect(goingHome([...many(24), arrived('new')], 0, 24)?.name).toBe('child 0');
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

	it('leaves out creatures already on their way home, and never sends the one just arrived', () => {
		const world = [creature('gone', { mode: 'leave' }), ...many(3), arrived('new')];
		expect(goingHome(world, 0, 3)?.name).toBe('child 0');
		expect(goingHome([arrived('first'), arrived('second')], 0, 1)).toBeUndefined();
	});
});
