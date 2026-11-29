import { expect, it } from 'vitest';
import { aboutUrl } from './project.ts';
import { appPath, isAppPath, localizedPath, pathLocale, privacyPath, sheetsPath } from './paths.ts';

it('leaves the default language unprefixed', () => {
	expect([appPath('hr'), appPath('en')]).toEqual(['/', '/en']);
	expect([sheetsPath('hr'), sheetsPath('en')]).toEqual(['/sheets', '/en/sheets']);
	expect([aboutUrl('hr'), aboutUrl('en')]).toEqual([
		'https://bubbleboard.fyi/apps/bubblezoo',
		'https://bubbleboard.fyi/en/apps/bubblezoo'
	]);
	expect([privacyPath('hr'), privacyPath('en')]).toEqual(['/privacy', '/en/privacy']);
});

it('tells the app’s pages from the others', () => {
	expect(['/', '/sheets', '/en', '/en/sheets'].every(isAppPath)).toBe(true);
	expect(
		['/privacy', '/en/privacy', '/404', '/sheet', '/english', '/en/nothing'].some(isAppPath)
	).toBe(false);
});

it('reads the language of a path, including one no page has', () => {
	expect(['/', '/sheets', '/english', '/nothing-here'].map(pathLocale)).toEqual([
		'hr',
		'hr',
		'hr',
		'hr'
	]);
	expect(['/en', '/en/sheets', '/en/nothing-here'].map(pathLocale)).toEqual(['en', 'en', 'en']);
});

it('switches the language of the current page', () => {
	expect(localizedPath('/', 'en')).toBe('/en');
	expect(localizedPath('/en', 'hr')).toBe('/');
	expect(localizedPath('/sheets', 'en')).toBe('/en/sheets');
	expect(localizedPath('/en/privacy', 'hr')).toBe('/privacy');
	expect(localizedPath('/english', 'en')).toBe('/en/english');
});
