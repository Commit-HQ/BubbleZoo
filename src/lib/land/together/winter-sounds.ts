// Winter's sounds for what the children make together: the soft howl of a blizzard, the bells of the northern
// lights, and the little notes of sparks and of lights touched. Made from the shared tones and noise
// (src/lib/media/sound.ts), soft, so they never startle a room; always played through `host.hear`, which keeps
// them quiet when a grown-up turned the sounds off.

import {
	audio,
	filterOf,
	follow,
	noiseSource,
	note,
	notes,
	pentatonic,
	SILENT,
	speaker,
	swell,
	voice
} from '#lib/media/sound.ts';
import { clamp01 } from '#lib/maths.ts';

/**
 * A blizzard's wind for `length` seconds: a soft rushing, and over it a gentle howl, a narrow band of noise that
 * slides slowly up and down, as wind does round the corner of a house. It swells in, holds, and dies away.
 */
export function howl(length: number, gain: number) {
	swell(0, length, { type: 'lowpass', from: 520, to: 760, q: 0.5, gain, rise: 3, fall: 5 });
	// Each rise of the howl is a gust: higher and a little louder, then down again.
	const pitch: [number, number][] = [];
	const loudness: [number, number][] = [];
	for (let at = 1.2; at < length - 1.5; at += 1.4 + Math.random() * 1.3) {
		const high = Math.random() < 0.5;
		pitch.push([at, high ? 560 + Math.random() * 180 : 300 + Math.random() * 90]);
		const level = gain * (high ? 2.6 : 1.4) * Math.min(1, at / 3) * Math.min(1, (length - at) / 4);
		loudness.push([at, level]);
	}
	const output = audio();
	const start = output.currentTime;
	const source = noiseSource();
	const filter = filterOf({ type: 'bandpass', frequency: 340, q: 9 });
	const volume = output.createGain();
	follow(filter.frequency, start, [340, ...pitch], true);
	follow(volume.gain, start, [SILENT, ...loudness, [length, SILENT]], true);
	source.connect(filter).connect(volume).connect(speaker());
	source.start(start, Math.random());
	source.stop(start + length + 0.05);
}

/** A quick, soft rush of wind as the blizzard gathers, louder the nearer it is. */
export function breeze(gain: number) {
	swell(0, 3.2, { from: 380, to: 820, q: 0.7, gain });
}

/**
 * The northern lights coming: a chord of bells, up, one note after another, over a soft, slow hum of the same
 * chord that holds while the lights are up and fades with them.
 */
export function lights(length: number, gain: number) {
	// C, E, G, C and E, going up, then three of them again, softer: the pentatonic scale keeps them in tune
	// with the rest of the app's notes.
	notes([5, 7, 8, 10, 12], 0.22, { gain });
	notes([7, 8, 10], 0.3, { when: 2.4, gain: gain * 0.6 });
	for (const [step, cents] of [
		[0, -4],
		[2, 3],
		[3, -2]
	])
		voice(0, {
			// A little out of tune with each other, so they shimmer.
			pitch: [pentatonic(step) * 2 ** (cents / 1200)],
			filter: { type: 'lowpass', frequency: 900 },
			loudness: [SILENT, [3, gain * 0.32], [length - 5, gain * 0.32], [length, SILENT]]
		});
}

/** A bell for a touch on the lights: low at the left of the sky, high at the right. */
export function shimmer(across: number) {
	const step = 5 + Math.round(clamp01(across) * 7);
	note(step, { gain: 0.1 });
	note(step + 2, { when: 0.12, gain: 0.05 });
}

/** A tiny, high note for a spark going up: higher the nearer the group is to the lights. */
export function spark(height: number) {
	note(9 + Math.round(clamp01(height) * 5), { gain: 0.03 });
}
