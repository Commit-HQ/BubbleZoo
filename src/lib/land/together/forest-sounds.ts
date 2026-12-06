// The forest's sounds for what its children make together (forest.ts): a storm's wind and its far-off thunder,
// mushrooms popping up after it, a firefly lighting where a finger tapped, the owl's soft hoot, and the birds
// waking at dawn. All soft and low, made from the shared sounds' pieces (src/lib/media/sound.ts), and always
// played through `host.hear`, which keeps them quiet when a grown-up turned the sounds off.

import { audio, pentatonic, speaker, swell, thump, tone } from '#lib/media/sound.ts';

/** Thunder far away: a low, soft roll with a deep thud or two in it, swelling in rather than cracking. */
export function thunder(gain = 0.07) {
	try {
		const output = audio();
		const start = output.currentTime;
		swell(output, start, 3.6, {
			type: 'lowpass',
			from: 150,
			to: 70,
			q: 0.6,
			gain,
			rise: 0.7,
			fall: 2.4
		});
		thump(output, 0.55, { frequency: 50, gain: gain * 0.8, length: 0.9 });
		thump(output, 1.4, { frequency: 44, gain: gain * 0.55, length: 1.1 });
	} catch {
		// Silence is fine.
	}
}

/** The storm's wind for `length` seconds: a long, rushing swell, low and breathy. */
export function storm(length: number, gain = 0.05) {
	try {
		const output = audio();
		swell(output, output.currentTime, length, {
			from: 300,
			to: 650,
			q: 0.6,
			gain,
			rise: 2.5,
			fall: 4
		});
	} catch {
		// Silence is fine.
	}
}

/** A mushroom popping up out of the ground: a soft wooden note, the `step`th of the scale, and a tiny plop. */
export function plop(step: number, gain = 0.06) {
	try {
		const output = audio();
		const start = output.currentTime;
		tone(pentatonic(step), { instrument: 'xylophone', gain });
		const oscillator = output.createOscillator();
		const volume = output.createGain();
		oscillator.frequency.setValueAtTime(260, start);
		oscillator.frequency.exponentialRampToValueAtTime(620, start + 0.07);
		volume.gain.setValueAtTime(gain * 0.5, start);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
		oscillator.connect(volume).connect(speaker(output));
		oscillator.start(start);
		oscillator.stop(start + 0.12);
	} catch {
		// Silence is fine.
	}
}

/** A firefly lighting up: one high, soft bell note, the `step`th of the scale, so the taps rise as they gather. */
export function glimmer(step: number, gain = 0.035) {
	try {
		tone(pentatonic(step), { instrument: 'bell', gain });
	} catch {
		// Silence is fine.
	}
}

/**
 * The owl's hoot: a soft, round "hoo… hoo-hoooo", like blowing across a bottle, with a little wobble. Louder
 * when a child touched the owl than when it hoots by itself.
 */
export function hoot(gain = 0.07) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (const [at, length, pitch] of [
			[0, 0.45, 1],
			[0.7, 0.2, 1.05],
			[0.95, 0.7, 0.97]
		]) {
			const when = start + at;
			const f = 360 * pitch;
			const oscillator = output.createOscillator();
			oscillator.frequency.setValueAtTime(f * 0.9, when);
			oscillator.frequency.exponentialRampToValueAtTime(f, when + 0.09);
			oscillator.frequency.exponentialRampToValueAtTime(f * 0.93, when + length);
			const wobble = output.createOscillator();
			wobble.frequency.value = 5.5;
			const depth = output.createGain();
			depth.gain.value = f * 0.012;
			wobble.connect(depth).connect(oscillator.frequency);
			const envelope = output.createGain();
			envelope.gain.setValueAtTime(0.0001, when);
			envelope.gain.exponentialRampToValueAtTime(gain, when + 0.08);
			envelope.gain.setValueAtTime(gain, when + length * 0.55);
			envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
			oscillator.connect(envelope).connect(speaker(output));
			for (const source of [oscillator, wobble]) {
				source.start(when);
				source.stop(when + length + 0.05);
			}
		}
		// A breath of air through it.
		swell(output, start, 1.7, {
			from: 380,
			to: 340,
			q: 5,
			gain: gain * 0.12,
			rise: 0.1,
			fall: 0.6
		});
	} catch {
		// Silence is fine.
	}
}

/** Birds waking at dawn: a few quick, high chirps, far off. */
export function chirps(gain = 0.03) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (const [at, from, to] of [
			[0, 2600, 3400],
			[0.16, 2800, 3600],
			[0.7, 3100, 2500],
			[1.5, 2500, 3300],
			[1.64, 2700, 3500]
		]) {
			const when = start + at;
			const oscillator = output.createOscillator();
			oscillator.frequency.setValueAtTime(from, when);
			oscillator.frequency.exponentialRampToValueAtTime(to, when + 0.09);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, when);
			volume.gain.exponentialRampToValueAtTime(gain, when + 0.015);
			volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(when);
			oscillator.stop(when + 0.12);
		}
	} catch {
		// Silence is fine.
	}
}
