import { expect, it } from 'vitest';
import { newSum, solves } from './gate.ts';

it('asks for an addition within ten', () => {
	expect(newSum(undefined, () => 0)).toEqual({ a: 2, b: 2 });
	expect(newSum(undefined, () => 0.999)).toEqual({ a: 8, b: 2 });
	for (let i = 0; i < 100; i++) {
		const { a, b } = newSum();
		expect(a).toBeGreaterThanOrEqual(2);
		expect(b).toBeGreaterThanOrEqual(2);
		expect(a + b).toBeLessThanOrEqual(10);
	}
});

it('never asks the same sum twice in a row', () => {
	expect(newSum({ a: 2, b: 2 }, () => 0)).toEqual({ a: 2, b: 3 });
	expect(newSum({ a: 8, b: 2 }, () => 0.999)).toEqual({ a: 7, b: 3 });
	for (let i = 0; i < 100; i++) {
		const last = newSum();
		expect(newSum(last)).not.toEqual(last);
	}
});

it('takes only the right number as the answer', () => {
	const sum = { a: 3, b: 4 };
	expect(solves(sum, '7')).toBe(true);
	expect(solves(sum, ' 7 ')).toBe(true);
	expect(solves(sum, '8')).toBe(false);
	expect(solves(sum, '12')).toBe(false);
	expect(solves(sum, '')).toBe(false);
	expect(solves(sum, '7e0')).toBe(false);
	expect(solves(sum, '7.0')).toBe(false);
});
