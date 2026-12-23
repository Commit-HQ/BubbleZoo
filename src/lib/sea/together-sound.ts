// The sounds of what the children make together in the sea (together.ts): the rush of a whirlpool going round, the
// bubbles it lets go, and the bells of the glowing plankton's night. Soft, like everything the sea plays, and from
// the pentatonic scale, so they fit whatever else is sounding. Play them through the sea's `hear`, which keeps
// quiet when a grown-up turned the sounds off.

import { hiss, note, notes, SILENT, voice } from '#lib/media/sound.ts';

/**
 * Water rushing round for `length` seconds: noise through a filter that sweeps up and down as the water goes
 * round, about once a second, swelling in over `rise` seconds and dying away over `fall`.
 */
export function swirling(length: number, gain: number, rise = length / 3, fall = length / 3) {
	hiss(0, {
		q: 1.4,
		pitch: [520],
		wobble: { rate: [0.9], depth: 220 },
		loudness: [SILENT, [rise, gain], [length - fall, gain], [length, SILENT]]
	});
}

/** Bubbles rising to the surface: `count` soft bloops, each a little higher, over `length` seconds. */
export function bloops(count: number, length: number) {
	for (let i = 0; i < count; i++) {
		const when = (i / count) * length + Math.random() * 0.12;
		const low = 260 + Math.random() * 200 + i * 18;
		voice(when, {
			pitch: [low, [0.09, low * 2.4]],
			loudness: [SILENT, [0.015, 0.05], [0.12, SILENT]]
		});
	}
}

/** Night falling in the sea: a slow lullaby of bells, down. */
export function nightfall() {
	notes([12, 9, 7, 4, 7, 2], 0.45, { gain: 0.06 });
}

/** A glowing plankton spark: one high bell, a different one each time. */
export function glint(gain: number) {
	note(10 + Math.floor(Math.random() * 6), { gain });
}

/** The light coming back down from the surface: bells, up. */
export function morning() {
	notes([5, 7, 9, 10, 12, 14], 0.22, { gain: 0.06 });
}
