import { PUBLIC_SITE_URL } from '$app/env/public';
import { defaultLocale, type Locale } from '#lib/i18n/locales.ts';

export const repositoryUrl = 'https://github.com/Commit-HQ/BubbleZoo';
export const organizationUrl = 'https://github.com/Commit-HQ';
export const bubbleBoardUrl = 'https://bubbleboard.fyi';

/**
 * BubbleZoo's page on Commit's site, which tells what BubbleZoo is. The app keeps an origin of its own and its
 * landing page lives on the site, as BubbleCam's does (docs/adr/0001-an-origin-of-its-own.md).
 */
export function aboutUrl(locale: Locale) {
	return `${bubbleBoardUrl}${locale === defaultLocale ? '' : `/${locale}`}/apps/bubblezoo`;
}
export const contactEmail = 'commit-devs@proton.me';

/** An absolute link on this site, for canonical URLs and link previews (src/env.ts checks the origin). */
export function absoluteUrl(path: string) {
	return new URL(path, PUBLIC_SITE_URL).href;
}

/** The site's address without `https://`, as the colouring sheets print it, so a teacher can find it again. */
export function siteHost() {
	return new URL(PUBLIC_SITE_URL).host;
}
