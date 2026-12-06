// Space's sounds when the children make something together (space.ts): soft, airy whooshes of meteors and the
// storm's rush with bells like sparks in it; stardust tinkling down; and the constellation's bells, a note for
// each star a child lights and for each line that joins them, rising, all from the pentatonic scale, so any of
// them sound right together. Quiet, never sudden: they're played through the stage (`host.hear`), which keeps
// them off when a grown-up turned the sounds off.

import { audio, pentatonic, swell, tone, whoosh } from '#lib/media/sound.ts';

/** A meteor flashing by: a soft, airy whoosh, falling from high to low. */
export function streakBy(gain = 0.02) {
	const output = audio();
	whoosh(output, output.currentTime, 0.6, { from: 3200, to: 900, q: 1.4, gain });
}

/**
 * The storm's rush for `length` seconds: a long, airy swell that builds and calms, and high bells now and then,
 * like sparks.
 */
export function rush(length: number, gain = 0.045) {
	const output = audio();
	const now = output.currentTime;
	swell(output, now, length, {
		from: 650,
		to: 1500,
		q: 0.6,
		gain,
		rise: 2.5,
		fall: length * 0.4
	});
	for (let at = 0.8; at < length * 0.65; at += 0.3 + Math.random() * 0.45)
		tone(pentatonic(10 + Math.floor(Math.random() * 6)), {
			when: now + at,
			gain: 0.02 + Math.random() * 0.02
		});
}

/** A meteor bursting into sparkles: two quick, high notes. */
export function sparkle() {
	const now = audio().currentTime;
	const step = 11 + Math.floor(Math.random() * 4);
	tone(pentatonic(step), { instrument: 'xylophone', gain: 0.035, when: now });
	tone(pentatonic(step + 2), { instrument: 'xylophone', gain: 0.03, when: now + 0.07 });
}

/** Stardust falling for the creatures: a soft run of bells, down the scale. */
export function stardust() {
	const now = audio().currentTime;
	for (let i = 0; i < 6; i++) tone(pentatonic(14 - i), { when: now + i * 0.12, gain: 0.05 });
}

/** One bell, a star lit or a line drawn: `step` up the pentatonic scale from middle C. */
export function chime(step: number, gain = 0.06) {
	tone(pentatonic(step), { gain });
}

/** The constellation joined up: its notes together, rippling up, and a high one ringing over them. */
export function joined() {
	const now = audio().currentTime;
	[5, 7, 9, 12, 14].forEach((step, i) =>
		tone(pentatonic(step), { when: now + i * 0.06, gain: 0.07 })
	);
	tone(pentatonic(17), { when: now + 0.5, gain: 0.05 });
}

/** The stars drifting apart: a slow run of bells going down, fading. */
export function farewell() {
	const now = audio().currentTime;
	for (let i = 0; i < 5; i++)
		tone(pentatonic(12 - i * 2), { when: now + i * 0.32, gain: 0.05 - i * 0.007 });
}
