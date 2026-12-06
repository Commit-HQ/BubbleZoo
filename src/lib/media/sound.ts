// The worlds' sounds, made with Web Audio from tones and noise, so there are no sound files to load: the
// camera's click, a bubble's pop where a finger touches, a xylophone note when food is eaten, bells when a new
// creature arrives, each creature's plays, and what happens now and then: sleigh bells, a whale's song, a
// volcano's rumble. Notes are from the pentatonic scale, so any of them together sound right. Browser-only.

/** Safari's audio session, which other browsers don't have. 'playback' plays even with an iPad's ringer off. */
type AudioSession = { type: string };

let context: AudioContext | undefined;
let noise: AudioBuffer | undefined;

/** The one audio context, made on the first touch. Call it from a touch at least once, as browsers ask. */
export function audio(): AudioContext {
	if (!context) {
		try {
			const session = (navigator as Navigator & { audioSession?: AudioSession }).audioSession;
			if (session) session.type = 'playback';
		} catch {
			// Other browsers play all the same.
		}
		context = new AudioContext({ latencyHint: 'interactive' });
	}
	if (context.state !== 'running') void context.resume().catch(() => {});
	return context;
}

let outlet: GainNode | undefined;

/**
 * Where every sound plays: a gain in front of the speakers, which `silence` fades out, so a world's long sounds (a
 * storm's wind, a choir) end with the world rather than carrying on over the next one.
 */
export function speaker(output: AudioContext): AudioNode {
	if (!outlet || outlet.context !== output) {
		outlet = output.createGain();
		outlet.connect(output.destination);
	}
	return outlet;
}

/** Fades out every sound playing now, as a world closes or a grown-up turns the sounds off; later ones play. */
export function silence() {
	const fading = outlet;
	if (!fading) return;
	outlet = undefined;
	try {
		const now = fading.context.currentTime;
		fading.gain.setValueAtTime(fading.gain.value, now);
		fading.gain.linearRampToValueAtTime(0, now + 0.25);
		setTimeout(() => fading.disconnect(), 400);
	} catch {
		fading.disconnect();
	}
}

/** Wakes the sound during a touch, so it can play later without one. */
export function wake() {
	try {
		audio();
	} catch {
		// Silence is fine.
	}
}

/**
 * A note of the pentatonic scale, C D E G A: step 0 is `base`, and each step up is the next note, an octave
 * every five steps, like an Orff xylophone with its F and B bars taken out.
 */
export function pentatonic(step: number, base = 261.63) {
	const semitones = [0, 2, 4, 7, 9];
	const octave = Math.floor(step / 5);
	const index = ((step % 5) + 5) % 5;
	return base * 2 ** (octave + semitones[index] / 12);
}

export type Instrument = 'bell' | 'xylophone';

const instruments: Record<Instrument, { attack: number; decay: number; partial: number }> = {
	bell: { attack: 0.002, decay: 1.4, partial: 2.76 },
	xylophone: { attack: 0.002, decay: 0.35, partial: 3.98 }
};

/** One note: a sine and one overtone, which is what makes it a bell or a xylophone. `when` is on the audio
 * context's clock; 0 is now. */
export function tone(
	frequency: number,
	{
		instrument = 'bell',
		when = 0,
		gain = 0.3
	}: { instrument?: Instrument; when?: number; gain?: number } = {}
) {
	const output = audio();
	const start = when || output.currentTime;
	const { attack, decay, partial } = instruments[instrument];
	const volume = output.createGain();
	volume.connect(speaker(output));
	volume.gain.setValueAtTime(0.0001, start);
	volume.gain.exponentialRampToValueAtTime(gain, start + attack);
	volume.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
	for (const [f, g] of [
		[frequency, 1],
		[frequency * partial, 0.18]
	]) {
		const oscillator = output.createOscillator();
		oscillator.frequency.value = f;
		const part = output.createGain();
		part.gain.value = g;
		oscillator.connect(part).connect(volume);
		oscillator.start(start);
		oscillator.stop(start + attack + decay + 0.05);
	}
}

/** The camera's click: a short burst of high noise. */
export function click() {
	try {
		const output = audio();
		const start = output.currentTime;
		if (!noise) {
			noise = output.createBuffer(1, output.sampleRate / 4, output.sampleRate);
			const data = noise.getChannelData(0);
			for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		}
		const source = output.createBufferSource();
		source.buffer = noise;
		const filter = output.createBiquadFilter();
		filter.type = 'highpass';
		filter.frequency.value = 7000;
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.3, start);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.06);
		source.connect(filter).connect(volume).connect(speaker(output));
		source.start(start);
		source.stop(start + 0.08);
	} catch {
		// Silence is fine.
	}
}

/** A bubble's pop: a quick rising whistle. */
export function pop() {
	try {
		const output = audio();
		const start = output.currentTime;
		const oscillator = output.createOscillator();
		const volume = output.createGain();
		oscillator.frequency.setValueAtTime(500, start);
		oscillator.frequency.exponentialRampToValueAtTime(1400, start + 0.06);
		volume.gain.setValueAtTime(0.25, start);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
		oscillator.connect(volume).connect(speaker(output));
		oscillator.start(start);
		oscillator.stop(start + 0.1);
	} catch {
		// Silence is fine.
	}
}

/** A big creature's roar: a low, rough note that rises and falls, for the dinosaurs, `when` seconds from now. */
export function growl(when = 0) {
	try {
		const output = audio();
		const start = output.currentTime + when;
		const oscillator = output.createOscillator();
		oscillator.type = 'sawtooth';
		oscillator.frequency.setValueAtTime(70, start);
		oscillator.frequency.linearRampToValueAtTime(120, start + 0.25);
		oscillator.frequency.linearRampToValueAtTime(55, start + 0.9);
		const wobble = output.createOscillator();
		wobble.frequency.value = 28;
		const depth = output.createGain();
		depth.gain.value = 14;
		wobble.connect(depth).connect(oscillator.frequency);
		const filter = output.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = 700;
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		volume.gain.exponentialRampToValueAtTime(0.3, start + 0.08);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 1.0);
		oscillator.connect(filter).connect(volume).connect(speaker(output));
		for (const source of [oscillator, wobble]) {
			source.start(start);
			source.stop(start + 1.05);
		}
	} catch {
		// Silence is fine.
	}
}

/** A hop's boing: a quick note that bends up. */
export function boing() {
	try {
		const output = audio();
		const start = output.currentTime;
		const oscillator = output.createOscillator();
		oscillator.type = 'triangle';
		oscillator.frequency.setValueAtTime(220, start);
		oscillator.frequency.exponentialRampToValueAtTime(660, start + 0.18);
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.2, start);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
		oscillator.connect(volume).connect(speaker(output));
		oscillator.start(start);
		oscillator.stop(start + 0.26);
	} catch {
		// Silence is fine.
	}
}

/** A shell's knock: a short, hollow note like a wood block's, for a turtle drawing into its shell. */
export function knock() {
	try {
		const output = audio();
		const start = output.currentTime;
		for (const [frequency, gain, decay] of [
			[420, 0.28, 0.12],
			[1180, 0.1, 0.05]
		]) {
			const oscillator = output.createOscillator();
			oscillator.frequency.setValueAtTime(frequency * 1.15, start);
			oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.03);
			const volume = output.createGain();
			volume.gain.setValueAtTime(gain, start);
			volume.gain.exponentialRampToValueAtTime(0.0001, start + decay);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(start);
			oscillator.stop(start + decay + 0.02);
		}
	} catch {
		// Silence is fine.
	}
}

/**
 * A mosquito's buzz: a thin, wavering hum that rises and falls with its two loops, `length` seconds long, and
 * then a kiss, a quick little smack.
 */
export function buzz(length = 1.8) {
	try {
		const output = audio();
		const start = output.currentTime;
		const oscillator = output.createOscillator();
		oscillator.type = 'sawtooth';
		oscillator.frequency.setValueAtTime(430, start);
		for (const [at, frequency] of [
			[0.25, 620],
			[0.5, 440],
			[0.75, 640],
			[1, 450]
		])
			oscillator.frequency.linearRampToValueAtTime(frequency, start + at * length);
		const wobble = output.createOscillator();
		wobble.frequency.value = 11;
		const depth = output.createGain();
		depth.gain.value = 18;
		wobble.connect(depth).connect(oscillator.frequency);
		const filter = output.createBiquadFilter();
		filter.type = 'bandpass';
		filter.frequency.value = 1300;
		filter.Q.value = 1.4;
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		volume.gain.exponentialRampToValueAtTime(0.09, start + 0.08);
		volume.gain.setValueAtTime(0.09, start + length - 0.15);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
		oscillator.connect(filter).connect(volume).connect(speaker(output));
		for (const source of [oscillator, wobble]) {
			source.start(start);
			source.stop(start + length + 0.05);
		}
		const kiss = output.createOscillator();
		const smack = output.createGain();
		const at = start + length + 0.08;
		kiss.frequency.setValueAtTime(700, at);
		kiss.frequency.exponentialRampToValueAtTime(1800, at + 0.05);
		smack.gain.setValueAtTime(0.0001, start);
		smack.gain.setValueAtTime(0.22, at);
		smack.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
		kiss.connect(smack).connect(speaker(output));
		kiss.start(at);
		kiss.stop(at + 0.08);
	} catch {
		// Silence is fine.
	}
}

/** Noise, looping, for as long as it's needed: the stuff of rumbles, whooshes, snorts and swishes. */
export function noiseFrom(output: AudioContext) {
	const length = output.sampleRate;
	const buffer = output.createBuffer(1, length, output.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
	const source = output.createBufferSource();
	source.buffer = buffer;
	source.loop = true;
	return source;
}

/** A burst of filtered noise from `start` for `length` seconds, its filter's frequency moving `from` `to`. */
export function whoosh(
	output: AudioContext,
	start: number,
	length: number,
	{
		type = 'bandpass',
		from,
		to,
		q = 1,
		gain
	}: { type?: BiquadFilterType; from: number; to: number; q?: number; gain: number }
) {
	const source = noiseFrom(output);
	const filter = output.createBiquadFilter();
	filter.type = type;
	filter.Q.value = q;
	filter.frequency.setValueAtTime(from, start);
	filter.frequency.exponentialRampToValueAtTime(to, start + length);
	const volume = output.createGain();
	volume.gain.setValueAtTime(0.0001, start);
	volume.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.08, length / 3));
	volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
	source.connect(filter).connect(volume).connect(speaker(output));
	source.start(start);
	source.stop(start + length + 0.02);
}

/** A low thump, as of a foot or a landing: a sine that falls, `when` seconds from now. */
export function thump(
	output: AudioContext,
	when: number,
	{ frequency = 90, gain = 0.3, length = 0.14 } = {}
) {
	const start = output.currentTime + when;
	const oscillator = output.createOscillator();
	oscillator.frequency.setValueAtTime(frequency, start);
	oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.5, start + length);
	const volume = output.createGain();
	volume.gain.setValueAtTime(gain, start);
	volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
	oscillator.connect(volume).connect(speaker(output));
	oscillator.start(start);
	oscillator.stop(start + length + 0.02);
}

/**
 * A rocket's lift-off, as long as its launch: the engine's rumble growing, then the roar of the flight, rising
 * and falling as it loops, and a rising whistle as it goes.
 */
export function liftOff() {
	try {
		const output = audio();
		const start = output.currentTime;
		whoosh(output, start, 0.75, { type: 'lowpass', from: 160, to: 700, gain: 0.3 });
		whoosh(output, start + 0.55, 2.1, { from: 500, to: 2600, q: 0.8, gain: 0.22 });
		const oscillator = output.createOscillator();
		oscillator.type = 'triangle';
		oscillator.frequency.setValueAtTime(180, start + 0.55);
		oscillator.frequency.exponentialRampToValueAtTime(1100, start + 1.3);
		oscillator.frequency.exponentialRampToValueAtTime(420, start + 2.5);
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start + 0.55);
		volume.gain.exponentialRampToValueAtTime(0.08, start + 0.7);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 2.6);
		oscillator.connect(volume).connect(speaker(output));
		oscillator.start(start + 0.55);
		oscillator.stop(start + 2.65);
	} catch {
		// Silence is fine.
	}
}

/** A belly slide's whee: a slide whistle that goes up as it tips over and slowly down as it slides, and a swish. */
export function whee() {
	try {
		const output = audio();
		const start = output.currentTime;
		const oscillator = output.createOscillator();
		oscillator.frequency.setValueAtTime(480, start);
		oscillator.frequency.exponentialRampToValueAtTime(1150, start + 0.35);
		oscillator.frequency.exponentialRampToValueAtTime(430, start + 1.9);
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		volume.gain.exponentialRampToValueAtTime(0.13, start + 0.06);
		volume.gain.setValueAtTime(0.13, start + 1.5);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 1.95);
		oscillator.connect(volume).connect(speaker(output));
		oscillator.start(start);
		oscillator.stop(start + 2);
		whoosh(output, start + 0.35, 1.6, { type: 'highpass', from: 4000, to: 1800, gain: 0.05 });
	} catch {
		// Silence is fine.
	}
}

/** A fox's pounce: a spring as it leaps, a soft thump as it lands nose first, and a pop as it comes out. */
export function pounce() {
	try {
		const output = audio();
		const start = output.currentTime;
		const spring = output.createOscillator();
		spring.type = 'triangle';
		spring.frequency.setValueAtTime(260, start + 0.55);
		spring.frequency.exponentialRampToValueAtTime(900, start + 0.85);
		spring.frequency.exponentialRampToValueAtTime(300, start + 1.15);
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start + 0.55);
		volume.gain.exponentialRampToValueAtTime(0.14, start + 0.6);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);
		spring.connect(volume).connect(speaker(output));
		spring.start(start + 0.55);
		spring.stop(start + 1.2);
		thump(output, 1.15, { frequency: 140, gain: 0.32, length: 0.18 });
		whoosh(output, start + 1.15, 0.25, { type: 'lowpass', from: 900, to: 200, gain: 0.18 });
		const out = output.createOscillator();
		const popped = output.createGain();
		out.frequency.setValueAtTime(500, start + 1.95);
		out.frequency.exponentialRampToValueAtTime(1400, start + 2.01);
		popped.gain.setValueAtTime(0.0001, start);
		popped.gain.setValueAtTime(0.22, start + 1.95);
		popped.gain.exponentialRampToValueAtTime(0.0001, start + 2.04);
		out.connect(popped).connect(speaker(output));
		out.start(start + 1.95);
		out.stop(start + 2.06);
	} catch {
		// Silence is fine.
	}
}

/** A charge: two snorts, a gallop of heavy feet, and a skid. */
export function stampede() {
	try {
		const output = audio();
		const start = output.currentTime;
		for (const at of [0, 0.38])
			whoosh(output, start + at, 0.22, { from: 900, to: 400, q: 1.2, gain: 0.3 });
		for (let at = 0.8; at < 2.2; at += 0.17) thump(output, at, { frequency: 75, gain: 0.32 });
		whoosh(output, start + 2.2, 0.45, { from: 2600, to: 700, q: 0.9, gain: 0.14 });
	} catch {
		// Silence is fine.
	}
}

/** Bell notes of the pentatonic scale, from `from` up or down `count` steps, `every` seconds apart from `when`. */
function run(
	when: number,
	from: number,
	count: number,
	every: number,
	{ down = false, gain = 0.1 } = {}
) {
	const now = audio().currentTime;
	for (let i = 0; i < count; i++)
		tone(pentatonic(from + (down ? -i : i)), {
			instrument: 'bell',
			when: now + when + i * every,
			gain
		});
}

/** A soar's magic: bell notes running up the scale as it takes off, and down again as it lands. */
export function magic() {
	try {
		run(0.3, 5, 8, 0.06);
		whoosh(audio(), audio().currentTime + 0.35, 2.3, { from: 400, to: 1400, q: 0.7, gain: 0.05 });
		run(2.5, 12, 6, 0.05, { down: true, gain: 0.08 });
	} catch {
		// Silence is fine.
	}
}

/** A loop's swoop: a whoosh that rises and falls with the loop, and a twinkle at the end. */
export function swoop() {
	try {
		const output = audio();
		whoosh(output, output.currentTime, 1.9, { from: 500, to: 2200, q: 1, gain: 0.12 });
		run(1.9, 10, 4, 0.07, { gain: 0.08 });
	} catch {
		// Silence is fine.
	}
}

/** Boings, one for each of `hops` hops `every` seconds, each higher than the last, and a thump to land. */
export function boings(hops = 4, every = 0.6) {
	try {
		const output = audio();
		for (let i = 0; i < hops; i++) {
			const start = output.currentTime + i * every;
			const oscillator = output.createOscillator();
			oscillator.type = 'triangle';
			oscillator.frequency.setValueAtTime(200 * 1.26 ** i, start);
			oscillator.frequency.exponentialRampToValueAtTime(620 * 1.26 ** i, start + 0.18);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.17, start);
			volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(start);
			oscillator.stop(start + 0.3);
		}
		thump(output, hops * every, { frequency: 110, gain: 0.25 });
	} catch {
		// Silence is fine.
	}
}

/** A twirl's whirl: a note that winds up, faster and higher, then wobbles dizzily down. */
export function whirl() {
	try {
		const output = audio();
		const start = output.currentTime;
		const oscillator = output.createOscillator();
		oscillator.type = 'triangle';
		oscillator.frequency.setValueAtTime(220, start);
		oscillator.frequency.exponentialRampToValueAtTime(1300, start + 2.0);
		oscillator.frequency.exponentialRampToValueAtTime(330, start + 2.7);
		const wobble = output.createOscillator();
		wobble.frequency.setValueAtTime(5, start);
		wobble.frequency.linearRampToValueAtTime(28, start + 2.0);
		wobble.frequency.linearRampToValueAtTime(4, start + 2.7);
		const depth = output.createGain();
		depth.gain.value = 40;
		wobble.connect(depth).connect(oscillator.frequency);
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, start);
		volume.gain.exponentialRampToValueAtTime(0.1, start + 0.15);
		volume.gain.setValueAtTime(0.1, start + 2.3);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 2.75);
		oscillator.connect(volume).connect(speaker(output));
		for (const source of [oscillator, wobble]) {
			source.start(start);
			source.stop(start + 2.8);
		}
	} catch {
		// Silence is fine.
	}
}

/** A little tune to dance to, on the xylophone: a note on every half beat, and a bell to end. */
export function jig(beat = 0.4) {
	try {
		const now = audio().currentTime;
		const tune = [5, 7, 9, 7, 5, 7, 9, 10, 9, 7, 5, 4, 5, 7, 9, 10];
		tune.forEach((step, i) =>
			tone(pentatonic(step), { instrument: 'xylophone', when: now + (i * beat) / 2, gain: 0.1 })
		);
		tone(pentatonic(10), { instrument: 'bell', when: now + tune.length * (beat / 2), gain: 0.1 });
	} catch {
		// Silence is fine.
	}
}

/** A T-rex's quake: a boom for each of its `stomps`, felt as much as heard, and its roar `roar` seconds on. */
export function quake(stomps = [0.35, 1.0, 1.65], roar = 2.2) {
	try {
		const output = audio();
		for (const at of stomps) {
			thump(output, at, { frequency: 58, gain: 0.5, length: 0.4 });
			whoosh(output, output.currentTime + at, 0.4, {
				type: 'lowpass',
				from: 500,
				to: 120,
				gain: 0.25
			});
		}
		growl(roar);
	} catch {
		// Silence is fine.
	}
}

/** A shine's twinkle: high bell notes in a sparkling run, twice. */
export function twinkle() {
	try {
		run(0.2, 10, 6, 0.05, { gain: 0.08 });
		run(1.25, 12, 6, 0.05, { gain: 0.08 });
	} catch {
		// Silence is fine.
	}
}

// The sounds of what happens now and then in a world (src/lib/land/happenings.ts, src/lib/sea/happenings.ts):
// quiet while far off, louder when a child touches it.

/** Filtered noise that swells in over `rise` seconds, holds, and fades over `fall`: wind, rain, a burner. */
export function swell(
	output: AudioContext,
	start: number,
	length: number,
	{
		type = 'bandpass',
		from,
		to,
		q = 0.8,
		gain,
		rise = length / 3,
		fall = length / 3
	}: {
		type?: BiquadFilterType;
		from: number;
		to: number;
		q?: number;
		gain: number;
		rise?: number;
		fall?: number;
	}
) {
	const source = noiseFrom(output);
	const filter = output.createBiquadFilter();
	filter.type = type;
	filter.Q.value = q;
	filter.frequency.setValueAtTime(from, start);
	filter.frequency.exponentialRampToValueAtTime(to, start + length);
	const volume = output.createGain();
	volume.gain.setValueAtTime(0.0001, start);
	volume.gain.exponentialRampToValueAtTime(gain, start + rise);
	volume.gain.setValueAtTime(gain, start + length - fall);
	volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
	source.connect(filter).connect(volume).connect(speaker(output));
	source.start(start);
	source.stop(start + length + 0.02);
}

/** A tiny bell, as on a sleigh's harness: a high note and two of its overtones, quickly gone. */
export function tinkle(
	output: AudioContext,
	to: AudioNode,
	when: number,
	frequency: number,
	gain: number
) {
	for (const [ratio, part] of [
		[1, 1],
		[2.32, 0.4],
		[4.1, 0.15]
	]) {
		const oscillator = output.createOscillator();
		oscillator.frequency.value = frequency * ratio;
		const volume = output.createGain();
		volume.gain.setValueAtTime(0.0001, when);
		volume.gain.exponentialRampToValueAtTime(gain * part, when + 0.004);
		volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.22 / ratio);
		oscillator.connect(volume).connect(to);
		oscillator.start(when);
		oscillator.stop(when + 0.25);
	}
}

/** Sleigh bells, shaken with every stride for `length` seconds, coming closer and going away again. */
export function jingle(length = 6, gain = 0.05) {
	try {
		const output = audio();
		const start = output.currentTime;
		const bus = output.createGain();
		bus.gain.setValueAtTime(0.0001, start);
		bus.gain.exponentialRampToValueAtTime(1, start + Math.min(1.5, length / 3));
		bus.gain.setValueAtTime(1, start + length * 0.65);
		bus.gain.exponentialRampToValueAtTime(0.0001, start + length);
		bus.connect(speaker(output));
		for (let at = 0; at < length; at += 0.27)
			for (let k = 0; k < 2; k++)
				tinkle(
					output,
					bus,
					start + at + k * 0.045 + Math.random() * 0.02,
					2300 + Math.random() * 1300,
					gain
				);
	} catch {
		// Silence is fine.
	}
}

/** A whale's song: two long, low calls that slide up and down, as if from far away. */
export function whaleSong(gain = 0.08) {
	try {
		const output = audio();
		const start = output.currentTime;
		const filter = output.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = 1100;
		filter.connect(speaker(output));
		const calls: [number, number, [number, number][]][] = [
			[
				0,
				2.8,
				[
					[0, 150],
					[0.9, 290],
					[2.2, 190],
					[2.8, 120]
				]
			],
			[
				3.4,
				2.2,
				[
					[0, 240],
					[1.2, 170],
					[2.2, 260]
				]
			]
		];
		for (const [at, length, glide] of calls) {
			const when = start + at;
			const oscillator = output.createOscillator();
			oscillator.type = 'triangle';
			oscillator.frequency.setValueAtTime(glide[0][1], when);
			for (const [t, frequency] of glide.slice(1))
				oscillator.frequency.exponentialRampToValueAtTime(frequency, when + t);
			const wobble = output.createOscillator();
			wobble.frequency.value = 4.5;
			const depth = output.createGain();
			depth.gain.value = 5;
			wobble.connect(depth).connect(oscillator.frequency);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, when);
			volume.gain.exponentialRampToValueAtTime(gain, when + 0.6);
			volume.gain.setValueAtTime(gain, when + length - 0.7);
			volume.gain.exponentialRampToValueAtTime(0.0001, when + length);
			oscillator.connect(volume).connect(filter);
			for (const source of [oscillator, wobble]) {
				source.start(when);
				source.stop(when + length + 0.05);
			}
		}
	} catch {
		// Silence is fine.
	}
}

/** A volcano erupting: a deep rumble that grows, three booms, and the crackle of flying lava. */
export function rumble(gain = 0.3) {
	try {
		const output = audio();
		const start = output.currentTime;
		swell(output, start, 4.5, {
			type: 'lowpass',
			from: 180,
			to: 90,
			q: 0.7,
			gain,
			rise: 0.8,
			fall: 2.5
		});
		for (const at of [0.7, 1.2, 2.0])
			thump(output, at, { frequency: 52, gain: gain * 1.5, length: 0.7 });
		swell(output, start + 0.8, 2.6, {
			from: 2400,
			to: 1200,
			q: 1.5,
			gain: gain * 0.12,
			rise: 0.2,
			fall: 1.4
		});
	} catch {
		// Silence is fine.
	}
}

/** A fish jumping out of the water, `out`, or falling back in: a little rising plip, or a plop and a splash. */
export function splash(out: boolean, gain = 0.1) {
	try {
		const output = audio();
		const start = output.currentTime;
		const oscillator = output.createOscillator();
		oscillator.frequency.setValueAtTime(out ? 500 : 1000, start);
		oscillator.frequency.exponentialRampToValueAtTime(out ? 1300 : 260, start + 0.07);
		const volume = output.createGain();
		volume.gain.setValueAtTime(gain, start);
		volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
		oscillator.connect(volume).connect(speaker(output));
		oscillator.start(start);
		oscillator.stop(start + 0.12);
		if (!out)
			whoosh(output, start + 0.02, 0.3, {
				type: 'highpass',
				from: 3000,
				to: 1500,
				gain: gain * 0.5
			});
	} catch {
		// Silence is fine.
	}
}

/** A stork's greeting: it clatters its beak, quick wooden knocks, `times` times over. */
export function clatter(times = 2, gain = 0.12) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (let round = 0; round < times; round++)
			for (let i = 0; i < 12; i++) {
				const when = start + round * 0.6 + i * 0.042;
				const oscillator = output.createOscillator();
				oscillator.frequency.setValueAtTime(900 + (i % 2) * 140, when);
				const volume = output.createGain();
				volume.gain.setValueAtTime(gain * (1 - i / 16), when);
				volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.025);
				oscillator.connect(volume).connect(speaker(output));
				oscillator.start(when);
				oscillator.stop(when + 0.03);
			}
	} catch {
		// Silence is fine.
	}
}

/** Wild geese calling: a few honks, nasal and friendly, one after another. */
export function honk(times = 3, gain = 0.07) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (let i = 0; i < times; i++) {
			const when = start + i * 0.32 + Math.random() * 0.08;
			const pitch = 330 + Math.random() * 90;
			const oscillator = output.createOscillator();
			oscillator.type = 'sawtooth';
			oscillator.frequency.setValueAtTime(pitch, when);
			oscillator.frequency.linearRampToValueAtTime(pitch * 1.12, when + 0.06);
			oscillator.frequency.linearRampToValueAtTime(pitch * 0.92, when + 0.2);
			const filter = output.createBiquadFilter();
			filter.type = 'bandpass';
			filter.frequency.value = 1100;
			filter.Q.value = 2.2;
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, when);
			volume.gain.exponentialRampToValueAtTime(gain, when + 0.02);
			volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
			oscillator.connect(filter).connect(volume).connect(speaker(output));
			oscillator.start(when);
			oscillator.stop(when + 0.24);
		}
	} catch {
		// Silence is fine.
	}
}

/** Pterosaurs calling: high, gliding cries, a little wild but not scary. */
export function screech(times = 2, gain = 0.06) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (let i = 0; i < times; i++) {
			const when = start + i * 0.45;
			const oscillator = output.createOscillator();
			oscillator.type = 'triangle';
			oscillator.frequency.setValueAtTime(1500, when);
			oscillator.frequency.exponentialRampToValueAtTime(2100, when + 0.08);
			oscillator.frequency.exponentialRampToValueAtTime(900, when + 0.38);
			const volume = output.createGain();
			volume.gain.setValueAtTime(0.0001, when);
			volume.gain.exponentialRampToValueAtTime(gain, when + 0.03);
			volume.gain.exponentialRampToValueAtTime(0.0001, when + 0.4);
			oscillator.connect(volume).connect(speaker(output));
			oscillator.start(when);
			oscillator.stop(when + 0.42);
		}
	} catch {
		// Silence is fine.
	}
}

/** A gust of wind, rising and falling for `length` seconds. */
export function gust(length = 4, gain = 0.05) {
	try {
		const output = audio();
		swell(output, output.currentTime, length, { from: 350, to: 900, q: 0.7, gain });
	} catch {
		// Silence is fine.
	}
}

/** Rain on the leaves and the water, soft, for `length` seconds. */
export function rain(length = 10, gain = 0.035) {
	try {
		const output = audio();
		swell(output, output.currentTime, length, {
			type: 'highpass',
			from: 2500,
			to: 2200,
			q: 0.5,
			gain,
			rise: 2,
			fall: 3
		});
	} catch {
		// Silence is fine.
	}
}

/** A hot air balloon's burner: a roaring whoosh of flame. */
export function burner(length = 1.2, gain = 0.12) {
	try {
		const output = audio();
		swell(output, output.currentTime, length, {
			from: 500,
			to: 700,
			q: 0.6,
			gain,
			rise: 0.08,
			fall: length / 2
		});
	} catch {
		// Silence is fine.
	}
}

/** A big gentle creature's call, from far away, and a little one's answer, higher. */
export function call(gain = 0.12) {
	try {
		const output = audio();
		const start = output.currentTime;
		for (const [at, low, high, length, volume] of [
			[0, 85, 140, 1.4, gain],
			[1.5, 220, 330, 0.7, gain * 0.7]
		]) {
			const when = start + at;
			const oscillator = output.createOscillator();
			oscillator.type = 'triangle';
			oscillator.frequency.setValueAtTime(low, when);
			oscillator.frequency.exponentialRampToValueAtTime(high, when + length * 0.4);
			oscillator.frequency.exponentialRampToValueAtTime(low * 0.9, when + length);
			const filter = output.createBiquadFilter();
			filter.type = 'lowpass';
			filter.frequency.value = 900;
			const envelope = output.createGain();
			envelope.gain.setValueAtTime(0.0001, when);
			envelope.gain.exponentialRampToValueAtTime(volume, when + 0.15);
			envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
			oscillator.connect(filter).connect(envelope).connect(speaker(output));
			oscillator.start(when);
			oscillator.stop(when + length + 0.05);
		}
	} catch {
		// Silence is fine.
	}
}

/** Distant footsteps of something very big: soft, deep thuds, `count` of them `every` seconds apart. */
export function footsteps(count = 4, every = 0.9, gain = 0.12) {
	try {
		const output = audio();
		for (let i = 0; i < count; i++) thump(output, i * every, { frequency: 48, gain, length: 0.35 });
	} catch {
		// Silence is fine.
	}
}

/** A rainbow touched: its seven colours as seven bell notes, up the scale. */
export function rainbowNotes() {
	try {
		run(0, 5, 7, 0.11, { gain: 0.1 });
	} catch {
		// Silence is fine.
	}
}

/** A present opening: a pop and three bells, up. */
export function present() {
	try {
		pop();
		run(0.08, 7, 3, 0.09, { gain: 0.12 });
	} catch {
		// Silence is fine.
	}
}
