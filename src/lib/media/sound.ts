// The worlds' sounds, made with Web Audio from tones and noise, so there are no sound files to load: the
// camera's click, a bubble's pop where a finger touches, a xylophone note when food is eaten, bells when a new
// creature arrives, each creature's plays, and what happens now and then: sleigh bells, a whale's song, a
// volcano's rumble. Notes are from the pentatonic scale, so any of them together sound right. A sound's `when` is
// always in seconds from now. A world plays them through its `hear`, which keeps them quiet when a grown-up turned
// the sounds off. Browser-only.

/** Safari's audio session, which other browsers don't have. 'playback' plays even with an iPad's ringer off. */
type AudioSession = { type: string };

let context: AudioContext | undefined;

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
export function speaker(): AudioNode {
	const output = audio();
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

/** Plays a sound; one that fails is silence. */
export function play(sound: () => void) {
	try {
		sound();
	} catch {
		// Silence is fine.
	}
}

/** Wakes the sound during a touch, so it can play later without one. */
export function wake() {
	play(audio);
}

// What the sounds are made of.

/** Where a pitch or a loudness goes: its first value, then point after point, `[seconds from the start, value]`. */
export type Path = readonly [first: number, ...points: (readonly [at: number, value: number])[]];

/** A loudness no one hears, which sounds rise from and fade to: a glide can't start or end at nothing. */
export const SILENT = 0.0001;

/**
 * Takes a pitch or a loudness along its path from `start` on the audio context's clock, and says when it ends. It
 * glides from point to point evenly to the ear, or, when `straight`, by the same amount every second, and holds
 * still between two that are the same.
 */
export function follow(
	param: AudioParam,
	start: number,
	[first, ...points]: Path,
	straight = false
) {
	// Now too: a pitch set only as its voice starts would leave the voice's first moment at its default pitch.
	param.value = first;
	param.setValueAtTime(first, start);
	let end = start;
	let last = first;
	for (const [at, value] of points) {
		end = start + at;
		if (value === last) param.setValueAtTime(value, end);
		else if (straight) param.linearRampToValueAtTime(value, end);
		else param.exponentialRampToValueAtTime(value, end);
		last = value;
	}
	return end;
}

type Sound = {
	/** Its pitch, in hertz: a voice's tone, or the filter's that noise goes through. */
	pitch: Path;
	/** Its pitch goes `straight` from point to point (`follow`). */
	straight?: boolean;
	/** Its pitch swings up and down by `depth` hertz, as many times a second as `rate` says. */
	wobble?: { rate: Path; depth: number };
	/** The sound ends when its loudness does. */
	loudness: Path;
};

/**
 * Gives what's heard through `last`, and tuned by `tuning`, its shape, `when` seconds from now. Says when it starts
 * and ends.
 */
function shape(
	when: number,
	last: AudioNode,
	tuning: AudioParam,
	{ pitch, straight, wobble, loudness }: Sound,
	to: AudioNode
) {
	const output = audio();
	const start = output.currentTime + when;
	const volume = output.createGain();
	last.connect(volume).connect(to);
	const end = follow(volume.gain, start, loudness) + 0.02;
	follow(tuning, start, pitch, straight);
	if (wobble) {
		const swing = output.createOscillator();
		const depth = output.createGain();
		swing.connect(depth).connect(tuning);
		follow(swing.frequency, start, wobble.rate, true);
		depth.gain.value = wobble.depth;
		swing.start(start);
		swing.stop(end);
	}
	return { start, end };
}

type Filter = { type: BiquadFilterType; frequency: number; q?: number };

export function filterOf({ type, frequency, q = 1 }: Filter) {
	const filter = audio().createBiquadFilter();
	filter.type = type;
	filter.frequency.value = frequency;
	filter.Q.value = q;
	return filter;
}

/** A tone of its `type`, softened by a `filter` if it has one, playing into `to`, or the speakers. */
export function voice(
	when: number,
	{
		type = 'sine',
		filter,
		to = speaker(),
		...sound
	}: Sound & { type?: OscillatorType; filter?: Filter; to?: AudioNode }
) {
	const oscillator = audio().createOscillator();
	oscillator.type = type;
	const last = filter ? oscillator.connect(filterOf(filter)) : oscillator;
	const { start, end } = shape(when, last, oscillator.frequency, sound, to);
	oscillator.start(start);
	oscillator.stop(end);
}

let noise: AudioBuffer | undefined;

/**
 * A second of noise, looping for as long as it's needed: the stuff of rumbles, whooshes, snorts and swishes. Start it
 * anywhere in its second, so no two sound the same.
 */
export function noiseSource() {
	const output = audio();
	if (!noise) {
		noise = output.createBuffer(1, output.sampleRate, output.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	}
	const source = output.createBufferSource();
	source.buffer = noise;
	source.loop = true;
	return source;
}

/** Noise through a filter of its `type`, as sharp as its `q`, whose frequency is the pitch. */
export function hiss(
	when: number,
	{ type = 'bandpass', q, ...sound }: Sound & { type?: BiquadFilterType; q?: number }
) {
	const source = noiseSource();
	const filter = filterOf({ type, frequency: sound.pitch[0], q });
	const { start, end } = shape(when, source.connect(filter), filter.frequency, sound, speaker());
	source.start(start, Math.random());
	source.stop(end);
}

/** How noise is filtered, its pitch moving `from` `to`. */
type Noise = { type?: BiquadFilterType; from: number; to: number; q?: number; gain: number };

/** A burst of noise `length` seconds long, loud at once and then fading. */
export function whoosh(when: number, length: number, { from, to, gain, ...filter }: Noise) {
	hiss(when, {
		...filter,
		pitch: [from, [length, to]],
		loudness: [SILENT, [Math.min(0.08, length / 3), gain], [length, SILENT]]
	});
}

/** Noise that swells in over `rise` seconds, holds, and fades over `fall`: wind, rain, a burner. */
export function swell(
	when: number,
	length: number,
	{
		from,
		to,
		q = 0.8,
		gain,
		rise = length / 3,
		fall = length / 3,
		type
	}: Noise & { rise?: number; fall?: number }
) {
	hiss(when, {
		type,
		q,
		pitch: [from, [length, to]],
		loudness: [SILENT, [rise, gain], [length - fall, gain], [length, SILENT]]
	});
}

/** A low thump, as of a foot or a landing: a tone that falls. */
export function thump(
	when: number,
	{ frequency, gain, length = 0.14 }: { frequency: number; gain: number; length?: number }
) {
	voice(when, {
		pitch: [frequency, [length, frequency * 0.5]],
		loudness: [gain, [length, SILENT]]
	});
}

/**
 * The pitch of a step of the pentatonic scale, C D E G A: step 0 is middle C, and each step up is the next note, an
 * octave every five steps, like an Orff xylophone with its F and B bars taken out.
 */
export function pentatonic(step: number) {
	const semitones = [0, 2, 4, 7, 9];
	const octave = Math.floor(step / 5);
	const index = ((step % 5) + 5) % 5;
	return 261.63 * 2 ** (octave + semitones[index] / 12);
}

const instruments = {
	bell: { attack: 0.002, decay: 1.4, partial: 2.76 },
	xylophone: { attack: 0.002, decay: 0.35, partial: 3.98 }
};

type Played = { instrument?: keyof typeof instruments; when?: number; gain: number };

/** A step of the pentatonic scale: a sine and one overtone, which is what makes it a bell or a xylophone. */
export function note(step: number, { instrument = 'bell', when = 0, gain }: Played) {
	const frequency = pentatonic(step);
	const { attack, decay, partial } = instruments[instrument];
	for (const [ratio, part] of [
		[1, 1],
		[partial, 0.18]
	])
		voice(when, {
			pitch: [frequency * ratio],
			loudness: [SILENT * part, [attack, gain * part], [attack + decay, SILENT * part]]
		});
}

/** Steps of the scale one after another, a note `every` so many seconds. */
export function notes(steps: number[], every: number, { when = 0, ...played }: Played) {
	steps.forEach((step, i) => note(step, { ...played, when: when + i * every }));
}

// What a child hears: the camera, touches, and creatures coming, eating and going.

/** The camera's click: a short burst of high noise. */
export function click() {
	hiss(0, { type: 'highpass', pitch: [7000], loudness: [0.3, [0.06, SILENT]] });
}

/** A bubble's pop: a quick rising whistle. */
export function pop(when = 0, gain = 0.25) {
	voice(when, { pitch: [500, [0.06, 1400]], loudness: [gain, [0.09, SILENT]] });
}

/** A child's drawing arriving in the world: four bells, up. */
export function arrival() {
	notes([5, 7, 9, 12], 0.11, { gain: 0.12 });
}

/** A creature eating: one note of the xylophone, a different one each time. */
export function munch() {
	note(8 + Math.floor(Math.random() * 5), { instrument: 'xylophone', gain: 0.08 });
}

/** A child's creature going home: two falling notes, once it has set off. */
export function goodbye() {
	notes([9, 7], 0.18, { instrument: 'xylophone', when: 0.9, gain: 0.08 });
}

// The creatures' plays. The moments that belong to a play come from it.

/** A big creature's roar: a low, rough note that rises and falls, for the dinosaurs. */
export function growl(when = 0) {
	voice(when, {
		type: 'sawtooth',
		pitch: [70, [0.25, 120], [0.9, 55]],
		straight: true,
		wobble: { rate: [28], depth: 14 },
		filter: { type: 'lowpass', frequency: 700 },
		loudness: [SILENT, [0.08, 0.3], [1, SILENT]]
	});
}

/** A hop's boing: a quick note that bends up. */
export function boing() {
	voice(0, { type: 'triangle', pitch: [220, [0.18, 660]], loudness: [0.2, [0.25, SILENT]] });
}

/** A shell's knock: a short, hollow note like a wood block's, for a turtle drawing into its shell. */
export function knock() {
	voice(0, { pitch: [420 * 1.15, [0.03, 420]], loudness: [0.28, [0.12, SILENT]] });
	voice(0, { pitch: [1180 * 1.15, [0.03, 1180]], loudness: [0.1, [0.05, SILENT]] });
}

/**
 * A mosquito's buzz: a thin, wavering hum that rises and falls with its two loops, `length` seconds long, and
 * then a kiss, a quick little smack.
 */
export function buzz(length: number) {
	voice(0, {
		type: 'sawtooth',
		pitch: [430, [0.25 * length, 620], [0.5 * length, 440], [0.75 * length, 640], [length, 450]],
		straight: true,
		wobble: { rate: [11], depth: 18 },
		filter: { type: 'bandpass', frequency: 1300, q: 1.4 },
		loudness: [SILENT, [0.08, 0.09], [length - 0.15, 0.09], [length, SILENT]]
	});
	voice(length + 0.08, { pitch: [700, [0.05, 1800]], loudness: [0.22, [0.07, SILENT]] });
}

/**
 * A rocket's lift-off, as long as its launch: the engine's rumble growing, then the roar of the flight, rising
 * and falling as it loops, and a rising whistle as it goes.
 */
export function liftOff() {
	whoosh(0, 0.75, { type: 'lowpass', from: 160, to: 700, gain: 0.3 });
	whoosh(0.55, 2.1, { from: 500, to: 2600, q: 0.8, gain: 0.22 });
	voice(0.55, {
		type: 'triangle',
		pitch: [180, [0.75, 1100], [1.95, 420]],
		loudness: [SILENT, [0.15, 0.08], [2.05, SILENT]]
	});
}

/** A belly slide's whee: a slide whistle that goes up as it tips over and slowly down as it slides, and a swish. */
export function whee() {
	voice(0, {
		pitch: [480, [0.35, 1150], [1.9, 430]],
		loudness: [SILENT, [0.06, 0.13], [1.5, 0.13], [1.95, SILENT]]
	});
	whoosh(0.35, 1.6, { type: 'highpass', from: 4000, to: 1800, gain: 0.05 });
}

/** A fox's pounce: a spring at its `leap`, a soft thump as it `dives` nose first, and a pop as it comes `out`. */
export function pounce(leap: number, dives: number, out: number) {
	const air = dives - leap;
	voice(leap, {
		type: 'triangle',
		pitch: [260, [air / 2, 900], [air, 300]],
		loudness: [SILENT, [0.05, 0.14], [air, SILENT]]
	});
	thump(dives, { frequency: 140, gain: 0.32, length: 0.18 });
	whoosh(dives, 0.25, { type: 'lowpass', from: 900, to: 200, gain: 0.18 });
	pop(out, 0.22);
}

/** A charge: two snorts, a gallop of heavy feet from its `start`, and a `skid`. */
export function stampede(start: number, skid: number) {
	for (const at of [0, 0.38]) whoosh(at, 0.22, { from: 900, to: 400, q: 1.2, gain: 0.3 });
	for (let at = start; at < skid; at += 0.17) thump(at, { frequency: 75, gain: 0.32 });
	whoosh(skid, 0.45, { from: 2600, to: 700, q: 0.9, gain: 0.14 });
}

/** A soar's magic: bell notes running up the scale as it takes off, and down again as it lands. */
export function magic() {
	notes([5, 6, 7, 8, 9, 10, 11, 12], 0.06, { when: 0.3, gain: 0.1 });
	whoosh(0.35, 2.3, { from: 400, to: 1400, q: 0.7, gain: 0.05 });
	notes([12, 11, 10, 9, 8, 7], 0.05, { when: 2.5, gain: 0.08 });
}

/** A loop's swoop: a whoosh that rises and falls with the loop, and a twinkle at the end. */
export function swoop() {
	whoosh(0, 1.9, { from: 500, to: 2200, gain: 0.12 });
	notes([10, 11, 12, 13], 0.07, { when: 1.9, gain: 0.08 });
}

/** Boings, one for each of `hops` hops `every` so many seconds, each higher than the last, and a thump to land. */
export function boings(hops: number, every: number) {
	for (let i = 0; i < hops; i++) {
		const higher = 1.26 ** i;
		voice(i * every, {
			type: 'triangle',
			pitch: [200 * higher, [0.18, 620 * higher]],
			loudness: [0.17, [0.28, SILENT]]
		});
	}
	thump(hops * every, { frequency: 110, gain: 0.25 });
}

/** A twirl's whirl: a note that winds up, faster and higher, then wobbles dizzily down. */
export function whirl() {
	voice(0, {
		type: 'triangle',
		pitch: [220, [2, 1300], [2.7, 330]],
		wobble: { rate: [5, [2, 28], [2.7, 4]], depth: 40 },
		loudness: [SILENT, [0.15, 0.1], [2.3, 0.1], [2.75, SILENT]]
	});
}

/** A little tune to dance to, on the xylophone: a note on every half `beat`, and a bell to end. */
export function jig(beat: number) {
	const tune = [5, 7, 9, 7, 5, 7, 9, 10, 9, 7, 5, 4, 5, 7, 9, 10];
	notes(tune, beat / 2, { instrument: 'xylophone', gain: 0.1 });
	note(10, { when: tune.length * (beat / 2), gain: 0.1 });
}

/** A T-rex's quake: a boom for each of its `stomps`, felt as much as heard, and its `roar`. */
export function quake(stomps: number[], roar: number) {
	for (const at of stomps) {
		thump(at, { frequency: 58, gain: 0.5, length: 0.4 });
		whoosh(at, 0.4, { type: 'lowpass', from: 500, to: 120, gain: 0.25 });
	}
	growl(roar);
}

/** A shine's twinkle: high bell notes in a sparkling run, twice. */
export function twinkle() {
	notes([10, 11, 12, 13, 14, 15], 0.05, { when: 0.2, gain: 0.08 });
	notes([12, 13, 14, 15, 16, 17], 0.05, { when: 1.25, gain: 0.08 });
}

// The sounds of what happens now and then in a world (src/lib/land/happenings.ts, src/lib/sea/happenings.ts):
// quiet while far off, louder when a child touches it.

/** Sleigh bells, shaken with every stride for `length` seconds, coming closer and going away again. */
export function jingle(length: number, gain: number) {
	const output = audio();
	const bus = output.createGain();
	bus.connect(speaker());
	const near = Math.min(1.5, length / 3);
	follow(bus.gain, output.currentTime, [SILENT, [near, 1], [length * 0.65, 1], [length, SILENT]]);
	for (let at = 0; at < length; at += 0.27)
		for (let k = 0; k < 2; k++) {
			const when = at + k * 0.045 + Math.random() * 0.02;
			const frequency = 2300 + Math.random() * 1300;
			// A tiny bell: a high note and two of its overtones, quickly gone.
			for (const [ratio, part] of [
				[1, 1],
				[2.32, 0.4],
				[4.1, 0.15]
			])
				voice(when, {
					pitch: [frequency * ratio],
					loudness: [SILENT, [0.004, gain * part], [0.22 / ratio, SILENT]],
					to: bus
				});
		}
}

/** A whale's song: two long, low calls that slide up and down, as if from far away. */
export function whaleSong(gain: number) {
	const call = (when: number, length: number, pitch: Path) =>
		voice(when, {
			type: 'triangle',
			pitch,
			wobble: { rate: [4.5], depth: 5 },
			filter: { type: 'lowpass', frequency: 1100 },
			loudness: [SILENT, [0.6, gain], [length - 0.7, gain], [length, SILENT]]
		});
	call(0, 2.8, [150, [0.9, 290], [2.2, 190], [2.8, 120]]);
	call(3.4, 2.2, [240, [1.2, 170], [2.2, 260]]);
}

/** A volcano erupting: a deep rumble that grows, three booms, and the crackle of flying lava. */
export function rumble(gain: number) {
	swell(0, 4.5, { type: 'lowpass', from: 180, to: 90, q: 0.7, gain, rise: 0.8, fall: 2.5 });
	for (const at of [0.7, 1.2, 2]) thump(at, { frequency: 52, gain: gain * 1.5, length: 0.7 });
	swell(0.8, 2.6, { from: 2400, to: 1200, q: 1.5, gain: gain * 0.12, rise: 0.2, fall: 1.4 });
}

/** A fish jumping out of the water, `out`, or falling back in: a little rising plip, or a plop and a splash. */
export function splash(out: boolean, gain: number) {
	voice(0, {
		pitch: out ? [500, [0.07, 1300]] : [1000, [0.07, 260]],
		loudness: [gain, [0.1, SILENT]]
	});
	if (!out) whoosh(0.02, 0.3, { type: 'highpass', from: 3000, to: 1500, gain: gain * 0.5 });
}

/** A stork's greeting: it clatters its beak, quick wooden knocks, `times` times over. */
export function clatter(times: number) {
	for (let round = 0; round < times; round++)
		for (let i = 0; i < 12; i++)
			voice(round * 0.6 + i * 0.042, {
				pitch: [900 + (i % 2) * 140],
				loudness: [0.12 * (1 - i / 16), [0.025, SILENT]]
			});
}

/** Wild geese calling: a few honks, nasal and friendly, one after another. */
export function honk(times: number, gain: number) {
	for (let i = 0; i < times; i++) {
		const when = i * 0.32 + Math.random() * 0.08;
		const pitch = 330 + Math.random() * 90;
		voice(when, {
			type: 'sawtooth',
			pitch: [pitch, [0.06, pitch * 1.12], [0.2, pitch * 0.92]],
			straight: true,
			filter: { type: 'bandpass', frequency: 1100, q: 2.2 },
			loudness: [SILENT, [0.02, gain], [0.22, SILENT]]
		});
	}
}

/** Pterosaurs calling: high, gliding cries, a little wild but not scary. */
export function screech(times: number, gain: number) {
	for (let i = 0; i < times; i++)
		voice(i * 0.45, {
			type: 'triangle',
			pitch: [1500, [0.08, 2100], [0.38, 900]],
			loudness: [SILENT, [0.03, gain], [0.4, SILENT]]
		});
}

/** A gust of wind, rising and falling for `length` seconds. */
export function gust(length: number, gain: number) {
	swell(0, length, { from: 350, to: 900, q: 0.7, gain });
}

/** Rain on the leaves and the water, soft, for `length` seconds. */
export function rain(length: number, gain: number) {
	swell(0, length, { type: 'highpass', from: 2500, to: 2200, q: 0.5, gain, rise: 2, fall: 3 });
}

/** A hot air balloon's burner: a roaring whoosh of flame. */
export function burner(length: number, gain: number) {
	swell(0, length, { from: 500, to: 700, q: 0.6, gain, rise: 0.08, fall: length / 2 });
}

/** A big gentle creature's call, from far away, and a little one's answer, higher. */
export function call(gain: number) {
	for (const [when, low, high, length, volume] of [
		[0, 85, 140, 1.4, gain],
		[1.5, 220, 330, 0.7, gain * 0.7]
	])
		voice(when, {
			type: 'triangle',
			pitch: [low, [length * 0.4, high], [length, low * 0.9]],
			filter: { type: 'lowpass', frequency: 900 },
			loudness: [SILENT, [0.15, volume], [length, SILENT]]
		});
}

/** A distant footstep of something very big: a soft, deep thud. */
export function footstep(gain: number) {
	thump(0, { frequency: 48, gain, length: 0.35 });
}

/** A rainbow touched: its seven colours as seven bell notes, up the scale. */
export function rainbowNotes() {
	notes([5, 6, 7, 8, 9, 10, 11], 0.11, { gain: 0.1 });
}

/** A present opening: a pop and three bells, up. */
export function present() {
	pop();
	notes([7, 8, 9], 0.09, { when: 0.08, gain: 0.12 });
}
