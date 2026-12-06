// Winter's sounds for what the children make together: the soft howl of a blizzard, the bells of the northern
// lights, and the little notes of sparks and of lights touched. Made from the shared tones and noise
// (src/lib/media/sound.ts), soft, so they never startle a room; always played through `host.hear`, which keeps
// them quiet when a grown-up turned the sounds off.

import { audio, noiseFrom, pentatonic, speaker, swell, tone } from '#lib/media/sound.ts';

/**
 * A blizzard's wind for `length` seconds: a soft rushing, and over it a gentle howl, a narrow band of noise that
 * slides slowly up and down, as wind does round the corner of a house. It swells in, holds, and dies away.
 */
export function howl(length = 20, gain = 0.05) {
	try {
		const output = audio();
		const start = output.currentTime;
		swell(output, start, length, {
			type: 'lowpass',
			from: 520,
			to: 760,
			q: 0.5,
			gain,
			rise: 3,
			fall: 5
		});
		const source = noiseFrom(output);
		const filter = output.createBiquadFilter();
		filter.type = 'bandpass';
		filter.Q.value = 9;
		const volume = output.createGain();
		filter.frequency.setValueAtTime(340, start);
		volume.gain.setValueAtTime(0.0001, start);
		// Each rise of the howl is a gust: higher and a little louder, then down again.
		let at = 1.2;
		while (at < length - 1.5) {
			const high = Math.random() < 0.5;
			filter.frequency.linearRampToValueAtTime(
				high ? 560 + Math.random() * 180 : 300 + Math.random() * 90,
				start + at
			);
			const level =
				gain * (high ? 2.6 : 1.4) * Math.min(1, at / 3) * Math.min(1, (length - at) / 4);
			volume.gain.linearRampToValueAtTime(Math.max(0.0001, level), start + at);
			at += 1.4 + Math.random() * 1.3;
		}
		volume.gain.linearRampToValueAtTime(0.0001, start + length);
		source.connect(filter).connect(volume).connect(speaker(output));
		source.start(start);
		source.stop(start + length + 0.05);
	} catch {
		// Silence is fine.
	}
}

/** A quick, soft rush of wind as the blizzard gathers, louder the nearer it is. */
export function breeze(gain = 0.02) {
	try {
		const output = audio();
		swell(output, output.currentTime, 3.2, { from: 380, to: 820, q: 0.7, gain });
	} catch {
		// Silence is fine.
	}
}

/**
 * The northern lights coming: a chord of bells, up, one note after another, over a soft, slow hum of the same
 * chord that holds while the lights are up and fades with them.
 */
export function lights(length = 18, gain = 0.07) {
	try {
		const output = audio();
		const start = output.currentTime;
		// C, E, G, C and E, going up, then three of them again, softer: the pentatonic scale keeps them in tune
		// with the rest of the app's notes.
		[5, 7, 8, 10, 12].forEach((step, i) =>
			tone(pentatonic(step), { instrument: 'bell', when: start + i * 0.22, gain })
		);
		[7, 8, 10].forEach((step, i) =>
			tone(pentatonic(step), { instrument: 'bell', when: start + 2.4 + i * 0.3, gain: gain * 0.6 })
		);
		const filter = output.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = 900;
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		volume.gain.exponentialRampToValueAtTime(gain * 0.32, start + 3);
		volume.gain.setValueAtTime(gain * 0.32, start + length - 5);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
		filter.connect(volume).connect(speaker(output));
		for (const [step, detune] of [
			[0, -4],
			[2, 3],
			[3, -2]
		]) {
			const oscillator = output.createOscillator();
			oscillator.type = 'sine';
			oscillator.frequency.value = pentatonic(step);
			oscillator.detune.value = detune;
			oscillator.connect(filter);
			oscillator.start(start);
			oscillator.stop(start + length + 0.05);
		}
	} catch {
		// Silence is fine.
	}
}

/** A bell for a touch on the lights: low at the left of the sky, high at the right. */
export function shimmer(across: number, gain = 0.1) {
	try {
		const output = audio();
		const step = 5 + Math.round(Math.min(1, Math.max(0, across)) * 7);
		tone(pentatonic(step), { instrument: 'bell', gain });
		tone(pentatonic(step + 2), {
			instrument: 'bell',
			when: output.currentTime + 0.12,
			gain: gain * 0.5
		});
	} catch {
		// Silence is fine.
	}
}

/** A tiny, high note for a spark going up: higher the nearer the group is to the lights. */
export function spark(height: number, gain = 0.03) {
	try {
		tone(pentatonic(9 + Math.round(Math.min(1, Math.max(0, height)) * 5)), {
			instrument: 'bell',
			gain
		});
	} catch {
		// Silence is fine.
	}
}
