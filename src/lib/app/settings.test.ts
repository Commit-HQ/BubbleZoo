import { expect, it } from 'vitest';
import { defaults, readSettings } from './settings.ts';

it('starts with the defaults, on a device that has kept nothing', () => {
	expect(readSettings(null)).toEqual(defaults);
	expect(readSettings('not JSON')).toEqual(defaults);
	expect(readSettings('null')).toEqual(defaults);
	expect(defaults).toEqual({
		sounds: true,
		camera: null,
		world: 'sea',
		follow: true,
		arrows: false,
		room: 24,
		size: 'medium',
		together: 'medium'
	});
});

it('reads back what was chosen', () => {
	const chosen = {
		sounds: false,
		camera: 'a1b2c3',
		world: 'winter' as const,
		follow: false,
		arrows: true,
		room: 36 as const,
		size: 'small' as const,
		together: 'off' as const
	};
	expect(readSettings(JSON.stringify(chosen))).toEqual(chosen);
});

it('takes the default for anything it doesn’t understand', () => {
	expect(
		readSettings(
			JSON.stringify({
				sounds: 'no',
				camera: 42,
				world: 'mars',
				follow: 'yes',
				arrows: 1,
				room: 25,
				size: 'toString',
				together: 'toString'
			})
		)
	).toEqual(defaults);
	expect(readSettings(JSON.stringify({ room: '12', size: 1 }))).toEqual(defaults);
	expect(readSettings(JSON.stringify({ camera: '' }))).toEqual(defaults);
	expect(readSettings(JSON.stringify({ sounds: false }))).toEqual({ ...defaults, sounds: false });
});
