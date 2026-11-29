import { expect, it } from 'vitest';
import { defaults, readSettings } from './settings.ts';

it('starts with the defaults, on a device that has kept nothing', () => {
	expect(readSettings(null)).toEqual(defaults);
	expect(readSettings('not JSON')).toEqual(defaults);
	expect(readSettings('null')).toEqual(defaults);
	expect(defaults).toEqual({ sounds: true, camera: null, world: 'sea' });
});

it('reads back what was chosen', () => {
	const chosen = { sounds: false, camera: 'a1b2c3', world: 'winter' as const };
	expect(readSettings(JSON.stringify(chosen))).toEqual(chosen);
});

it('takes the default for anything it doesn’t understand', () => {
	expect(readSettings(JSON.stringify({ sounds: 'no', camera: 42, world: 'mars' }))).toEqual(
		defaults
	);
	expect(readSettings(JSON.stringify({ camera: '' }))).toEqual(defaults);
	expect(readSettings(JSON.stringify({ sounds: false }))).toEqual({ ...defaults, sounds: false });
});
