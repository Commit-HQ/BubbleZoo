// Kopački rit's sounds for what the children make together (wetland.ts): a frog's croak on a note of the
// pentatonic scale, the same note held long for the frogs' choir, and the summer downpour, with drops plinking
// into the pond and thunder rolling softly far off. Made from tones and noise like the app's other sounds
// (src/lib/media/sound.ts), and always played through the world's `hear`, so the grown-up's sound switch holds.

import {
	audio,
	filterOf,
	follow,
	pentatonic,
	SILENT,
	speaker,
	swell,
	thump,
	voice,
	type Path
} from '#lib/media/sound.ts';

/** How fast a frog's burr shakes its note, a second: what makes a plain tone a croak. */
const BURR = 27;

/**
 * A frog's croak on a step of the pentatonic scale (0 is middle C, negative steps are a bullfrog's): "rib-bit",
 * two quick syllables, each sliding up onto the note, or one note held for `length` seconds, for a song. `when`
 * is seconds from now.
 */
export function croak(
	step: number,
	{ gain, when = 0, length }: { gain: number; when?: number; length?: number }
) {
	const output = audio();
	const start = output.currentTime + when;
	const frequency = pentatonic(step);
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
	const volume = output.createGain();
	const filter = filterOf({ type: 'lowpass', frequency: frequency * 4 });
	oscillator.connect(shaken).connect(filter).connect(volume).connect(speaker());
	/** One syllable, `at` so many seconds: it slides up onto the note and dies away at once, or holds it first. */
	const syllable = (at: number, loudness: Path) => {
		follow(oscillator.frequency, start + at, [frequency * 0.84, [0.05, frequency]]);
		return follow(volume.gain, start + at, loudness);
	};
	let end: number;
	if (length === undefined) {
		syllable(0, [SILENT, [0.02, gain], [0.1, SILENT]]);
		end = syllable(0.15, [SILENT, [0.02, gain], [0.16, SILENT]]);
	} else {
		const held = Math.max(0.2, length);
		end = syllable(0, [SILENT, [0.04, gain], [held * 0.55, gain], [held, SILENT]]);
	}
	for (const source of [oscillator, burr]) {
		source.start(start);
		source.stop(end + 0.05);
	}
}

/** Thunder far off: a soft, low roll that swells and dies away, never a crack. */
export function thunder(gain: number, when = 0) {
	swell(when, 3.8, { type: 'lowpass', from: 230, to: 70, q: 0.6, gain, rise: 0.6, fall: 2.6 });
	thump(when + 0.3, { frequency: 55, gain: gain * 0.8, length: 1 });
}

/** How many drops plink into the pond in a downpour, one after another. */
const PLIPS = 36;

/**
 * A summer downpour, `length` seconds: the hiss of rain everywhere, its drumming on the leaves, and drops
 * plinking into the pond, little high notes here and there.
 */
export function downpour(length: number) {
	const gain = 0.06;
	swell(0, length, {
		type: 'highpass',
		from: 2600,
		to: 2000,
		q: 0.5,
		gain,
		rise: 2.2,
		fall: 3.5
	});
	swell(0, length, { from: 900, to: 650, q: 0.6, gain: gain * 0.5, rise: 2.6, fall: 3.5 });
	for (let i = 0; i < PLIPS; i++) {
		const when = 1.5 + Math.random() * (length - 4.5);
		const pitch = 900 + Math.random() * 900;
		voice(when, {
			pitch: [pitch, [0.04, pitch * 1.7]],
			loudness: [SILENT, [0.005, gain * 0.4], [0.06, SILENT]]
		});
	}
}
