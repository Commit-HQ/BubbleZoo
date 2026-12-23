// What the worlds say, in a language: their names and their creatures', from the interface copy. Kept apart from
// the registry (index.ts), so the scanning worker doesn't carry every word of both languages.

import { messages, type Locale } from '#lib/i18n/index.ts';
import { worldOf } from './index.ts';

/** A species' name, its sheet's title, in a language. */
export function speciesName(locale: Locale, id: string) {
	return messages[locale].worlds[worldOf(id).id].species[id] ?? id;
}
