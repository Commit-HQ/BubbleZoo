// The sea's sounds, made with Web Audio from tones and noise, so there are no sound files to load: the camera's
// click, a bubble's pop where a finger touches, a xylophone note when food is eaten, and bells when a new
// creature arrives. Notes are from the pentatonic scale, so any of them together sound right. Browser-only.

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
	volume.connect(output.destination);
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
		source.connect(filter).connect(volume).connect(output.destination);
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
		oscillator.connect(volume).connect(output.destination);
		oscillator.start(start);
		oscillator.stop(start + 0.1);
	} catch {
		// Silence is fine.
	}
}

/** A big creature's roar: a low, rough note that rises and falls, for the dinosaurs. */
export function growl() {
	try {
		const output = audio();
		const start = output.currentTime;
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
		oscillator.connect(filter).connect(volume).connect(output.destination);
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
		oscillator.connect(volume).connect(output.destination);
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
			oscillator.connect(volume).connect(output.destination);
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
		oscillator.connect(filter).connect(volume).connect(output.destination);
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
		kiss.connect(smack).connect(output.destination);
		kiss.start(at);
		kiss.stop(at + 0.08);
	} catch {
		// Silence is fine.
	}
}
