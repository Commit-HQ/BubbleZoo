// Class names shared by the app's screens: the settings' dialog over the sea, and the sheets' light page.

/** The main action on a light page: an ink pill. */
export const inkButton =
	'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 font-display text-lg font-semibold text-white shadow-lg shadow-ink/20 transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-40 motion-reduce:hover:translate-y-0';

/** A quieter action beside it. */
export const softButton =
	'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white/70 px-6 font-display text-lg font-semibold text-ink ring-1 ring-ink/10 transition hover:bg-white';

/** A dialog in the middle of the screen, over the dimmed page. */
export const modal =
	'm-auto w-[calc(100%-2rem)] max-w-md rounded-4xl bg-white p-7 text-ink shadow-2xl shadow-indigo-950/30 backdrop:bg-ink/40';
