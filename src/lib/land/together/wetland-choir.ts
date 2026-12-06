// Kopački rit's wonder, made by the whole group tapping (wetland.ts): a frogs' choir at dusk.
//
// Every tap that counts brings a little frog up out of the pond where the finger landed: onto the nearest lily
// pad, into the open water with its feet under, or onto the bank. It croaks its note as it lands, low at the
// left of the board and high at the right, like a xylophone laid along the pond, so the children can play a tune
// with frogs. Dusk deepens as the group keeps tapping and the sun sets, and the frogs stay while it holds; when
// the tapping stops, they hop back into the pond one by one.
//
// When the group is enough, night falls and the full moon rises and shines in the pond, more frogs come, two big
// bullfrogs among them, and the choir sings a little song together: each frog puffs out its throat on its own
// notes, so the song runs back and forth along the pond, the bullfrogs keep the beat, everyone sings the last
// chord, and coloured notes float up from the singers. A frog touched while they sing sings a solo. Then the
// frogs hop away, the moon fades, the day comes back, and the pond is as it was.

import * as THREE from 'three';
import { splash } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import { between, free, glow, near, onPlane, onScreen, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import {
	frogGeometry,
	HEIGHT,
	moonGeometry,
	MOUTH,
	noteGeometry,
	SAC,
	sacGeometry
} from './wetland-shapes.ts';
import { croak } from './wetland-sound.ts';

const random = Math.random;
const clamp = THREE.MathUtils.clamp;

/** The mood's name for the dusk and the night the choir brings. */
const MOOD = 'wetland-choir';
/** How deep the dusk gets as the group gathers, and the night the choir sings in (mood.ts: 1 is deep night). */
const DUSK = 0.6;
const NIGHT = 0.8;

/** How big a frog is, about its width in the world's units, and the bullfrogs that keep the beat. */
const FROG = 0.82;
const BULLFROG = 1.15;
/** The most frogs that come while the group gathers, and how many sing in the choir. */
const GATHERED = 14;
const CHOIR = 22;
/** The level at which all the gathered frogs may stay: as it falls below, they hop away one by one. */
const FULL_AT = 0.8;
/** Room for every frog at once, with some still hopping away. */
const MOST = 32;
/** The least room between two frogs, in the world's units. */
const GAP = 0.82;
/** How much nearer a lily pad seems than the bank or the open water, when a frog looks for a place to sit. */
const PAD_PULL = 0.7;
/** How far from the middle a frog may sit, as a share of half the view's width there. */
const VIEW = 0.9;
/** How far the bullfrogs sit either side of the middle, as a share of half the view's width. */
const BULLFROGS_AT = 0.42;
/** How far a frog's tap may be from a frog, in pixels, for that frog to croak again instead of a new one coming. */
const REACH = 70;
/** How many notes the frogs' voices span, from the left of the board to the right: steps 0 to 7 of the scale. */
const VOICES = 8;

/** Seconds: a frog's hop out of the pond, its landing, its hop back in, and a little hop on the spot. */
const ARRIVE = 0.42;
const LAND = 0.22;
const DEPART = 0.5;
const BOUNCE = 0.35;
/** A frog's solo, and the rest after it before a touch starts another. */
const SOLO = { length: 0.55, puff: 1.25, hold: 0.35 };
const SOLO_REST = 0.3;
/** How high a frog hops, in its own widths. */
const HOP = 0.7;
/** A frog stays at least this long after it came, while the group gathers. */
const STAY = 2.5;
/** While the level falls, a frog hops away this often until there are as few as the level holds. */
const LEAVE_EVERY = 0.22;
/** How fast what the gathering shows lets go when its level drops at once, a second. */
const LET_GO = 0.5;
/** The least time between two croaks, or two splashes, so many taps at once don't pile up into a noise. */
const CROAK_GAP = 0.07;

/** The choir, in seconds from the burst: night falls, the frogs come one after another, and the song begins. */
const NIGHTFALL = 2.5;
const JOIN = { from: 0.4, every: 0.12 };
const BEAT = 0.42;
const SONG_AT = 4.6;
/** Sounds are set this far ahead on the audio clock, so the song keeps time whatever the frames do. */
const AHEAD = 0.06;
/** The frogs' song: steps of the scale (0 is middle C) and how many beats each lasts. Then everyone, together. */
const SONG: [number, number][] = [
	[2, 1],
	[3, 1],
	[4, 1],
	[3, 1],
	[2, 1],
	[3, 1],
	[4, 2],
	[5, 1],
	[4, 1],
	[3, 1],
	[2, 1],
	[1, 1],
	[2, 1],
	[3, 2],
	[4, 1],
	[5, 1],
	[7, 1],
	[5, 1],
	[4, 1],
	[3, 1],
	[2, 2],
	[3, 1],
	[2, 1],
	[1, 1],
	[2, 1],
	[0, 2]
];
/** The last chord, which every frog sings, and how many beats it holds. */
const CHORD = [0, 2, 4, 5];
const CHORD_BEATS = 2;
/** The bullfrogs' notes, low C and G, one every two beats. */
const BASS = [-5, -2];
const SONG_BEATS = SONG.reduce((sum, [, beats]) => sum + beats, 0) + CHORD_BEATS;
/** When the frogs begin to hop away, how often the next one goes, and how long the day takes to come back. */
const FAREWELL = SONG_AT + (SONG_BEATS + 1) * BEAT;
const AWAY_EVERY = 0.12;
const DAWN = 4.5;
const END = FAREWELL + DAWN + 0.3;

/** The moon: where it shines (across and down the screen, 0 to 1), how far off, and how big. */
const MOON = { x: 0.8, y: 0.17, z: -48, radius: 2.4 };
/** Its light on the pond: strokes of light across the water, from the far side to the near one. */
const SHINE = [
	{ z: -2.8, width: 2.3 },
	{ z: -2.0, width: 1.8 },
	{ z: -1.2, width: 1.4 },
	{ z: -0.4, width: 1.05 },
	{ z: 0.3, width: 0.75 }
];

/** The colour of each step's note, as on a child's xylophone: red at the bottom up to violet and pink. */
const NOTE_COLOURS = [
	'#ff5d5d',
	'#ff9f43',
	'#ffd93d',
	'#6bd968',
	'#4fc3f7',
	'#8f7bff',
	'#ff7ac8',
	'#ffffff'
].map((c) => new THREE.Color(c));
/** How many notes may float at once, how long each floats, and how big they are. */
const NOTES = 48;
const NOTE_LIFE = 1.6;
const NOTE_SIZE = 1.05;

/** Frogs' greens, a little different each, as a tint over the paper frog. */
const TINTS = ['#ffffff', '#eaffd6', '#fff6d0', '#e2f4ff', '#f4ffe8'].map(
	(c) => new THREE.Color(c)
);
/** What the frogs turn towards at night, so they stay easy to see by moonlight. */
const MOONLIT = new THREE.Color('#9aa8e0');

type Pad = { at: THREE.Vector3 };

type Seat = {
	/** Where it sits: on a lily pad, in the open water with its feet under, or on the bank. */
	at: THREE.Vector3;
	/** The spot in the pond it hops out of, and back into. */
	from: THREE.Vector3;
};

type Frog = Seat & {
	size: number;
	/** Its note, a step of the scale, from where it sits across the board. */
	voice: number;
	bass: boolean;
	tint: THREE.Color;
	age: number;
	/** Seconds since it began to hop away, or −1 while it stays. */
	leaving: number;
	/** Its throat: seconds since it began its note, how long it holds it, and how far it puffs out. */
	sang: number;
	hold: number;
	strength: number;
	/** Seconds left of a little hop on the spot. */
	hop: number;
	croaked: boolean;
	phase: number;
	/** Until when a touch can't start another solo. */
	solo: number;
};

type Note = { at: THREE.Vector3; age: number; colour: THREE.Color; phase: number };

type Cue = { beat: number; kind: 'count' | 'note' | 'bass' | 'chord'; step: number; beats: number };

/** The song as cues, in order: the bullfrogs' count-in, the tune, their beat, and the last chord. */
function tune(): Cue[] {
	const cues: Cue[] = [
		{ beat: -2, kind: 'count', step: BASS[0], beats: 1 },
		{ beat: -1, kind: 'count', step: BASS[1], beats: 1 }
	];
	let beat = 0;
	for (const [step, beats] of SONG) {
		cues.push({ beat, kind: 'note', step, beats });
		beat += beats;
	}
	for (let b = 0; b < beat; b += 2)
		cues.push({ beat: b, kind: 'bass', step: BASS[(b / 2) % 2], beats: 2 });
	cues.push({ beat, kind: 'chord', step: 0, beats: CHORD_BEATS });
	return cues.sort((a, b) => a.beat - b.beat);
}

type Moon = {
	group: THREE.Group;
	face: THREE.Mesh;
	halo: THREE.Sprite;
	shine: THREE.Sprite[];
	y: number;
};

type Singing = {
	time: number;
	/** The night when it began, which deepens from there. */
	dusk: number;
	cues: Cue[];
	/** How many cues have been heard (set on the audio clock), and seen. */
	heard: number;
	seen: number;
	/** The places of the frogs that come to sing, and how many have come and gone. */
	seats: { seat: Seat; bass: boolean }[];
	joined: number;
	gone: number;
	moon: Moon;
};

const up = new THREE.Vector3(0, 1, 0);
const spot = new THREE.Vector3();
const place = new THREE.Vector3();
const stretch = new THREE.Vector3();
const turn = new THREE.Quaternion();
const matrix = new THREE.Matrix4();
const none = new THREE.Matrix4().makeScale(0, 0, 0);

export class Choir implements Gathering {
	private readonly frogs: Frog[] = [];
	private readonly notes: Note[] = [];
	private readonly bodies: THREE.InstancedMesh;
	private readonly sacs: THREE.InstancedMesh;
	private readonly glyphs: THREE.InstancedMesh;
	private readonly pads: Pad[];
	private readonly water: [number, number];
	/** The near bank and the far bank, where frogs sit on the grass. */
	private readonly banks: [number, number];
	private level = 0;
	private night = 0;
	private time = 0;
	/** Until when no croak, or splash, may sound, and until the next frog may hop away. */
	private hushed = 0;
	private splashed = 0;
	private parting = 0;
	private singing: Singing | undefined;

	constructor(private readonly host: Host) {
		this.water = host.water ?? [-2, 0];
		this.banks = [this.water[1] + 0.35, this.water[0] - 0.35];
		this.pads = lilyPads(host);
		const make = (geometry: THREE.BufferGeometry, count: number) => {
			const mesh = new THREE.InstancedMesh(
				geometry,
				new THREE.MeshBasicMaterial({ vertexColors: true }),
				count
			);
			for (let i = 0; i < count; i++) {
				mesh.setMatrixAt(i, none);
				mesh.setColorAt(i, TINTS[0]);
			}
			mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
			mesh.count = 0;
			mesh.visible = false;
			mesh.frustumCulled = false;
			host.scene.add(mesh);
			return mesh;
		};
		this.bodies = make(frogGeometry(), MOST);
		this.sacs = make(sacGeometry(), MOST);
		this.glyphs = make(noteGeometry(), NOTES);
		(this.glyphs.material as THREE.MeshBasicMaterial).fog = false;
	}

	gather(dt: number, level: number) {
		if (this.singing) this.stop();
		const falling = level < this.level;
		// It follows the level, but lets go gently when the level drops at once (the other gesture bursting).
		this.level = level >= this.level ? level : Math.max(level, this.level - dt * LET_GO);
		level = this.level;
		if (level <= 0 && !this.frogs.length && !this.notes.length && this.night === 0) return;
		this.time += dt;
		this.dusk(level * DUSK);
		// As the level falls, the newest frogs hop back into the pond first, until as many stay as it holds.
		this.parting -= dt;
		if ((falling || level <= 0) && this.parting <= 0) {
			const staying = this.frogs.filter((f) => f.leaving < 0);
			const holds = Math.ceil(Math.min(1, level / FULL_AT) * GATHERED);
			const frog = staying.reverse().find((f) => f.age > STAY);
			if (staying.length > holds && frog) {
				this.away(frog);
				this.parting = LEAVE_EVERY;
			}
		}
		this.animate(dt);
	}

	touched(x: number, y: number) {
		if (this.singing) return;
		const staying = this.frogs.filter((f) => f.leaving < 0);
		const seat = this.seat(x, y);
		const nearest = this.nearest(x, y, staying);
		// A tap right by a frog, or with no room left, makes that frog croak again; when the pond is full, the
		// frog that came first gives its place to the new one.
		if (nearest && (!seat || nearest.distance < REACH)) {
			this.ribbit(nearest.frog);
			nearest.frog.hop = BOUNCE;
			return;
		}
		if (!seat) return;
		if (staying.length >= GATHERED) this.away(staying[0]);
		this.add(seat, FROG * between(0.9, 1.1));
	}

	burst() {
		this.singing = {
			time: 0,
			dusk: this.night,
			cues: tune(),
			heard: 0,
			seen: 0,
			seats: this.choirSeats(),
			joined: 0,
			gone: 0,
			moon: this.rise()
		};
	}

	update(dt: number) {
		const singing = this.singing;
		if (!singing) return false;
		this.time += dt;
		singing.time += dt;
		const t = singing.time;
		// Night falls and holds while they sing; the day comes back as they go.
		this.dusk(
			t < FAREWELL
				? THREE.MathUtils.lerp(singing.dusk, NIGHT, smooth(t / NIGHTFALL))
				: NIGHT * (1 - smooth((t - FAREWELL) / DAWN))
		);
		// More frogs come, one after another, before the song.
		while (singing.joined < singing.seats.length && t >= JOIN.from + singing.joined * JOIN.every) {
			const { seat, bass } = singing.seats[singing.joined++];
			this.add(seat, bass ? BULLFROG : FROG * between(0.9, 1.1), bass);
		}
		this.play(singing);
		// After the song they hop back into the pond, one by one along it, from the left.
		while (t >= FAREWELL + singing.gone * AWAY_EVERY) {
			const frog = this.frogs
				.filter((f) => f.leaving < 0)
				.reduce<Frog | undefined>((a, f) => (!a || f.at.x < a.at.x ? f : a), undefined);
			if (!frog) break;
			this.away(frog);
			singing.gone++;
		}
		this.shine(singing.moon, t);
		this.animate(dt);
		if (t < END || this.frogs.length || this.notes.length) return true;
		this.stop();
		this.dusk(0);
		return false;
	}

	/** The song is over, or cut short: the moon goes, and any frogs still there hop away as the dusk lifts. */
	private stop() {
		const singing = this.singing;
		if (!singing) return;
		free(singing.moon.group);
		for (const shine of singing.moon.shine) free(shine);
		this.singing = undefined;
		for (const frog of this.frogs) this.away(frog);
		this.level = this.night / DUSK;
	}

	hits(x: number, y: number) {
		return Boolean(this.singing && this.touchable(x, y));
	}

	/** A frog touched while they sing sings a solo, an octave up, with a big puff and a hop. */
	touch(x: number, y: number) {
		const frog = this.touchable(x, y);
		if (!frog || this.time < frog.solo) return;
		frog.solo = this.time + SOLO_REST;
		this.sing(frog, SOLO.puff, SOLO.hold);
		frog.hop = BOUNCE;
		this.host.hear(() => croak(frog.voice + 5, { gain: 0.1, length: SOLO.length }));
		this.emit(frog, frog.voice);
		this.host.particles.burst(
			Kind.Sparkle,
			this.mouth(frog, new THREE.Vector3()),
			['#fff6b0', NOTE_COLOURS[frog.voice].getStyle()],
			8,
			{ size: 0.3, speed: 1.3 }
		);
	}

	dispose() {
		this.stop();
		for (const mesh of [this.bodies, this.sacs, this.glyphs]) {
			mesh.dispose();
			free(mesh);
		}
		this.host.mood.clear(MOOD);
	}

	/** How dark it is: the dusk as the group gathers, the night they sing in. */
	private dusk(night: number) {
		if (Math.abs(night - this.night) < 1e-4) return;
		this.night = night <= 1e-3 ? 0 : night;
		if (this.night) this.host.mood.set(MOOD, { night: this.night });
		else this.host.mood.clear(MOOD);
	}

	/** The frog a touch is on, if any, among those that sit and sing. */
	private touchable(x: number, y: number) {
		let best: Frog | undefined;
		let distance = Infinity;
		for (const frog of this.frogs) {
			if (frog.leaving >= 0 || frog.age < ARRIVE) continue;
			const middle = spot.copy(frog.at).addScaledVector(up, HEIGHT * 0.5 * frog.size);
			if (!near(this.host, middle, 0.5 * frog.size, x, y)) continue;
			const on = onScreen(this.host, middle);
			const d = Math.hypot(on.x - x, on.y - y);
			if (d < distance) {
				best = frog;
				distance = d;
			}
		}
		return best;
	}

	/** The frog nearest a spot on the screen, and how far, in pixels. */
	private nearest(x: number, y: number, frogs: Frog[]) {
		let best: { frog: Frog; distance: number } | undefined;
		for (const frog of frogs) {
			const on = onScreen(this.host, spot.copy(frog.at).addScaledVector(up, 0.35 * frog.size));
			const distance = Math.hypot(on.x - x, on.y - y);
			if (!best || distance < best.distance) best = { frog, distance };
		}
		return best;
	}

	/** Whether a frog could sit at a place: on the screen, and with room from the frogs there. */
	private roomy(at: THREE.Vector3, others: THREE.Vector3[] = []) {
		if (Math.abs(at.x) > this.host.halfWidth(at.z) * VIEW) return false;
		for (const frog of this.frogs)
			if (frog.leaving < 0 && Math.hypot(frog.at.x - at.x, frog.at.z - at.z) < GAP) return false;
		return others.every((other) => Math.hypot(other.x - at.x, other.z - at.z) >= GAP);
	}

	private onPad(pad: Pad): Seat {
		const side = pad.at.x > 0 ? -1 : 1;
		return {
			at: pad.at.clone(),
			from: new THREE.Vector3(pad.at.x + side * 0.8, GROUND - 0.4, pad.at.z)
		};
	}

	/** A place on the near bank or the far one, `across` the view (−1 at the left, 1 at the right). */
	private onBank(z: number, across: number, shift = 0): Seat {
		const half = this.host.halfWidth(z) * VIEW;
		const x = clamp(across * this.host.halfWidth(z) + shift * GAP, -half, half);
		const into = z > this.water[1] ? this.water[1] - 0.45 : this.water[0] + 0.45;
		return {
			at: new THREE.Vector3(x, GROUND, z),
			from: new THREE.Vector3(x, GROUND - 0.4, into)
		};
	}

	/**
	 * Where a frog comes for a tap: the nearest free lily pad, the open water if the tap is on it, or the bank
	 * nearest the tap, whichever is nearest on the screen (a lily pad seems a little nearer than it is).
	 */
	private seat(x: number, y: number): Seat | undefined {
		const { host } = this;
		const across = clamp((x / host.screen().width) * 2 - 1, -1, 1);
		let best: Seat | undefined;
		let least = Infinity;
		const consider = (seat: Seat, pull = 1) => {
			if (!this.roomy(seat.at)) return;
			const on = onScreen(host, spot.copy(seat.at).addScaledVector(up, 0.3 * FROG));
			const distance = Math.hypot(on.x - x, on.y - y) * pull;
			if (distance < least) {
				best = seat;
				least = distance;
			}
		};
		for (const pad of this.pads) consider(this.onPad(pad), PAD_PULL);
		const hit = host.worldAt(x, y);
		const [from, to] = this.water;
		if (Math.abs(hit.y - GROUND) < 0.2 && hit.z > from + 0.3 && hit.z < to - 0.3)
			consider({
				at: new THREE.Vector3(hit.x, GROUND - 0.1, hit.z),
				from: new THREE.Vector3(hit.x, GROUND - 0.5, hit.z)
			});
		for (const bank of this.banks)
			for (const shift of [0, 1, -1, 2, -2]) consider(this.onBank(bank, across, shift));
		return best;
	}

	/**
	 * Where the frogs that come for the choir sit: the two bullfrogs on the near bank either side of the middle,
	 * then each of the others wherever the choir is thinnest, on a free lily pad if one is there, or on a bank.
	 */
	private choirSeats() {
		const picked: { seat: Seat; bass: boolean }[] = [];
		const taken = () => picked.map((p) => p.seat.at);
		const centre = (at: THREE.Vector3) =>
			onScreen(this.host, spot.copy(at).addScaledVector(up, 0.3 * FROG));
		for (const across of [-BULLFROGS_AT, BULLFROGS_AT])
			for (const shift of [0, 1, -1, 2, -2]) {
				const seat = this.onBank(this.banks[0], across, shift);
				if (this.roomy(seat.at, taken())) {
					picked.push({ seat, bass: true });
					break;
				}
			}
		const options: { seat: Seat; on: { x: number; y: number }; pull: number }[] = [];
		for (const pad of this.pads) {
			const seat = this.onPad(pad);
			options.push({ seat, on: centre(seat.at), pull: 1 / PAD_PULL });
		}
		for (const bank of this.banks)
			for (let i = 0; i <= 16; i++) {
				const seat = this.onBank(bank, -1 + i / 8);
				options.push({ seat, on: centre(seat.at), pull: 1 });
			}
		const spots = [
			...this.frogs.filter((f) => f.leaving < 0).map((f) => centre(f.at)),
			...picked.map((p) => centre(p.seat.at))
		];
		const staying = this.frogs.filter((f) => f.leaving < 0).length;
		while (staying + picked.length < CHOIR) {
			let best: (typeof options)[number] | undefined;
			let most = -1;
			for (const option of options) {
				if (!this.roomy(option.seat.at, taken())) continue;
				let least = Infinity;
				for (const s of spots)
					least = Math.min(least, Math.hypot(s.x - option.on.x, s.y - option.on.y));
				const room = Math.min(least, 1e6) * option.pull;
				if (room > most) {
					best = option;
					most = room;
				}
			}
			if (!best) break;
			picked.push({ seat: best.seat, bass: false });
			spots.push(best.on);
		}
		return picked;
	}

	/** A frog comes up out of the pond to its seat. */
	private add(seat: Seat, size: number, bass = false) {
		if (this.frogs.length >= MOST) {
			const gone = this.frogs.findIndex((f) => f.leaving >= 0);
			this.frogs.splice(Math.max(0, gone), 1);
		}
		const { width } = this.host.screen();
		const on = onScreen(this.host, seat.at);
		this.frogs.push({
			...seat,
			size,
			voice: Math.round(clamp(on.x / width, 0, 1) * (VOICES - 1)),
			bass,
			tint: TINTS[Math.floor(random() * TINTS.length)],
			age: 0,
			leaving: -1,
			sang: 9,
			hold: 0,
			strength: 0,
			hop: 0,
			croaked: false,
			phase: random() * 6,
			solo: 0
		});
		this.ripple(seat.from, true);
	}

	/** A frog hops back into the pond. */
	private away(frog: Frog) {
		if (frog.leaving < 0) frog.leaving = 0;
	}

	/** A ring on the water where a frog leaves it, or goes back in, with a little splash. */
	private ripple(at: THREE.Vector3, out: boolean) {
		const { particles } = this.host;
		const water = place.set(at.x, GROUND + 0.06, at.z);
		particles.ring(water);
		particles.burst(Kind.Puff, water, ['#d8f3ff', '#ffffff'], out ? 3 : 5, {
			size: 0.14,
			speed: 1.4,
			gravity: 6,
			life: 0.6
		});
		if (this.time < this.splashed) return;
		this.splashed = this.time + CROAK_GAP;
		this.host.hear(() => splash(out, out ? 0.03 : 0.04));
	}

	/** A frog croaks its note, puffing out its throat, and a note floats up. */
	private ribbit(frog: Frog) {
		this.sing(frog, 1, 0.22);
		this.emit(frog, frog.voice);
		if (this.time < this.hushed) return;
		this.hushed = this.time + CROAK_GAP;
		this.host.hear(() => croak(frog.voice, { gain: 0.07 }));
	}

	/** A frog's throat puffs out for a note, by `strength`, and holds it for `hold` seconds. */
	private sing(frog: Frog, strength: number, hold: number) {
		frog.sang = 0;
		frog.strength = strength;
		frog.hold = hold;
	}

	/** Where a frog's mouth is now. */
	private mouth(frog: Frog, out: THREE.Vector3) {
		return out.copy(frog.at).addScaledVector(up, MOUTH * frog.size);
	}

	/** A note, ♪, floats up from a frog, in its step's colour. */
	private emit(frog: Frog, step: number) {
		if (this.notes.length >= NOTES) this.notes.shift();
		const at = this.mouth(frog, new THREE.Vector3());
		at.x += (random() - 0.5) * 0.3 * frog.size;
		at.y += 0.2 * frog.size;
		at.z += 0.1;
		this.notes.push({
			at,
			age: 0,
			colour: NOTE_COLOURS[clamp(step, 0, NOTE_COLOURS.length - 1)],
			phase: random() * 6
		});
	}

	/** The song: each cue heard a moment ahead on the audio clock, and seen as it begins. */
	private play(singing: Singing) {
		const { cues } = singing;
		const at = (cue: Cue) => SONG_AT + cue.beat * BEAT;
		while (singing.heard < cues.length && at(cues[singing.heard]) <= singing.time + AHEAD) {
			const cue = cues[singing.heard++];
			const when = Math.max(0, at(cue) - singing.time);
			this.host.hear(() => voice(cue, when));
		}
		while (singing.seen < cues.length && at(cues[singing.seen]) <= singing.time) {
			const cue = cues[singing.seen++];
			const singers = this.frogs.filter((f) => f.leaving < 0 && f.age >= ARRIVE);
			if (cue.kind === 'count' || cue.kind === 'bass') {
				for (const frog of singers) if (frog.bass) this.sing(frog, 1.15, BEAT * 0.45);
			} else if (cue.kind === 'note') {
				// The frogs whose voice is the note's sing it, or the nearest voices if none.
				const choir = singers.filter((f) => !f.bass);
				let closest = Infinity;
				for (const frog of choir) closest = Math.min(closest, Math.abs(frog.voice - cue.step));
				for (const frog of choir)
					if (Math.abs(frog.voice - cue.step) === closest) {
						this.sing(frog, 1, cue.beats * BEAT * 0.55);
						this.emit(frog, cue.step);
					}
			} else {
				for (const frog of singers) {
					this.sing(frog, 1.15, cue.beats * BEAT * 0.8);
					this.emit(frog, CHORD[Math.floor(random() * CHORD.length)]);
					this.host.particles.burst(
						Kind.Sparkle,
						this.mouth(frog, new THREE.Vector3()),
						['#fff6b0', '#ffd6f0', '#c8f7ff'],
						3,
						{ size: 0.28, speed: 1.1 }
					);
				}
			}
		}
	}

	/** The moon, rising over the hills, and its light on the pond. */
	private rise(): Moon {
		const { host } = this;
		const { width, height } = host.screen();
		const at = onPlane(host, MOON.x * width, MOON.y * height, MOON.z);
		const group = new THREE.Group();
		const face = new THREE.Mesh(
			moonGeometry(),
			new THREE.MeshBasicMaterial({
				vertexColors: true,
				transparent: true,
				opacity: 0,
				depthWrite: false,
				fog: false
			})
		);
		face.scale.setScalar(MOON.radius);
		const halo = glow('#fff1c2', MOON.radius * 6, 0);
		halo.position.z = -0.5;
		group.add(halo, face);
		group.position.copy(at);
		host.scene.add(group);
		const shine = SHINE.map(({ z }) => {
			const sprite = glow('#ffe9a8', 1, 0);
			sprite.position.set((MOON.x * 2 - 1) * host.halfWidth(z), GROUND + 0.09, z);
			host.scene.add(sprite);
			return sprite;
		});
		return { group, face, halo, shine, y: at.y };
	}

	/** The moon rises and brightens as night falls, its light shimmers on the water, and it fades at dawn. */
	private shine(moon: Moon, t: number) {
		const on = smooth((t - 0.5) / 3) * (1 - smooth((t - FAREWELL) / (DAWN * 0.7)));
		moon.group.position.y = moon.y - (1 - smooth(t / 4)) * 3;
		(moon.face.material as THREE.MeshBasicMaterial).opacity = on;
		moon.halo.material.opacity = on * 0.45;
		moon.shine.forEach((sprite, i) => {
			const { width } = SHINE[i];
			sprite.material.opacity = on * (0.75 + 0.25 * Math.sin(this.time * 2.3 + i * 1.7));
			sprite.scale.set(width * (1 + 0.15 * Math.sin(this.time * 1.6 + i * 2.1)), 0.22, 1);
		});
	}

	/** Moves the frogs and the notes on, and shows them. */
	private animate(dt: number) {
		const { bodies, sacs, glyphs } = this;
		let n = 0;
		for (let i = this.frogs.length - 1; i >= 0; i--) {
			const frog = this.frogs[i];
			frog.age += dt;
			frog.sang += dt;
			frog.hop = Math.max(0, frog.hop - dt);
			let grow = 1;
			let squash = 0;
			if (frog.leaving >= 0) {
				// Back into the pond, in an arc, and gone with a ring on the water.
				frog.leaving += dt;
				const u = frog.leaving / DEPART;
				if (u >= 1) {
					this.ripple(frog.from, false);
					this.frogs.splice(i, 1);
					continue;
				}
				place.lerpVectors(frog.at, frog.from, u * u);
				place.addScaledVector(up, Math.sin(Math.PI * u) * HOP * frog.size);
				grow = 1 - 0.35 * u;
			} else if (frog.age < ARRIVE) {
				// Up out of the pond, in an arc, to its seat.
				const u = frog.age / ARRIVE;
				place.lerpVectors(frog.from, frog.at, 1 - (1 - u) * (1 - u));
				place.addScaledVector(up, Math.sin(Math.PI * u) * HOP * frog.size);
				grow = 0.6 + 0.4 * u;
			} else {
				// It croaks as it lands, unless the song has begun.
				if (!frog.croaked) {
					frog.croaked = true;
					if (!this.singing || this.singing.time < SONG_AT - 2 * BEAT) this.ribbit(frog);
				}
				const landing = (frog.age - ARRIVE) / LAND;
				squash = landing < 1 ? Math.sin(Math.PI * landing) * 0.2 : 0;
				place.copy(frog.at);
				if (frog.hop > 0)
					place.addScaledVector(up, Math.sin(Math.PI * (1 - frog.hop / BOUNCE)) * 0.3 * frog.size);
			}
			// Its throat: out quickly, held while it sings, then slowly in.
			const s = frog.sang;
			let puff =
				s < 0.06 ? s / 0.06 : s < 0.06 + frog.hold ? 1 : Math.exp(-(s - 0.06 - frog.hold) / 0.16);
			puff = puff < 0.02 ? 0 : puff * frog.strength * (1 + 0.05 * Math.sin(s * 34));
			const breath = 0.02 * Math.sin(this.time * 2.4 + frog.phase);
			const size = frog.size * grow;
			stretch.set(
				size * (1 + squash * 0.5 + puff * 0.03),
				size * (1 - squash + breath - puff * 0.04),
				size
			);
			matrix.compose(place, turn, stretch);
			bodies.setMatrixAt(n, matrix);
			bodies.setColorAt(n, frog.tint);
			// The sac grows down from the chin, in front of the frog.
			const radius = SAC * puff * size;
			spot.copy(place);
			spot.y += MOUTH * stretch.y - radius;
			spot.z += 0.03 * size;
			stretch.setScalar(radius);
			matrix.compose(spot, turn, stretch);
			sacs.setMatrixAt(n, radius > 0 ? matrix : none);
			n++;
		}
		bodies.count = n;
		sacs.count = n;
		bodies.visible = sacs.visible = n > 0;
		let m = 0;
		for (let i = this.notes.length - 1; i >= 0; i--) {
			const note = this.notes[i];
			note.age += dt;
			if (note.age >= NOTE_LIFE) {
				this.notes.splice(i, 1);
				continue;
			}
			const a = note.age;
			place.set(note.at.x + Math.sin(a * 3 + note.phase) * 0.12, note.at.y + a * 0.85, note.at.z);
			const size =
				NOTE_SIZE * Math.min(1, a / 0.15) * (1 - smooth((a - NOTE_LIFE * 0.6) / (NOTE_LIFE * 0.4)));
			stretch.setScalar(size);
			matrix.compose(place, turn, stretch);
			glyphs.setMatrixAt(m, matrix);
			glyphs.setColorAt(m, note.colour);
			m++;
		}
		glyphs.count = m;
		glyphs.visible = m > 0;
		for (const mesh of [bodies, sacs, glyphs]) {
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		}
		// By moonlight the frogs turn a little blue, as everything does, but stay easy to see.
		const night = this.host.mood.night;
		(bodies.material as THREE.MeshBasicMaterial).color.setScalar(1).lerp(MOONLIT, night * 0.75);
		(sacs.material as THREE.MeshBasicMaterial).color.setScalar(1).lerp(MOONLIT, night * 0.4);
	}
}

/** A choir cue, heard: `when` seconds from now. */
function voice(cue: Cue, when: number) {
	switch (cue.kind) {
		case 'count':
			croak(cue.step, { gain: 0.07, when });
			break;
		case 'note':
			croak(cue.step, { gain: 0.085, when, length: cue.beats * BEAT * 0.95 });
			break;
		case 'bass':
			croak(cue.step, { gain: 0.06, when, length: BEAT * 0.8 });
			break;
		case 'chord':
			for (const step of [BASS[0], ...CHORD])
				croak(step, { gain: 0.04, when, length: cue.beats * BEAT * 1.3 });
	}
}

/** The pond's lily pads, read from the scenery (and never moved): a frog may sit on any free one. */
function lilyPads(host: Host): Pad[] {
	const pads: Pad[] = [];
	for (const prop of host.props.group.children) {
		const pad = prop.children[0];
		if (!(pad instanceof THREE.Mesh) || !(pad.geometry instanceof THREE.CircleGeometry)) continue;
		const scale = prop.scale.x;
		pads.push({
			at: new THREE.Vector3(
				prop.position.x,
				prop.position.y + pad.position.y * scale + 0.01,
				prop.position.z
			)
		});
	}
	return pads;
}
