// Kopački rit's sounds for what the children make together (wetland.ts): a frog's croak on a note of the
// pentatonic scale, the same note held long for the frogs' choir, and the summer downpour, with drops plinking
// into the pond and thunder rolling softly far off. Made from tones and noise like the app's other sounds
// (src/lib/media/sound.ts), and always played through the world's `hear`, so the grown-up's sound switch holds.

import { audio, pentatonic, speaker, swell, thump } from '#lib/media/sound.ts';

/** The frogs' lowest note, step 0 (middle C): their notes are the xylophone's, so they fit with everything. */
const FROG_BASE = 261.63;
/** How fast a frog's burr shakes its note, a second: what makes a plain tone a croak. */
const BURR = 27;

/**
 * A frog's croak on a step of the pentatonic scale (0 is middle C, negative steps are a bullfrog's): "rib-bit",
 * two quick syllables, each sliding up onto the note, or one note held for `length` seconds, for a song. `when`
 * is seconds from now.
 */
export function croak(
	step: number,
	{ gain = 0.07, when = 0, length }: { gain?: number; when?: number; length?: number } = {}
) {
	try {
		const output = audio();
		const start = output.currentTime + when;
		const frequency = pentatonic(step, FROG_BASE);
		const long = length !== undefined;
		const syllables: [number, number][] = long
			? [[0, Math.max(0.2, length)]]
			: [
					[0, 0.1],
					[0.15, 0.16]
				];
		const [lastAt, lastLength] = syllables[syllables.length - 1];
		const end = start + lastAt + lastLength;
		const oscillator = output.createOscillator();
		oscillator.type = 'triangle';
		// The burr: a square wave shakes the note's volume many times a second.
		const burr = output.createOscillator();
		burr.type = 'square';
		burr.frequency.value = BURR;
		const depth = output.createGain();
		depth.gain.value = 0.38;
		const shaken = output.createGain();
		shaken.gain.value = 0.62;
		burr.connect(depth).connect(shaken.gain);
		const filter = output.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = frequency * 4;
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		for (const [at, held] of syllables) {
			const from = start + at;
			oscillator.frequency.setValueAtTime(frequency * 0.84, from);
			oscillator.frequency.exponentialRampToValueAtTime(frequency, from + 0.05);
			volume.gain.setValueAtTime(0.0001, from);
			volume.gain.exponentialRampToValueAtTime(gain, from + (long ? 0.04 : 0.02));
			// A sung note holds for a while before it dies away; a croak dies away at once.
			if (long) volume.gain.setValueAtTime(gain, from + held * 0.55);
			volume.gain.exponentialRampToValueAtTime(0.0001, from + held);
		}
		oscillator.connect(shaken).connect(filter).connect(volume).connect(speaker(output));
		for (const source of [oscillator, burr]) {
			source.start(start);
			source.stop(end + 0.05);
		}
	} catch {
		// Silence is fine.
	}
}

/** Thunder far off: a soft, low roll that swells and dies away, never a crack, `when` seconds from now. */
export function thunder(gain = 0.08, when = 0) {
	try {
		const output = audio();
		const start = output.currentTime + when;
		swell(output, start, 3.8, {
			type: 'lowpass',
			from: 230,
			to: 70,
			q: 0.6,
			gain,
			rise: 0.6,
			fall: 2.6
		});
		thump(output, when + 0.3, { frequency: 55, gain: gain * 0.8, length: 1 });
	} catch {
		// Silence is fine.
	}
}

/** How many drops plink into the pond in a downpour, one after another. */
const PLIPS = 36;

/**
 * A summer downpour, `length` seconds: the hiss of rain everywhere, its drumming on the leaves, and drops
 * plinking into the pond, little high notes here and there.
 */
export function downpour(length: number, gain = 0.06) {
	try {
		const output = audio();
		const start = output.currentTime;
		swell(output, start, length, {
			type: 'highpass',
			from: 2600,
			to: 2000,
			q: 0.5,
			gain,
			rise: 2.2,
			fall: 3.5
		});
		swell(output, start, length, {
			from: 900,
			to: 650,
			q: 0.6,
			gain: gain * 0.5,
			rise: 2.6,
			fall: 3.5
		});
		for (let i = 0; i < PLIPS; i++) {
			const when = start + 1.5 + Math.random() * (length - 4.5);
			const frequency = 900 + Math.random() * 900;
			const oscillator = output.createOscillator();
			oscillator.frequency.setValueAtTime(frequency, when);
			oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.7, when + 0.04);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, when);
			volume.gain.exponentialRampToValueAtTime(gain * 0.4, when + 0.005);
			volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(when);
			oscillator.stop(when + 0.07);
		}
	} catch {
		// Silence is fine.
	}
}
