import { expect, it } from 'vitest';
import { messages } from './index.ts';

it('counts sheets in each language’s plural', () => {
	const hr = messages.hr.app.sheets.print;
	expect([1, 2, 4, 5, 11, 21, 22, 25].map(hr)).toEqual([
		'Ispiši 1 bojanku',
		'Ispiši 2 bojanke',
		'Ispiši 4 bojanke',
		'Ispiši 5 bojanki',
		'Ispiši 11 bojanki',
		'Ispiši 21 bojanku',
		'Ispiši 22 bojanke',
		'Ispiši 25 bojanki'
	]);
	expect([1, 2].map(messages.en.app.sheets.print)).toEqual(['Print 1 sheet', 'Print 2 sheets']);
});

it('has the same words to say in both languages', () => {
	// The types already match; this catches a list with an item missing in one language.
	const shape = (value: unknown): unknown =>
		Array.isArray(value)
			? value.length
			: value && typeof value === 'object'
				? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)]))
				: typeof value;
	expect(shape(messages.hr)).toEqual(shape(messages.en));
});
