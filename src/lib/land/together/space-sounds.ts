// Space's sounds when the children make something together (space.ts): soft, airy whooshes of meteors and the
// storm's rush with bells like sparks in it; stardust tinkling down; and the constellation's bells, a note for
// each star a child lights and for each line that joins them, rising, all from the pentatonic scale, so any of
// them sound right together. Quiet, never sudden: they're played through the stage (`host.hear`), which keeps
// them off when a grown-up turned the sounds off.

import { note, notes, swell, whoosh } from '#lib/media/sound.ts';

/** A meteor flashing by: a soft, airy whoosh, falling from high to low. */
export function streakBy(gain: number) {
	whoosh(0, 0.6, { from: 3200, to: 900, q: 1.4, gain });
}

/**
 * The storm's rush for `length` seconds: a long, airy swell that builds and calms, and high bells now and then,
 * like sparks.
 */
export function rush(length: number) {
	swell(0, length, { from: 650, to: 1500, q: 0.6, gain: 0.045, rise: 2.5, fall: length * 0.4 });
	for (let at = 0.8; at < length * 0.65; at += 0.3 + Math.random() * 0.45)
		note(10 + Math.floor(Math.random() * 6), {
			when: at,
			gain: 0.02 + Math.random() * 0.02
		});
}

/** A meteor bursting into sparkles: two quick, high notes. */
export function sparkle() {
	const step = 11 + Math.floor(Math.random() * 4);
	note(step, { instrument: 'xylophone', gain: 0.035 });
	note(step + 2, { instrument: 'xylophone', when: 0.07, gain: 0.03 });
}

/** Stardust falling for the creatures: a soft run of bells, down the scale. */
export function stardust() {
	notes([14, 13, 12, 11, 10, 9], 0.12, { gain: 0.05 });
}

/** One bell, a star lit or a line drawn: `step` up the pentatonic scale from middle C. */
export function chime(step: number, gain: number) {
	note(step, { gain });
}

/** The constellation joined up: its notes together, rippling up, and a high one ringing over them. */
export function joined() {
	notes([5, 7, 9, 12, 14], 0.06, { gain: 0.07 });
	note(17, { when: 0.5, gain: 0.05 });
}

/** The stars drifting apart: a slow run of bells going down, fading. */
export function farewell() {
	for (let i = 0; i < 5; i++) note(12 - i * 2, { when: i * 0.32, gain: 0.05 - i * 0.007 });
}
