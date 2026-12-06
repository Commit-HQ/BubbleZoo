// The sounds of what the dinosaurs' children make together (dinosaurs.ts): the dust storm's wind, and a baby
// hatching after it; a stomp for every tap, and the big eruption's deep, soft roar and its stones landing. All
// soft and low, so nothing startles a room: no bangs, and the highest sounds are a baby's squeaks. Play them
// through `host.hear`, which keeps them quiet when a grown-up turned the sounds off.

import { audio, pentatonic, speaker, swell, thump, tone, whoosh } from '#lib/media/sound.ts';

/** The dust storm's wind, swelling in, blowing for `length` seconds and dying away, with a whistle over it. */
export function duststorm(length: number, gain = 0.07) {
	try {
		const output = audio();
		const start = output.currentTime;
		swell(output, start, length, {
			from: 260,
			to: 520,
			q: 0.6,
			gain,
			rise: 2.5,
			fall: 4
		});
		swell(output, start + 1, length - 2, {
			from: 900,
			to: 1300,
			q: 3,
			gain: gain * 0.18,
			rise: 3,
			fall: 4
		});
	} catch {
		// Silence is fine.
	}
}

/** A child's stomp: a soft, low thud and a puff of dust. */
export function stomp(gain = 0.08) {
	try {
		const output = audio();
		thump(output, 0, { frequency: 64, gain, length: 0.28 });
		whoosh(output, output.currentTime, 0.25, {
			type: 'lowpass',
			from: 420,
			to: 120,
			gain: gain * 0.35
		});
	} catch {
		// Silence is fine.
	}
}

/** The big eruption's lava fountain: a deep, steady roar with a fizz over it, for `length` seconds. */
export function fountain(length: number, gain = 0.06) {
	try {
		const output = audio();
		const start = output.currentTime;
		swell(output, start, length, {
			type: 'lowpass',
			from: 240,
			to: 130,
			q: 0.7,
			gain,
			rise: 1.5,
			fall: 3.5
		});
		swell(output, start + 0.6, length - 1, {
			from: 1800,
			to: 1100,
			q: 1.2,
			gain: gain * 0.12,
			rise: 1.5,
			fall: 3
		});
	} catch {
		// Silence is fine.
	}
}

/** A glowing stone landing in the sand: a soft, low plop. */
export function plop(gain = 0.05) {
	try {
		const output = audio();
		thump(output, 0, { frequency: 92, gain, length: 0.18 });
	} catch {
		// Silence is fine.
	}
}

/** A few bright notes running up, as the creatures skip off and back. */
export function skip(gain = 0.05) {
	try {
		const start = audio().currentTime;
		for (let i = 0; i < 5; i++)
			tone(pentatonic(8 + i), { instrument: 'xylophone', when: start + i * 0.09, gain });
	} catch {
		// Silence is fine.
	}
}

/** The egg wobbling: a little wooden tock. */
export function tock(gain = 0.06) {
	try {
		tone(pentatonic(6 + Math.floor(Math.random() * 2)), { instrument: 'xylophone', gain });
	} catch {
		// Silence is fine.
	}
}

/** The egg's shell cracking: two tiny clicks. */
export function crack(gain = 0.05) {
	try {
		const output = audio();
		for (const at of [0, 0.07])
			whoosh(output, output.currentTime + at, 0.05, { from: 3200, to: 2200, q: 2, gain });
	} catch {
		// Silence is fine.
	}
}

/** A baby dinosaur's squeak: two little rising chirps. */
export function squeak(gain = 0.06) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (const [at, low, high] of [
			[0, 620, 1150],
			[0.2, 700, 1400]
		]) {
			const when = start + at;
			const oscillator = output.createOscillator();
			oscillator.type = 'triangle';
			oscillator.frequency.setValueAtTime(low, when);
			oscillator.frequency.exponentialRampToValueAtTime(high, when + 0.12);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, when);
			volume.gain.exponentialRampToValueAtTime(gain, when + 0.02);
			volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(when);
			oscillator.stop(when + 0.18);
		}
	} catch {
		// Silence is fine.
	}
}

/** The egg hatching: three bells, up. */
export function hatch(gain = 0.08) {
	try {
		const start = audio().currentTime;
		for (let i = 0; i < 3; i++) tone(pentatonic(7 + i * 2), { when: start + 0.1 + i * 0.1, gain });
	} catch {
		// Silence is fine.
	}
}
