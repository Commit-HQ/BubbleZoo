// The sounds of what the children make together in the sea (together.ts): the rush of a whirlpool going round, the
// bubbles it lets go, and the bells of the glowing plankton's night. Soft, like everything the sea plays, and from
// the pentatonic scale, so they fit whatever else is sounding. Play them through the sea's `hear`, which keeps
// quiet when a grown-up turned the sounds off.

import { audio, noiseFrom, pentatonic, speaker, tone } from '#lib/media/sound.ts';

/**
 * Water rushing round for `length` seconds: noise through a filter that sweeps up and down as the water goes
 * round, swelling in over `rise` seconds and dying away over `fall`.
 */
export function swirling(length: number, gain: number, rise = length / 3, fall = length / 3) {
	try {
		const output = audio();
		const start = output.currentTime;
		const source = noiseFrom(output);
		const filter = output.createBiquadFilter();
		filter.type = 'bandpass';
		filter.Q.value = 1.4;
		filter.frequency.value = 520;
		// Round and round: the filter's note goes up and down about once a second.
		const round = output.createOscillator();
		round.frequency.value = 0.9;
		const depth = output.createGain();
		depth.gain.value = 220;
		round.connect(depth).connect(filter.frequency);
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		volume.gain.exponentialRampToValueAtTime(gain, start + rise);
		volume.gain.setValueAtTime(gain, start + length - fall);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
		source.connect(filter).connect(volume).connect(speaker(output));
		for (const node of [source, round]) {
			node.start(start);
			node.stop(start + length + 0.05);
		}
	} catch {
		// Silence is fine.
	}
}

/** Bubbles rising to the surface: `count` soft bloops, each a little higher, over `length` seconds. */
export function bloops(count: number, length: number, gain = 0.05) {
	try {
		const output = audio();
		for (let i = 0; i < count; i++) {
			const start = output.currentTime + (i / count) * length + Math.random() * 0.12;
			const low = 260 + Math.random() * 200 + i * 18;
			const oscillator = output.createOscillator();
			oscillator.frequency.setValueAtTime(low, start);
			oscillator.frequency.exponentialRampToValueAtTime(low * 2.4, start + 0.09);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, start);
			volume.gain.exponentialRampToValueAtTime(gain, start + 0.015);
			volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(start);
			oscillator.stop(start + 0.14);
		}
	} catch {
		// Silence is fine.
	}
}

/** Bells, one after another `every` seconds: steps of the pentatonic scale. */
function bells(steps: number[], every: number, gain: number) {
	try {
		const now = audio().currentTime;
		steps.forEach((step, i) => tone(pentatonic(step), { when: now + i * every, gain }));
	} catch {
		// Silence is fine.
	}
}

/** Night falling in the sea: a slow lullaby of bells, down. */
export function nightfall() {
	bells([12, 9, 7, 4, 7, 2], 0.45, 0.06);
}

/** A glowing plankton spark: one high bell, a different one each time. */
export function glint(gain = 0.04) {
	bells([10 + Math.floor(Math.random() * 6)], 0, gain);
}

/** The light coming back down from the surface: bells, up. */
export function morning() {
	bells([5, 7, 9, 10, 12, 14], 0.22, 0.06);
}
