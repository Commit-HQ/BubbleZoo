// The sum a grown-up answers before the settings open, so a child playing alone doesn't change them: an
// addition within ten, such as 3 + 4, which a grown-up answers at a glance. The answer is typed, so tapping
// about doesn't find it.

import { pick } from '#lib/maths.ts';

type Sum = { a: number; b: number };

/** Every sum it asks: two numbers that make at most ten, from 2 + 2 to 8 + 2. Adding one is just counting on. */
const sums: Sum[] = [];
for (let a = 2; a <= 8; a++) for (let b = 2; a + b <= 10; b++) sums.push({ a, b });

/** A new sum, and never the one just asked. */
export function newSum(last?: Sum, random: () => number = Math.random): Sum {
	// The same sum again would look as if the answer hadn't been read.
	const choices = last ? sums.filter(({ a, b }) => a !== last.a || b !== last.b) : sums;
	return pick(choices, random);
}

/** Whether what was typed answers the sum. */
export function solves(sum: Sum, typed: string) {
	const answer = typed.trim();
	return /^\d+$/.test(answer) && Number(answer) === sum.a + sum.b;
}
