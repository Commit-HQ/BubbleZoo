// The forest's sounds for what its children make together (forest.ts): a storm's wind and its far-off thunder,
// mushrooms popping up after it, a firefly lighting where a finger tapped, the owl's soft hoot, and the birds
// waking at dawn. All soft and low, made from the shared sounds' pieces (src/lib/media/sound.ts), and always
// played through `host.hear`, which keeps them quiet when a grown-up turned the sounds off.

import { note, SILENT, swell, thump, voice } from '#lib/media/sound.ts';

/** Thunder far away: a low, soft roll with a deep thud or two in it, swelling in rather than cracking. */
export function thunder(gain: number) {
	swell(0, 3.6, { type: 'lowpass', from: 150, to: 70, q: 0.6, gain, rise: 0.7, fall: 2.4 });
	thump(0.55, { frequency: 50, gain: gain * 0.8, length: 0.9 });
	thump(1.4, { frequency: 44, gain: gain * 0.55, length: 1.1 });
}

/** The storm's wind for `length` seconds: a long, rushing swell, low and breathy. */
export function storm(length: number, gain: number) {
	swell(0, length, { from: 300, to: 650, q: 0.6, gain, rise: 2.5, fall: 4 });
}

/** A mushroom popping up out of the ground: a soft wooden note, the `step`th of the scale, and a tiny plop. */
export function plop(step: number) {
	note(step, { instrument: 'xylophone', gain: 0.06 });
	voice(0, { pitch: [260, [0.07, 620]], loudness: [0.03, [0.1, SILENT]] });
}

/** A firefly lighting up: one high, soft bell note, the `step`th of the scale, so the taps rise as they gather. */
export function glimmer(step: number) {
	note(step, { gain: 0.035 });
}

/**
 * The owl's hoot: a soft, round "hoo… hoo-hoooo", like blowing across a bottle, with a little wobble. Louder
 * when a child touched the owl than when it hoots by itself.
 */
export function hoot(gain: number) {
	for (const [at, length, higher] of [
		[0, 0.45, 1],
		[0.7, 0.2, 1.05],
		[0.95, 0.7, 0.97]
	]) {
		const note = 360 * higher;
		voice(at, {
			pitch: [note * 0.9, [0.09, note], [length, note * 0.93]],
			wobble: { rate: [5.5], depth: note * 0.012 },
			loudness: [SILENT, [0.08, gain], [length * 0.55, gain], [length, SILENT]]
		});
	}
	// A breath of air through it.
	swell(0, 1.7, { from: 380, to: 340, q: 5, gain: gain * 0.12, rise: 0.1, fall: 0.6 });
}

/** Birds waking at dawn: a few quick, high chirps, far off. */
export function chirps() {
	for (const [at, from, to] of [
		[0, 2600, 3400],
		[0.16, 2800, 3600],
		[0.7, 3100, 2500],
		[1.5, 2500, 3300],
		[1.64, 2700, 3500]
	])
		voice(at, {
			pitch: [from, [0.09, to]],
			loudness: [SILENT, [0.015, 0.03], [0.1, SILENT]]
		});
}
