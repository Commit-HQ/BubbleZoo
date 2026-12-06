// The whirlpool the children make when they all drag across the sea (together.ts). As they gather, the current
// starts to swirl in the middle: a few streaks of water going round, then more, bubbles spiralling up, the kelp
// swaying harder and sand stirring on the bottom; and where a finger drags, a little eddy of bubbles turns. When
// they're enough, a big friendly whirlpool turns in the middle, from the surface down to the sand: a funnel of
// streaks and bubbles going round and round. It draws every creature in and carries them round with it like a
// merry-go-round, bobbing up and down, each turning once on the spot. Then it slows and unwinds, lets them go, and
// they tumble out a little dizzy, wobbling, with stars going round over their heads, as its bubbles rise to the
// surface. About 18 seconds, and the sea is as it was. The creatures stay in the water all the while: the ride
// keeps to the middle of the sea, and a creature's own wall still holds (creature.ts, `keepInWater`).

import * as THREE from 'three';
import { whirl } from '#lib/media/sound.ts';
import { ROOMS } from '#lib/worlds/room.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Creature } from './creature.ts';
import { Kind } from './fx.ts';
import type { Sea } from './together.ts';
import { Dots } from './together-dots.ts';
import { bloops, swirling } from './together-sound.ts';
import { FLOOR, SURFACE, water } from './water.ts';

/** Where the whirlpool turns: about an upright line in the middle of the sea, a little behind the creatures. */
const AXIS_Z = -1.5;
/** Its funnel, from just under the surface down to the sand, narrow at the bottom and wide at the top. */
const TOP = SURFACE - 0.3;
const BOTTOM = FLOOR + 0.15;
const NARROW = 0.45;
const WIDE = 4.4;
/** Its rings are seen a little from above, the front lower than the back, and are shallower than they're wide. */
const TILT = 0.2;
const SQUASH = 0.6;

/** The burst's moments, in seconds: drawn in by then, round and round until it unwinds, let go, and over. */
const WIND = 3;
const UNWIND = 11.5;
const LET_GO = 14;
const LENGTH = 18;
/** How fast the creatures go round at full swirl, in radians a second, and how fast the water's streaks do. */
const RIDE = 1.1;
const STREAM = 2.4;
/**
 * How far outside the funnel the creatures ride, and how much further out the second and third of every three, so
 * they don't bump; and the furthest out any rides, short of the screen's sides.
 */
const MARGIN = 1.5;
const STAGGER = 1;
const REACH = 7.5;
/** How high the creatures ride, from the lowest ring to the highest, and how far they bob up and down. */
const HEIGHTS = [-2.4, 2.8];
const BOB = 0.3;
/** How long a creature's turn on the spot takes, and how long it stays dizzy once it's let go. */
const TWIRL = 1.4;
const DIZZY = LENGTH - LET_GO;
/** How firmly the creatures are pushed out as it lets them go: along the way they were going, and outwards. */
const FLING = { along: 0.45, out: 1.2 };

/** How much of the full whirlpool the gathering shows when the group is nearly there: a smaller swirl. */
const GATHERED = 0.55;
/** The levels at which the swirl's rush is heard as the group gathers. */
const RUSHES = [0.2, 0.45];

/** How many streaks of water go round, each in so many pieces, and how many bubbles go round with them. */
const RIBBONS = 30;
const SEGMENTS = 20;
const BUBBLES = 140;
/** How many bubbles turn in a finger's eddy, and how many eddies there are at most at once. */
const EDDY = 9;
const EDDIES = 12;
/** Puffs of sand stirred up round the bottom of the funnel. */
const SAND = 36;
/** Stars over each dizzy creature's head, enough for the fullest sea a grown-up can choose. */
const STARS = 3;
const DIZZY_STARS = STARS * Math.max(...ROOMS);

const BUBBLE_COLOUR = new THREE.Color('#d8f6ff');
const SAND_COLOUR = new THREE.Color('#f1e3bb');
const STAR_COLOUR = new THREE.Color('#ffe27a');

const random = Math.random;
const between = (low: number, high: number) => low + random() * (high - low);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
	const t = clamp01(value);
	return t * t * (3 - 2 * t);
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The funnel's radius at a height through it, from 0 at the bottom to 1 at the top. */
const funnelRadius = (t: number) => NARROW + (WIDE - NARROW) * Math.pow(t, 1.5);

/** A point on a ring round the whirlpool's axis, `r` out, at angle `a` and height `y`; the front is lower. */
function ring(a: number, r: number, y: number, out: THREE.Vector3) {
	return out.set(r * Math.cos(a), y - r * Math.sin(a) * TILT, AXIS_Z + r * Math.sin(a) * SQUASH);
}

/**
 * A point of the funnel, at angle `a` and height `t` (0 at the bottom, 1 at the top), `size` of the full
 * whirlpool: a smaller one is narrower and shorter, about the middle of the sea.
 */
function funnel(a: number, t: number, size: number, out: THREE.Vector3, outward = 1) {
	const middle = (TOP + BOTTOM) / 2;
	const y = middle + (BOTTOM + (TOP - BOTTOM) * t - middle) * (0.45 + 0.55 * size);
	return ring(a, funnelRadius(t) * (0.35 + 0.65 * size) * outward, y, out);
}

const funnelGlsl = /* glsl */ `
uniform float uSize;
vec3 funnel(float a, float t) {
	float middle = ${((TOP + BOTTOM) / 2).toFixed(3)};
	float y = middle + (${BOTTOM.toFixed(3)} + ${(TOP - BOTTOM).toFixed(3)} * t - middle) * (0.45 + 0.55 * uSize);
	float r = (${NARROW.toFixed(3)} + ${(WIDE - NARROW).toFixed(3)} * pow(t, 1.5)) * (0.35 + 0.65 * uSize);
	return vec3(r * cos(a), y - r * sin(a) * ${TILT.toFixed(3)}, ${AXIS_Z.toFixed(3)} + r * sin(a) * ${SQUASH.toFixed(3)});
}
`;

// Streaks of water going round the funnel, each a band along part of a ring, bright at its head and fading behind
// it, the ones at the back dimmer. The rings turn in the shader; the lower ones faster, as in a real whirlpool.
const streaks = {
	vertexShader: /* glsl */ `
		uniform float uTime;
		uniform float uSpin;
		uniform float uShown;
		attribute vec4 aLane;
		attribute float aWidth;
		varying float vAlong;
		varying float vSide;
		varying float vFront;
		varying float vShown;
		${funnelGlsl}
		void main() {
			float along = position.x;
			float t = position.z;
			float a = aLane.x + along * aLane.y + uSpin * aLane.z;
			vec3 p = funnel(a, t);
			p.y += position.y * aWidth * 0.5 + sin(a * 2.0 + uTime * 1.3 + t * 7.0) * 0.08;
			vAlong = along;
			vSide = position.y;
			vFront = sin(a);
			vShown = step(aLane.w, uShown);
			gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
		}`,
	fragmentShader: /* glsl */ `
		uniform float uAmount;
		varying float vAlong;
		varying float vSide;
		varying float vFront;
		varying float vShown;
		void main() {
			if (vShown < 0.5) discard;
			float head = smoothstep(0.0, 0.85, vAlong) * smoothstep(1.0, 0.9, vAlong);
			float alpha = head * (1.0 - vSide * vSide) * (0.5 + 0.5 * vFront) * uAmount;
			gl_FragColor = vec4(0.85, 0.97, 1.0, alpha);
		}`
};

// The funnel's body: a cone of clearer water, its sides brighter, with bands that spiral round it.
const body = {
	vertexShader: /* glsl */ `
		varying float vA;
		varying float vT;
		${funnelGlsl}
		void main() {
			vA = position.x;
			vT = position.y;
			gl_Position = projectionMatrix * viewMatrix * vec4(funnel(vA, vT), 1.0);
		}`,
	fragmentShader: /* glsl */ `
		uniform float uSpin;
		uniform float uAmount;
		varying float vA;
		varying float vT;
		void main() {
			float bands = 0.5 + 0.5 * sin(vA * 4.0 + vT * 10.0 - uSpin * 1.6);
			float sides = pow(abs(cos(vA)), 3.0);
			float ends = smoothstep(0.0, 0.12, vT) * smoothstep(1.0, 0.85, vT);
			float alpha = uAmount * ends * (0.04 + 0.08 * bands + 0.16 * sides * (0.6 + 0.4 * bands));
			gl_FragColor = vec4(0.78, 0.94, 1.0, alpha);
		}`
};

function streakGeometry() {
	const position: number[] = [];
	const lane: number[] = [];
	const width: number[] = [];
	const index: number[] = [];
	const order = [...Array(RIBBONS).keys()].sort(() => random() - 0.5);
	for (let k = 0; k < RIBBONS; k++) {
		const t = (k + between(0.1, 0.9)) / RIBBONS;
		const values = [random() * Math.PI * 2, between(1.1, 2.3), 1.7 - t * 0.9, order[k] / RIBBONS];
		const w = 0.1 + 0.14 * t;
		const first = position.length / 3;
		for (let s = 0; s <= SEGMENTS; s++) {
			for (const side of [-1, 1]) {
				position.push(s / SEGMENTS, side, t);
				lane.push(...values);
				width.push(w);
			}
			if (s < SEGMENTS) {
				const a = first + s * 2;
				index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
			}
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	geometry.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 4));
	geometry.setAttribute('aWidth', new THREE.Float32BufferAttribute(width, 1));
	geometry.setIndex(index);
	return geometry;
}

function bodyGeometry() {
	const around = 40;
	const up = 16;
	const position: number[] = [];
	const index: number[] = [];
	for (let i = 0; i <= up; i++)
		for (let j = 0; j <= around; j++) position.push((j / around) * Math.PI * 2, i / up, 0);
	for (let i = 0; i < up; i++)
		for (let j = 0; j < around; j++) {
			const a = i * (around + 1) + j;
			const b = a + around + 1;
			index.push(a, b, a + 1, a + 1, b, b + 1);
		}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	geometry.setIndex(index);
	return geometry;
}

/** What the whirlpool shows, made the first time it's needed and kept, out of the sea while it's calm. */
class Look {
	readonly streaks: THREE.Mesh;
	readonly body: THREE.Mesh;
	readonly dots: Dots;
	readonly uniforms = {
		uTime: water.uTime,
		uSpin: { value: 0 },
		uSize: { value: 0 },
		uShown: { value: 0 },
		uAmount: { value: 0 }
	};
	readonly bodyUniforms = {
		uSpin: this.uniforms.uSpin,
		uSize: this.uniforms.uSize,
		uAmount: { value: 0 }
	};

	constructor(material: THREE.Material) {
		const options = {
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		};
		this.streaks = new THREE.Mesh(
			streakGeometry(),
			new THREE.ShaderMaterial({ ...streaks, uniforms: this.uniforms, ...options })
		);
		this.body = new THREE.Mesh(
			bodyGeometry(),
			new THREE.ShaderMaterial({ ...body, uniforms: this.bodyUniforms, ...options })
		);
		for (const mesh of [this.streaks, this.body]) {
			mesh.frustumCulled = false;
			mesh.renderOrder = 1;
		}
		this.dots = new Dots(BUBBLES + EDDIES * EDDY + SAND + DIZZY_STARS, material);
	}

	show(scene: THREE.Scene, shown: boolean) {
		for (const object of [this.streaks, this.body, this.dots.points])
			if (shown && !object.parent) scene.add(object);
			else if (!shown) object.removeFromParent();
	}

	dispose() {
		for (const mesh of [this.streaks, this.body]) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			(mesh.material as THREE.Material).dispose();
		}
		this.dots.dispose();
	}
}

/** A bubble going round the funnel and up it; `order` says how full the whirlpool must be for it to show. */
type Bubble = {
	a: number;
	t: number;
	climb: number;
	out: number;
	size: number;
	order: number;
	shown: boolean;
};
/** A little eddy where a finger dragged: a ring of bubbles turning and rising. */
type Eddy = { at: THREE.Vector3; a: number; age: number };
type Grain = { a: number; r: number; y: number; size: number };
/** A creature's place on the ride: its angle as the ride began, how far out, how high, and its own moments. */
type Ride = {
	a: number;
	r: number;
	y: number;
	phase: number;
	twirl: number;
	sign: number;
	flung: boolean;
};

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export class Whirlpool implements Gathering {
	private look: Look | undefined;
	/** Whether any of it is in the sea now. */
	private showing = false;
	/** How much of the full whirlpool shows, 0 to 1. */
	private size = 0;
	private spin = 0;
	private readonly bubbles: Bubble[] = [];
	private readonly eddies: Eddy[] = [];
	private readonly sand: Grain[] = [];
	private rushes = 0;
	/** The burst: how long it has been going, how full it was when it began, and the creatures riding it. */
	private bursting = false;
	private time = 0;
	private from = 0;
	private turned = 0;
	private readonly rides = new Map<Creature, Ride>();
	private heard = { whirl: false, bloops: false };

	constructor(private readonly host: Sea) {
		for (let i = 0; i < BUBBLES; i++)
			this.bubbles.push({
				a: random() * Math.PI * 2,
				t: random(),
				climb: between(0.05, 0.12),
				out: between(0.8, 1.25),
				size: between(0.06, 0.18),
				order: random(),
				shown: false
			});
		for (let i = 0; i < SAND; i++)
			this.sand.push({
				a: random() * Math.PI * 2,
				r: between(0.9, 4.2),
				y: FLOOR + between(0.2, 1.3),
				size: between(0.7, 1.4)
			});
	}

	gather(dt: number, level: number) {
		// A burst cut short (another one began) ends here, at once.
		if (this.bursting) this.finish();
		const size = level * GATHERED;
		if (size > 0.01 && this.rushes < RUSHES.length && level >= RUSHES[this.rushes]) {
			const gain = 0.025 + 0.015 * this.rushes++;
			this.host.hear(() => swirling(3.5, gain));
		}
		if (level === 0) this.rushes = 0;
		this.draw(dt, size, 0.3 + 0.7 * level);
	}

	/** A drag that counted: a little eddy of bubbles turns where the finger is. */
	touched(x: number, y: number) {
		if (this.eddies.length >= EDDIES) this.eddies.shift();
		this.eddies.push({ at: this.host.worldAt(x, y), a: random() * Math.PI * 2, age: 0 });
	}

	burst() {
		this.bursting = true;
		this.time = 0;
		this.from = this.size;
		this.turned = 0;
		this.heard = { whirl: false, bloops: false };
		this.board();
		this.host.hear(() => swirling(LET_GO + 1, 0.06, WIND, LET_GO - UNWIND + 1));
	}

	update(dt: number) {
		this.time += dt;
		const time = this.time;
		const unwinding = smooth((time - UNWIND) / (LET_GO - UNWIND));
		const size = time < WIND ? this.from + (1 - this.from) * smooth(time / WIND) : 1 - unwinding;
		const hold = smooth(time / WIND) * (1 - unwinding);
		const pace = (0.3 + 0.7 * smooth(time / WIND)) * (1 - 0.85 * unwinding);
		this.turned += dt * RIDE * pace;
		if (time < UNWIND) this.board();
		this.carry(time, hold, unwinding);
		if (!this.heard.whirl && time >= UNWIND) {
			this.heard.whirl = true;
			this.host.hear(whirl);
		}
		if (!this.heard.bloops && time >= UNWIND + 0.6) {
			this.heard.bloops = true;
			this.host.hear(() => bloops(14, 3));
			// The whirlpool's last bubbles, from the sand up its middle.
			for (let i = 0; i < 40; i++)
				this.host.effects.bubbles(
					tmp.set(between(-0.4, 0.4), BOTTOM + random() * 2.5, AXIS_Z),
					1,
					0.3
				);
		}
		this.draw(dt, size, pace);
		if (time < LENGTH) return true;
		this.finish();
		return false;
	}

	/** Every creature swimming and not yet riding gets on: evenly round, in a few rings by how high they swim. */
	private board() {
		const riders = this.host.creatures.filter(
			(creature) => creature.mode === 'swim' && !this.rides.has(creature)
		);
		if (!riders.length) return;
		riders.sort((a, b) => a.position.y - b.position.y);
		const bands = Math.min(4, Math.ceil(riders.length / 7));
		const reach = Math.min(REACH, this.host.halfWidth(AXIS_Z) - 1.6);
		for (let b = 0; b < bands; b++) {
			// Each ring at a height of its own, spread from low to high, so a full sea doesn't heap up.
			const level = HEIGHTS[0] + ((b + 0.5) / bands) * (HEIGHTS[1] - HEIGHTS[0]);
			const band = riders
				.slice(
					Math.floor((b * riders.length) / bands),
					Math.floor(((b + 1) * riders.length) / bands)
				)
				.map((creature) => ({
					creature,
					own: Math.atan2((creature.position.z - AXIS_Z) / SQUASH, creature.position.x)
				}))
				.sort((p, q) => p.own - q.own);
			const step = (Math.PI * 2) / band.length;
			// Evenly round, turned to be as near as can be to where each of them is now.
			let x = 0;
			let y = 0;
			band.forEach(({ own }, i) => {
				x += Math.cos(own - i * step);
				y += Math.sin(own - i * step);
			});
			const start = Math.atan2(y, x);
			band.forEach(({ creature }, i) => {
				const own = THREE.MathUtils.clamp(creature.position.y, HEIGHTS[0], HEIGHTS[1]);
				const height = own + (level - own) * 0.6;
				const t = (height - BOTTOM) / (TOP - BOTTOM);
				this.rides.set(creature, {
					a: start + i * step - this.turned,
					r: Math.min(reach, funnelRadius(t) + MARGIN + (i % 3) * STAGGER),
					y: height,
					phase: random() * Math.PI * 2,
					twirl: between(WIND + 0.5, UNWIND - TWIRL - 0.5),
					sign: random() < 0.5 ? -1 : 1,
					flung: false
				});
			});
		}
	}

	/** Takes every rider round, turns each once on the spot, and lets them go, dizzy, as it unwinds. */
	private carry(time: number, hold: number, unwinding: number) {
		const dizzy = time < LET_GO ? unwinding : Math.max(0, 1 - (time - LET_GO) / DIZZY);
		for (const [creature, ride] of this.rides) {
			if (creature.mode !== 'swim' || !this.host.creatures.includes(creature)) {
				this.release(creature);
				continue;
			}
			const a = ride.a + this.turned;
			const y = ride.y + Math.sin(time * 1.6 + ride.phase) * BOB;
			ring(a, ride.r, y, creature.ride.to);
			// The way the water goes there, kept mostly side on, so the children see the side they coloured.
			const along = tmp.set(-Math.sin(a), 0, Math.cos(a) * SQUASH);
			creature.ride.heading = Math.atan2(-along.z * 0.4, along.x);
			creature.ride.hold = hold;
			const k = (time - ride.twirl) / TWIRL;
			creature.ride.spin = k > 0 && k < 1 ? ease(k) * Math.PI * 2 * ride.sign : 0;
			creature.ride.dizzy = dizzy;
			if (!ride.flung && unwinding > 0.85) {
				ride.flung = true;
				const out = tmp2.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(FLING.out);
				creature.nudge(out.addScaledVector(along.normalize(), FLING.along * ride.r * RIDE));
			}
		}
	}

	private release(creature: Creature) {
		creature.ride.hold = 0;
		creature.ride.spin = 0;
		creature.ride.dizzy = 0;
		this.rides.delete(creature);
	}

	/** Draws the whirlpool `size` of the full one, turning at `pace`, with its bubbles, sand, eddies and stars. */
	private draw(dt: number, size: number, pace: number) {
		this.size = size;
		this.host.ocean.stir.value = Math.min(1, size * 1.3);
		if (size <= 0.002 && !this.eddies.length && !this.rides.size) {
			if (this.showing) this.hide();
			return;
		}
		this.look ??= new Look(this.host.effects.material);
		const look = this.look;
		look.show(this.host.scene, true);
		this.showing = true;
		this.spin += dt * STREAM * pace;
		const u = look.uniforms;
		u.uSpin.value = this.spin;
		u.uSize.value = size;
		u.uShown.value = Math.min(1, 0.15 + size * 2.5);
		u.uAmount.value = (0.65 + 0.3 * size) * Math.min(1, size * 8);
		look.bodyUniforms.uAmount.value = smooth((size - 0.3) / 0.7) * 0.7;

		const dots = look.dots;
		dots.clear();
		for (const bubble of this.bubbles) {
			bubble.a += dt * STREAM * pace * (1.6 - bubble.t);
			bubble.t += dt * bubble.climb * pace;
			// One that comes out at the top, or that the whirlpool lets go of, rises to the surface.
			const over = bubble.t > 1;
			if (over) bubble.t -= 1;
			funnel(bubble.a, over ? 1 : bubble.t, size, tmp, bubble.out);
			const shown = bubble.order < size * 1.5;
			if (bubble.shown && (over || !shown)) this.host.effects.bubbles(tmp, 1, 0.05);
			if (over) funnel(bubble.a, bubble.t, size, tmp, bubble.out);
			bubble.shown = shown;
			if (shown) dots.add(tmp, bubble.size, Kind.Bubble, Math.min(1, bubble.t * 8), BUBBLE_COLOUR);
		}
		const stirred = smooth(size / 0.45);
		if (stirred > 0)
			for (const grain of this.sand) {
				grain.a += dt * pace * (2.2 / grain.r);
				ring(grain.a, grain.r * (0.5 + 0.5 * size), grain.y, tmp);
				const flicker = 0.75 + 0.25 * Math.sin(grain.a * 3 + grain.r);
				dots.add(tmp, grain.size, Kind.Ink, stirred * 0.45 * flicker, SAND_COLOUR);
			}
		for (let i = this.eddies.length - 1; i >= 0; i--) {
			const eddy = this.eddies[i];
			eddy.age += dt;
			eddy.a += dt * 5;
			const k = eddy.age / 1.8;
			if (k >= 1) {
				this.eddies.splice(i, 1);
				continue;
			}
			for (let j = 0; j < EDDY; j++) {
				const a = eddy.a + (j / EDDY) * Math.PI * 2;
				const r = 0.15 + 0.5 * k;
				tmp
					.copy(eddy.at)
					.add(tmp2.set(r * Math.cos(a), k * 0.6 - r * Math.sin(a) * 0.3, r * Math.sin(a) * 0.5));
				dots.add(
					tmp,
					0.1 + 0.05 * (j % 3),
					Kind.Bubble,
					(1 - k) * Math.min(1, k * 10),
					BUBBLE_COLOUR
				);
			}
		}
		// Stars going round over a dizzy creature's head.
		for (const creature of this.rides.keys()) {
			const dizzy = creature.ride.dizzy;
			if (dizzy <= 0) continue;
			const r = 0.25 + creature.radius * 0.3;
			const above = 0.15 + creature.radius * 0.75;
			for (let j = 0; j < STARS; j++) {
				const a = this.host.time * 4 + (j / STARS) * Math.PI * 2;
				tmp2.set(r * Math.cos(a), above + r * 0.2 * Math.sin(a), r * Math.sin(a));
				dots.add(
					tmp.copy(creature.position).add(tmp2),
					0.36,
					Kind.Star,
					Math.min(1, dizzy * 2),
					STAR_COLOUR
				);
			}
		}
		dots.commit();
	}

	/** The whirlpool is over: everyone let go, the kelp calm, nothing of it left in the sea. */
	private finish() {
		this.bursting = false;
		for (const creature of [...this.rides.keys()]) this.release(creature);
		this.size = 0;
		this.host.ocean.stir.value = 0;
		this.hide();
	}

	private hide() {
		for (const bubble of this.bubbles) bubble.shown = false;
		this.look?.show(this.host.scene, false);
		this.showing = false;
	}

	dispose() {
		this.finish();
		this.look?.dispose();
		this.look = undefined;
	}
}
