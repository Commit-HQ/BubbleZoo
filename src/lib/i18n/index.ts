import { en, type Messages } from './en.ts';
import { hr } from './hr.ts';
import type { Locale } from './locales.ts';

export { defaultLocale, isLocale, locales, type Locale } from './locales.ts';
export type { Messages };

export const messages: Record<Locale, Messages> = { hr, en };
