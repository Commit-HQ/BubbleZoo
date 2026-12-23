// The sounds of what the dinosaurs' children make together (dinosaurs.ts): the dust storm's wind, and a baby
// hatching after it; a stomp for every tap, and the big eruption's deep, soft roar and its stones landing. All
// soft and low, so nothing startles a room: no bangs, and the highest sounds are a baby's squeaks. Play them
// through `host.hear`, which keeps them quiet when a grown-up turned the sounds off.

import { note, notes, SILENT, swell, thump, voice, whoosh } from '#lib/media/sound.ts';

/** The dust storm's wind, swelling in, blowing for `length` seconds and dying away, with a whistle over it. */
export function duststorm(length: number, gain: number) {
	swell(0, length, { from: 260, to: 520, q: 0.6, gain, rise: 2.5, fall: 4 });
	swell(1, length - 2, { from: 900, to: 1300, q: 3, gain: gain * 0.18, rise: 3, fall: 4 });
}

/** A child's stomp: a soft, low thud and a puff of dust. */
export function stomp(gain: number) {
	thump(0, { frequency: 64, gain, length: 0.28 });
	whoosh(0, 0.25, { type: 'lowpass', from: 420, to: 120, gain: gain * 0.35 });
}

/** The big eruption's lava fountain: a deep, steady roar with a fizz over it, for `length` seconds. */
export function fountain(length: number, gain: number) {
	swell(0, length, {
		type: 'lowpass',
		from: 240,
		to: 130,
		q: 0.7,
		gain,
		rise: 1.5,
		fall: 3.5
	});
	swell(0.6, length - 1, {
		from: 1800,
		to: 1100,
		q: 1.2,
		gain: gain * 0.12,
		rise: 1.5,
		fall: 3
	});
}

/** A glowing stone landing in the sand: a soft, low plop. */
export function plop(gain: number) {
	thump(0, { frequency: 92, gain, length: 0.18 });
}

/** A few bright notes running up, as the creatures skip off and back. */
export function skip(gain: number) {
	notes([8, 9, 10, 11, 12], 0.09, { instrument: 'xylophone', gain });
}

/** The egg wobbling: a little wooden tock. */
export function tock(gain: number) {
	note(6 + Math.floor(Math.random() * 2), { instrument: 'xylophone', gain });
}

/** The egg's shell cracking: two tiny clicks. */
export function crack(gain: number) {
	for (const at of [0, 0.07]) whoosh(at, 0.05, { from: 3200, to: 2200, q: 2, gain });
}

/** A baby dinosaur's squeak: two little rising chirps. */
export function squeak(gain: number) {
	for (const [at, low, high] of [
		[0, 620, 1150],
		[0.2, 700, 1400]
	])
		voice(at, {
			type: 'triangle',
			pitch: [low, [0.12, high]],
			loudness: [SILENT, [0.02, gain], [0.16, SILENT]]
		});
}

/** The egg hatching: three bells, up. */
export function hatch(gain: number) {
	notes([7, 9, 11], 0.1, { when: 0.1, gain });
}
