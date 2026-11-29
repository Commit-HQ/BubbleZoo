// What the worlds say, in a language: their names and their creatures', from the interface copy. Kept apart from
// the registry (index.ts), so the scanning worker doesn't carry every word of both languages.

import { messages, type Locale } from '#lib/i18n/index.ts';
import { worldOf } from './index.ts';
import type { WorldId } from './types.ts';

/** A world's words in a language. */
export function wordsOf(locale: Locale, world: WorldId) {
	return messages[locale].worlds[world];
}

/** A species' name, its sheet's title, in a language. */
export function speciesName(locale: Locale, id: string) {
	return wordsOf(locale, worldOf(id).id).species[id] ?? id;
}
