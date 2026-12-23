// One creature in a land world: the same inflated body as in the sea, with the child's drawing as its texture,
// moved by its species' `motion`: legs that swing as it walks, a body that squashes as it hops, wings that flap, a
// tail that wags, a head that nods. Its behaviour is what every creature does (src/lib/engine/inhabitant.ts), with
// this one's ways of getting around, eating and playing.

import * as THREE from 'three';
import { bendingVertex } from '#lib/engine/glsl.ts';
import { Inhabitant, type Action, type Origin, type Surroundings } from '#lib/engine/inhabitant.ts';
import type { Shape } from '#lib/engine/mesh.ts';
import { clamp, clamp01, ease, pick, smooth } from '#lib/maths.ts';
import {
	boing,
	boings,
	buzz,
	growl,
	jig,
	knock,
	liftOff,
	magic,
	pop,
	pounce,
	quake,
	stampede,
	swoop,
	twinkle,
	whee,
	whirl
} from '#lib/media/sound.ts';
import type { Pt } from '#lib/paper/art.ts';
import { nextPlay } from '#lib/worlds/plays.ts';
import type { LandSpecies, Reaction } from '#lib/worlds/types.ts';
import { HEARTS, Kind, type Morsel, type Particles } from './particles.ts';

const vertexShader = bendingVertex(/* glsl */ `
uniform float uInflate;
uniform vec2 uCentre;
uniform float uFeet;
uniform float uSquash;
uniform float uFront;
uniform float uLegs;
uniform float uStep;
uniform float uStride;
uniform vec3 uWings;
uniform float uFlap;
uniform vec3 uWing;
uniform vec3 uTail;
uniform float uWag;
uniform float uWagAmp;
uniform float uStretch;
uniform vec3 uHead;
uniform float uNod;
uniform vec2 uTuck;

vec3 deform(vec3 p) {
	vec3 o = p;
	p.z *= uInflate;
	// Legs: below the leg line, the front and back halves (or, seen from the front, left and right) step in turn,
	// more towards the feet.
	if (uLegs > -9.0) {
		float k = clamp((uLegs - p.y) / max(0.001, uLegs - uFeet), 0.0, 1.0);
		// Softly across the middle, so a part that straddles it bends instead of tearing.
		float side = smoothstep(uCentre.x - 0.03, uCentre.x + 0.03, p.x) * 2.0 - 1.0;
		float swing = sin(uStep + side * 1.5708);
		p.x += mix(swing * uStride * k, 0.0, uFront);
		p.y += max(0.0, mix(-swing, swing * side, uFront)) * uStride * 0.6 * k;
	}
	// Wings seen from the front: beyond each root, the wing turns up and down around it.
	if (uWings.z > 0.5) {
		if (p.x < uWings.x) p = rotateZ(p, vec2(uWings.x, uCentre.y), -uFlap * smoothstep(0.0, 0.05, uWings.x - p.x));
		if (p.x > uWings.y) p = rotateZ(p, vec2(uWings.y, uCentre.y), uFlap * smoothstep(0.0, 0.05, p.x - uWings.y));
		p.z += abs(sin(uFlap)) * 0.06 * smoothstep(0.0, 0.2, abs(p.x - uCentre.x) - (uWings.y - uWings.x) * 0.5);
	}
	// A wing seen from the side: the part above its root turns around it.
	if (uWing.z > 0.5) {
		float w = smoothstep(uWing.y - 0.02, uWing.y + 0.06, p.y) * (1.0 - smoothstep(0.25, 0.45, abs(p.x - uWing.x)));
		p = rotateZ(p, uWing.xy, uFlap * w);
	}
	// A tail: beyond its root, away from the head, it wags, more towards its tip.
	if (uTail.z > 0.0) {
		float k = clamp((uTail.x - p.x) / uTail.z, 0.0, 1.0);
		// Legs below the leg line stay out of it.
		if (uLegs > -9.0) k *= smoothstep(uLegs - 0.03, uLegs + 0.03, p.y);
		p = rotateZ(p, uTail.xy, sin(uWag) * 0.35 * uWagAmp * k * k);
		// A rocket's flame roars out longer, and fuller towards its tip.
		if (uStretch > 0.0) {
			p.x -= max(0.0, uTail.x - o.x) * uStretch;
			p.y = uTail.y + (p.y - uTail.y) * (1.0 + uStretch * 0.35 * k);
		}
	}
	// A head: beyond the neck, towards the head, it nods.
	if (uHead.z > 0.0) {
		float k = clamp((p.x - uHead.x) / uHead.z, 0.0, 1.0);
		if (uLegs > -9.0) k *= smoothstep(uLegs - 0.03, uLegs + 0.03, p.y);
		p = rotateZ(p, uHead.xy, uNod * k);
	}
	// Into its shell (x for the legs and the tail, y for the head): beyond the leg line, the neck and the tail's
	// root, a part draws in to where it joins the body and thins to nothing, so only the shell is left.
	if (uTuck.x + uTuck.y > 0.0) {
		float above = uLegs > -9.0 ? smoothstep(uLegs - 0.015, uLegs + 0.015, o.y) : 1.0;
		if (uLegs > -9.0) {
			float t = uTuck.x * (1.0 - above);
			p.y = mix(p.y, uLegs, t);
			p.z *= 1.0 - t;
		}
		if (uHead.z > 0.0) {
			float t = uTuck.y * smoothstep(0.0, 0.02, o.x - uHead.x) * above;
			p.x = mix(p.x, uHead.x, t);
			p.z *= 1.0 - t;
		}
		if (uTail.z > 0.0) {
			float t = uTuck.x * smoothstep(0.0, 0.02, uTail.x - o.x) * above;
			p.x = mix(p.x, uTail.x, t);
			p.z *= 1.0 - t;
		}
	}
	// Squash and stretch about the feet, as it lands from a hop or gets ready for one.
	p.y = uFeet + (p.y - uFeet) * (1.0 - uSquash);
	p.x = uCentre.x + (p.x - uCentre.x) * (1.0 + uSquash * 0.6);
	return p;
}
`);

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uGlow;
uniform vec3 uSun;
uniform vec3 uSunColour;
uniform vec3 uAmbient;
uniform vec3 uFog;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;

void main() {
	vec3 albedo = texture2D(uMap, vUv).rgb;
	vec3 n = normalize(vNormal);
	vec3 view = normalize(cameraPosition - vWorld);
	if (dot(n, view) < 0.0 && !gl_FrontFacing) n = -n;
	// Soft light, so the child's colours stay bright.
	float diffuse = clamp(dot(n, normalize(uSun)) * 0.5 + 0.5, 0.0, 1.0);
	vec3 lit = albedo * (uAmbient + uSunColour * diffuse * 0.5);
	float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
	lit += uSunColour * rim * 0.22;
	lit += albedo * uGlow * 0.9 + vec3(1.0, 0.95, 0.7) * uGlow * rim;
	float fog = smoothstep(16.0, 40.0, length(vWorld - cameraPosition));
	gl_FragColor = vec4(mix(lit, uFog, fog * 0.85), 1.0);
	#include <colorspace_fragment>
}
`;

/** What a creature needs to know about the world around it. */
export interface Field extends Surroundings {
	/** The ground's height, or none in space. */
	ground: number | undefined;
	/** Where paddlers swim: the water's depths, from and to, on the ground. */
	water: [number, number] | undefined;
	creatures: Critter[];
	food: Morsel[];
	particles: Particles;
	eat(food: Morsel): void;
	/** A creature was touched and plays: the world shows it (a burst, a sound). */
	played(critter: Critter, reaction: Reaction): void;
	/** What the world bursts with where something happens: snow, leaves, sparkles, a ring on the water, or dust. */
	burst(at: THREE.Vector3, count: number): void;
	/** Shakes the world a little, as a roar does, for about as many seconds as `amount`. */
	tremble(amount: number): void;
}

/** The depths creatures keep to, from the back to the front. */
export const DEPTH: [number, number] = [-5.5, 2.5];
/** The air's heights, for flyers, above the ground; and space's, for floaters. */
const AIR: [number, number] = [-0.6, 3.6];
const SPACE: [number, number] = [-3.4, 3.4];

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const want = new THREE.Vector3();
const spot = new THREE.Vector3();

type Playing = Action<Reaction>;

/** The part of a mosquito's buzz spent looping the loop; it hovers and blows its kiss after. */
const LOOPING = 0.7;
/** A rocket's launch: its engine roars until IGNITION, and it flies its loop until LANDED (seconds). */
const IGNITION = 0.6;
const LANDED = 2.4;
/** A fox's pounce: crouched until LEAP, in the air until DIVE, nose in the ground until UP (seconds). */
const LEAP = 0.55;
const DIVE = 1.15;
const UP = 1.95;
/** A triceratops' charge: pawing the ground until CHARGE, running until SKID (seconds). */
const CHARGE = 0.8;
const SKID = 2.2;
/** A penguin's slide: tipped over by SLIDE, sliding until STAND (seconds). */
const SLIDE = 0.35;
const STAND = 2.0;
/** Soaring: crouched until TAKE_OFF, in the sky until TOUCH_DOWN (seconds). */
const TAKE_OFF = 0.35;
const TOUCH_DOWN = 2.7;
/** Bouncing: HOPS hops of HOP seconds each, each higher than the last. */
const HOPS = 4;
const HOP = 0.6;
/** Dancing: a beat every BEAT seconds. */
const BEAT = 0.4;
/** A T-rex's quake: its stomps, and its roar (seconds). */
const STOMPS = [0.35, 1.0, 1.65];
const ROAR = 2.2;

/** The colours of the sparkles a surprise leaves behind. */
const SPARKLES = ['#fff6b0', '#ffffff', '#ffd6f5', '#9fe8ff'];

/** How long each play lasts, in seconds. */
const LENGTHS: Record<Reaction, number> = {
	jump: 1.0,
	spin: 1.1,
	flip: 1.2,
	roll: 1.6,
	wiggle: 0.9,
	grow: 1.2,
	dash: 1.4,
	glow: 2.4,
	roar: 1.6,
	hide: 3.4,
	buzz: 2.6,
	launch: 3.0,
	slide: 2.6,
	pounce: 2.8,
	charge: 3.0,
	soar: 3.2,
	loop: 2.4,
	bounce: HOPS * HOP + 0.4,
	twirl: 2.8,
	dance: BEAT * 8,
	quake: 3.4,
	shine: 2.6
};

/** The sound of each play, in time with it; growing is silent. */
export const SOUNDS: Record<Reaction, (() => void) | undefined> = {
	jump: boing,
	flip: boing,
	roll: boing,
	spin: pop,
	wiggle: pop,
	dash: pop,
	glow: pop,
	grow: undefined,
	roar: growl,
	hide: knock,
	buzz: () => buzz(LENGTHS.buzz * LOOPING),
	launch: liftOff,
	slide: whee,
	pounce: () => pounce(LEAP, DIVE, UP),
	charge: () => stampede(CHARGE, SKID),
	soar: magic,
	loop: swoop,
	bounce: () => boings(HOPS, HOP),
	twirl: whirl,
	dance: () => jig(BEAT),
	quake: () => quake(STOMPS, ROAR),
	shine: twinkle
};

/** One soft disc for every shadow, scaled to each creature. */
const shadowGeometry = new THREE.CircleGeometry(1, 24);

/**
 * The light in a world, which all its creatures share and the world darkens for them all at once (stage.ts: `shade`):
 * where the sun is, its colour, the light all around, and the colour far things fade into.
 */
export type Light = {
	uSun: { value: THREE.Vector3 };
	uSunColour: { value: THREE.Color };
	uAmbient: { value: THREE.Color };
	uFog: { value: THREE.Color };
};

function critterMaterial(species: LandSpecies, shape: Shape, map: THREE.Texture, light: Light) {
	const { legs, wings, wing, tail, head } = species.motion;
	const { toLocal } = shape;
	const [minX, minY, maxX, maxY] = shape.box;
	/** Where a part joins the body, and how far it reaches from there: to the edge of the drawing. */
	const part = (root: Pt | undefined, edge: number) => {
		if (!root) return new THREE.Vector3();
		const [x, y] = toLocal(...root);
		return new THREE.Vector3(x, y, Math.max(0.05, Math.abs(edge - x)));
	};
	return new THREE.ShaderMaterial({
		vertexShader,
		fragmentShader,
		uniforms: {
			uMap: { value: map },
			uInflate: { value: 1 },
			uCentre: { value: new THREE.Vector2((minX + maxX) / 2, (minY + maxY) / 2) },
			uFeet: { value: minY },
			uSquash: { value: 0 },
			uFront: { value: species.view === 'front' ? 1 : 0 },
			uLegs: { value: legs === undefined ? -99 : toLocal(0, legs)[1] },
			uStep: { value: 0 },
			uStride: { value: 0 },
			uWings: {
				value: wings
					? new THREE.Vector3(toLocal(wings[0], 0)[0], toLocal(wings[1], 0)[0], 1)
					: new THREE.Vector3()
			},
			uFlap: { value: 0 },
			uWing: { value: wing ? new THREE.Vector3(...toLocal(...wing), 1) : new THREE.Vector3() },
			// A drawing faces right, so its tail is on the left.
			uTail: { value: part(tail, minX) },
			uWag: { value: 0 },
			uWagAmp: { value: 1 },
			uStretch: { value: 0 },
			uHead: { value: part(head, maxX) },
			uNod: { value: 0 },
			uTuck: { value: new THREE.Vector2() },
			uGlow: { value: 0 },
			...light
		}
	});
}

export class Critter extends Inhabitant<Field, LandSpecies, Reaction> {
	/** A soft shadow on the ground under it, so it stands on the ground rather than floating over it. */
	private readonly shadow = new THREE.Mesh(
		shadowGeometry,
		new THREE.MeshBasicMaterial({
			color: '#1b2a3a',
			transparent: true,
			opacity: 0.2,
			depthWrite: false
		})
	);
	protected readonly stage = 0.6;
	protected readonly roam: [number, number] = [5, 13];
	private roll = 0;
	private spin = 0;
	/** How far a play lifts its body off where it stands. */
	private bounce = 0;
	/** In its body's own units, where its longer side is 1: its feet's height, how long its legs are, and its size. */
	private readonly feet: number;
	private readonly legs: number;
	private readonly height: number;
	/** Half its width. */
	private readonly width: number;
	/** A hop in the air: where it started and where it lands, and how far along it is. */
	private hop: { from: THREE.Vector3; to: THREE.Vector3; time: number; length: number } | undefined;
	private rest = Math.random();
	private stepClock = Math.random() * 6;
	private flapClock = Math.random() * 6;
	/** Counts towards the next puff of dust, snow or fire. */
	private puff = 0;

	constructor(
		field: Field,
		species: LandSpecies,
		shape: Shape,
		texture: THREE.Texture,
		light: Light,
		options: Origin
	) {
		super(field, species, shape, texture, critterMaterial(species, shape, texture, light), options);
		this.group.rotation.order = 'YXZ';
		this.shadow.rotation.x = -Math.PI / 2;
		this.shadow.renderOrder = 1;
		this.shadow.visible = false;
		const [minX, minY, maxX, maxY] = shape.box;
		const { legs } = species.motion;
		this.feet = minY;
		this.legs = legs === undefined ? 0 : shape.toLocal(0, legs)[1] - minY;
		this.height = maxY - minY;
		this.width = (maxX - minX) / 2;
	}

	get way() {
		return this.species.motion.way;
	}

	/** Whether it lives in the air (or space) rather than on the ground or the water. */
	get airborne() {
		return this.way === 'fly' || this.way === 'float';
	}

	/** The heights it keeps to in the air. */
	private get band() {
		return this.way === 'fly' ? AIR : SPACE;
	}

	/** Its height in the world, at its size. */
	private get tall() {
		return this.height * this.scale;
	}

	/** How high its middle stands above the ground, at its size. */
	private standing() {
		return -this.feet * this.scale;
	}

	private groundY() {
		return (this.world.ground ?? 0) + this.standing();
	}

	/** Where it stands now: on the ground, or lower in the water, a paddler a quarter under it, and others wading. */
	private floorY() {
		const ground = this.groundY();
		const { water } = this.world;
		if (this.way === 'paddle') return ground - this.tall * 0.25;
		if (water && this.position.z > water[0] && this.position.z < water[1])
			return ground - this.tall * 0.08;
		return ground;
	}

	override join(scene: THREE.Scene) {
		super.join(scene);
		scene.add(this.shadow);
	}

	override place(position: THREE.Vector3, heading?: number) {
		super.place(this.airborne ? position : position.clone().setY(this.groundY()), heading);
	}

	/** As every creature does; a child's jumps, too, or loops in the air, as it sets off. */
	override leave() {
		super.leave();
		if (!this.options.demo) this.start(this.airborne ? 'spin' : 'jump');
	}

	/**
	 * A finger's touch: the creature plays one of its species' everyday plays, or, now and then, its surprise, and
	 * its name shows.
	 */
	react(at: THREE.Vector3) {
		this.touched = this.world.time;
		if (this.action) return;
		this.nameTime = 4;
		const { reactions, surprise } = this.species;
		const next = nextPlay(this.plays, reactions.length);
		const reaction = next === 'surprise' ? surprise : reactions[next];
		this.play(reaction, at);
		this.world.played(this, reaction);
	}

	/** A fright from something nearby, a T-rex's stomp: a little jump, which isn't one of its plays. */
	startle() {
		if (this.mode === 'live' && !this.action) this.begin('jump', 0.8, 0.55 + Math.random() * 0.2);
	}

	/** Starts a play that lasts as long as its kind does. */
	private start(kind: Reaction, amount?: number, sign?: number) {
		return this.begin(kind, LENGTHS[kind], amount, sign);
	}

	/** Starts a play: how big and which way, and, for one that moves it, where it goes. */
	private play(reaction: Reaction, at: THREE.Vector3) {
		const amount = 0.8 + Math.random() * 0.45;
		const action = this.start(reaction, amount, Math.random() < 0.5 ? -1 : 1);
		this.puff = 0;
		const half = this.world.halfWidth(this.position.z);
		// Along the ground, or across the sky: away from the finger for a slide, the way it faces otherwise (either
		// way for a front view), and towards the middle when it's near a side.
		action.ahead = this.side ? this.nose() : action.sign;
		if (reaction === 'slide') action.ahead = Math.sign(this.position.x - at.x) || action.sign;
		if (Math.abs(this.position.x) > half * 0.5) action.ahead = -Math.sign(this.position.x);
		if (reaction === 'buzz' || reaction === 'launch' || reaction === 'loop') {
			// Loops go up, or down where there's no room above.
			const above = this.band[1] - this.position.y;
			const below = this.position.y - this.band[0];
			if (reaction === 'launch') {
				action.up = above >= below ? 1 : -1;
				action.r = clamp(Math.max(above, below) / 2 - 0.2, 0.9, 2.4);
			} else {
				const r = reaction === 'buzz' ? 0.45 + this.scale * 0.25 : 0.7 + this.scale * 0.3;
				action.up = 2 * r <= above ? 1 : 2 * r <= below ? -1 : above >= below ? 1 : -1;
				action.r = Math.max(0.5, Math.min(r, Math.max(above, below) / 2 - 0.05));
			}
			if (this.side) action.ahead = this.nose();
		}
		if (reaction === 'dash') {
			const away = tmp.copy(this.position).sub(at).setY(0);
			if (away.lengthSq() < 1e-4) away.set(Math.random() - 0.5, 0, 0);
			this.velocity.copy(away.normalize().multiplyScalar(this.cruise * 4 * action.amount));
		}
	}

	protected grown() {
		this.world.played(this, 'grow');
	}

	protected live(dt: number) {
		if (this.perform(dt)) this.keepIn();
		else if (this.way === 'fly') this.fly(dt);
		else if (this.way === 'float') this.float(dt);
		else if (this.way === 'hop') this.hopAbout(dt);
		else this.walk(dt);
	}

	/**
	 * A place it might go, at the height its way of getting around keeps to: mostly somewhere near, now and then
	 * anywhere across the screen, so creatures keep to a part of the world and wander about it.
	 */
	protected somewhere(first: boolean) {
		const z = first
			? DEPTH[0] + Math.random() * (DEPTH[1] - DEPTH[0] - 1.5)
			: clamp(this.position.z + (Math.random() - 0.5) * 3, DEPTH[0], DEPTH[1]);
		const half = Math.max(1, this.world.halfWidth(z) - this.scale * 0.6);
		const x =
			!first && Math.random() < 0.75
				? clamp(this.position.x + (Math.random() * 2 - 1) * half * 0.45, -half * 0.95, half * 0.95)
				: (Math.random() * 2 - 1) * half * 0.95;
		let y = this.groundY();
		let zz = z;
		if (this.airborne) {
			const [low, high] = this.species.zone;
			const [bottom, top] = this.band;
			y = bottom + (top - bottom) * (low + Math.random() * (high - low));
		}
		if (this.way === 'paddle' && this.world.water)
			zz = this.world.water[0] + Math.random() * (this.world.water[1] - this.world.water[0]);
		return spot.set(x, y, zz);
	}

	/** Those on the ground count for those on the ground, and those in the air for those in the air. */
	protected crowdAt(place: THREE.Vector3) {
		const air = this.airborne;
		const across = place.x / this.world.halfWidth(place.z);
		const near = (other: THREE.Vector3) => {
			const dx = (other.x / this.world.halfWidth(other.z) - across) / 0.3;
			const dv = air ? (other.y - place.y) / 1.6 : (other.z - place.z) / 2.4;
			return Math.exp(-(dx * dx + dv * dv));
		};
		let crowd = 0;
		for (const other of this.world.creatures) {
			if (other === this || other.mode === 'leave') continue;
			if (other.airborne !== air) continue;
			// One still coming in counts where it's going.
			crowd +=
				other.mode === 'enter' ? 2 * near(other.target) : near(other.position) + near(other.target);
		}
		return crowd;
	}

	/**
	 * The nearest food it can reach, if there is any: on the ground for walkers, anywhere for flyers. On its way home
	 * it eats no more.
	 */
	private nearestFood(range: number) {
		if (this.mode !== 'live') return undefined;
		let best: Morsel | undefined;
		let bestDistance = range;
		for (const food of this.world.food) {
			if (food.eaten) continue;
			if (!this.airborne && !food.landed) continue;
			const distance = food.position.distanceTo(this.position);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = food;
			}
		}
		return best;
	}

	private tryEat(food: Morsel | undefined) {
		if (!food) return;
		const mouth = this.mouthWorld(tmp2);
		const reach = 0.35 + this.scale * 0.2;
		const close = this.airborne
			? food.position.distanceTo(mouth) < reach
			: Math.hypot(food.position.x - mouth.x, food.position.z - this.position.z) < reach;
		if (close) {
			this.world.eat(food);
			this.eatTime = 0;
		}
	}

	/** Turns to face where it's going: a side view shows its side, turning round through facing the children. */
	private face(dt: number, dx: number) {
		if (!this.side) {
			this.yaw += (Math.sin(this.age * 0.5 + this.phase) * 0.25 - this.yaw) * Math.min(1, dt * 2);
			return;
		}
		if (Math.abs(dx) >= 0.05) this.turnTo(dt, dx, 4);
	}

	private walk(dt: number) {
		this.targetTime -= dt;
		if (
			this.targetTime <= 0 ||
			Math.hypot(this.position.x - this.target.x, this.position.z - this.target.z) < 0.5
		)
			this.pickTarget();
		const food = this.nearestFood(6);
		want
			.copy(food?.position ?? this.target)
			.sub(this.position)
			.setY(0);
		const distance = want.length();
		want.normalize();
		this.apart(want);
		const leaving = this.mode === 'leave';
		const resting = !food && !leaving && this.rest > 0;
		// Drawn into its shell, it stops where it is.
		const hiding = this.action?.kind === 'hide';
		this.rest -= dt;
		if (this.rest < -6 - Math.random() * 6) this.rest = 1 + Math.random() * 2;
		const speed =
			resting || hiding
				? 0
				: this.cruise * (food || leaving ? 1.4 : 1) * Math.min(1, distance / 0.6);
		if (this.action?.kind !== 'dash')
			this.velocity.lerp(want.multiplyScalar(speed), Math.min(1, dt * (hiding ? 12 : 3)));
		this.position.addScaledVector(this.velocity, dt).addScaledVector(this.push.setY(0), dt);
		this.keepIn();
		// A paddler sits low in the water, which hides its feet.
		this.position.y = this.floorY();
		this.face(dt, this.velocity.x);
		this.tryEat(food);
		this.stepClock +=
			dt *
			this.species.motion.rate *
			Math.PI *
			2 *
			clamp(this.velocity.length() / this.cruise, 0, 2);
	}

	private hopAbout(dt: number) {
		this.targetTime -= dt;
		if (this.targetTime <= 0) this.pickTarget();
		if (this.hop) {
			this.hop.time += dt;
			const k = Math.min(1, this.hop.time / this.hop.length);
			this.position.lerpVectors(this.hop.from, this.hop.to, k);
			this.position.y = this.floorY() + Math.sin(k * Math.PI) * (0.6 + this.scale * 0.35);
			if (k >= 1) {
				this.hop = undefined;
				this.rest = 0.25 + Math.random() * 0.9;
				this.stepClock = 0;
			}
		} else {
			this.position.y = this.floorY();
			this.rest -= dt;
			if (this.rest <= 0) {
				const food = this.nearestFood(6);
				const goal = tmp
					.copy(food?.position ?? this.target)
					.sub(this.position)
					.setY(0);
				const length = Math.min(goal.length(), 0.9 + this.cruise * 0.9);
				if (length > 0.15) {
					goal.normalize();
					this.apart(goal);
					const to = this.position.clone().addScaledVector(goal.normalize(), length);
					// A quicker creature hops more often and more briskly.
					const time = clamp(0.8 / this.species.motion.rate, 0.35, 0.9);
					this.hop = { from: this.position.clone(), to, time: 0, length: time };
					this.face(1, goal.x);
				} else this.rest = 0.5;
				this.tryEat(food);
			}
		}
		this.position.addScaledVector(this.push.setY(0), dt);
		this.keepIn();
		if (this.mode === 'leave')
			this.target.x = Math.sign(this.position.x || 1) * (this.world.halfWidth(this.position.z) + 6);
	}

	private fly(dt: number) {
		this.targetTime -= dt;
		if (this.targetTime <= 0 || this.position.distanceTo(this.target) < 0.8) this.pickTarget();
		const food = this.nearestFood(5);
		want
			.copy(food?.position ?? this.target)
			.sub(this.position)
			.normalize();
		this.apart(want);
		const speed = this.cruise * (food ? 1.3 : 1);
		if (this.action?.kind !== 'dash')
			this.velocity.lerp(want.multiplyScalar(speed), Math.min(1, dt * 1.2));
		this.position.addScaledVector(this.velocity, dt).addScaledVector(this.push, dt);
		this.position.y += Math.sin(this.flapClock) * 0.12 * dt * this.species.motion.rate;
		this.keepIn();
		if (this.world.ground !== undefined)
			this.position.y = Math.max(this.position.y, this.world.ground + 0.6 + this.standing());
		this.face(dt, this.velocity.x);
		this.roll += (clamp(-this.velocity.y * 0.25, -0.35, 0.35) - this.roll) * Math.min(1, dt * 2);
		this.tryEat(food);
	}

	/**
	 * A touch's play that moves the creature itself, frame by frame: true while it does, so its usual way of
	 * getting around waits.
	 */
	private perform(dt: number) {
		const action = this.action;
		if (!action || this.mode !== 'live') return false;
		const t = action.time;
		switch (action.kind) {
			case 'buzz': {
				const end = action.length * LOOPING;
				if (t < end) {
					// Touched while turning round, it finishes the turn as it loops.
					this.turnTo(dt, action.ahead, 8);
					this.loopTheLoop(action, ease(t / end) * 2);
					this.position.y += Math.sin(this.age * 37) * 0.03;
					return true;
				}
				if (t - dt < end) this.kiss();
				return false;
			}
			case 'launch':
				return this.launch(dt, action);
			case 'slide':
				return this.slide(dt, action);
			case 'pounce':
				return this.pounce(dt, action);
			case 'charge':
				return this.charge(dt, action);
			case 'loop':
				return this.loopAbout(dt, action);
			case 'soar':
				return this.soar(dt, action);
			case 'bounce':
				return this.bounceAbout(dt, action);
			case 'dance':
				return this.dance(dt, action);
			case 'twirl':
			case 'quake':
			case 'shine':
				return this.inPlace(dt, action);
			default:
				return false;
		}
	}

	/** A mosquito's kiss, back where its loops began: a big heart from its nose, floating up, and little ones. */
	private kiss() {
		const nose = this.mouthWorld(tmp2);
		this.world.particles.add(Kind.Heart, nose, '#ff5fa8', {
			velocity: tmp.set(0, 0.9, 0.2),
			size: 1.1,
			grow: 0.5,
			life: 1.8,
			drag: 0.6
		});
		this.world.particles.burst(Kind.Heart, nose, HEARTS, 5, { size: 0.45, speed: 1.2 });
	}

	/** Counts towards the next puff at `rate` a second, and says how many are due now. */
	private puffs(dt: number, rate: number) {
		this.puff += rate * dt;
		const due = Math.floor(this.puff);
		this.puff -= due;
		return due;
	}

	/**
	 * A rocket's launch: its engine roars and shakes it where it is, then it blasts off round a big loop with fire
	 * and smoke behind it, and coasts on.
	 */
	private launch(dt: number, action: Playing) {
		const t = action.time;
		if (t >= LANDED) {
			if (t - dt < LANDED) this.velocity.set(action.ahead * this.cruise, 0, 0);
			return false;
		}
		this.turnTo(dt, action.ahead, 8);
		if (t < IGNITION) {
			this.position
				.copy(action.from)
				.add(tmp.set((Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1, 0));
			this.velocity.set(0, 0, 0);
			this.looped = 0;
		} else this.loopTheLoop(action, ease((t - IGNITION) / (LANDED - IGNITION)));
		// Fire from the flame's tip, backwards, and smoke that stays behind.
		const tail = this.material.uniforms.uTail.value as THREE.Vector3;
		if (tail.z > 0) {
			const stretch = this.material.uniforms.uStretch.value as number;
			const tip = this.group.localToWorld(
				tmp.set(tail.x - tail.z * (1 + stretch) * 0.85, tail.y, 0)
			);
			const back = tmp2.copy(tip).sub(this.group.position).normalize();
			for (let i = this.puffs(dt, t < IGNITION ? 70 : 140); i > 0; i--) {
				// Mostly flame, soft and shrinking as it cools; now and then a spark, or smoke that stays behind.
				const roll = Math.random();
				const kind = roll < 0.7 ? 'flame' : roll < 0.85 ? 'spark' : 'smoke';
				const spread = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0);
				const velocity = back
					.clone()
					.multiplyScalar({ flame: 3, spark: 4, smoke: 0.7 }[kind] + Math.random() * 1.5)
					.addScaledVector(spread, kind === 'spark' ? 2.5 : 0.8);
				if (kind === 'flame')
					this.world.particles.add(
						Kind.Puff,
						tip,
						pick(['#fff3b0', '#ffd23f', '#ff9a1f', '#ff5a1f']),
						{
							velocity,
							size: 0.55 + Math.random() * 0.45,
							grow: -0.75,
							life: 0.3 + Math.random() * 0.2,
							drag: 1.2
						}
					);
				else if (kind === 'spark')
					this.world.particles.add(Kind.Ember, tip, '#ffe27a', {
						velocity,
						size: 0.25,
						life: 0.6,
						drag: 1.2
					});
				else
					this.world.particles.add(Kind.Puff, tip, '#d8d2ec', {
						velocity,
						size: 0.5,
						grow: 1.6,
						life: 1.1,
						drag: 1.6
					});
			}
		}
		return true;
	}

	/** Where it stays during a play: on the ground, or, in the air, where the play began. */
	private restY(action: Playing) {
		return this.airborne ? action.from.y : this.floorY();
	}

	/** Sparkles left behind as it goes, `rate` a second: a trail of magic. */
	private trail(dt: number, rate: number) {
		for (let i = this.puffs(dt, rate); i > 0; i--)
			this.world.particles.add(
				Kind.Sparkle,
				tmp
					.copy(this.position)
					.add(
						tmp2.set(
							(Math.random() - 0.5) * 0.5 * this.scale,
							(Math.random() - 0.5) * 0.4 * this.scale,
							0
						)
					),
				pick(SPARKLES),
				{
					velocity: tmp2.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.2) * 0.4, 0),
					size: 0.25 + Math.random() * 0.25,
					life: 0.9,
					drag: 1
				}
			);
	}

	/** A loop-the-loop, nose first for a side view and cartwheeling for a front one, with sparkles behind. */
	private loopAbout(dt: number, action: Playing) {
		const t = action.time;
		const end = action.length * 0.8;
		if (t >= end) {
			if (t - dt < end)
				this.world.particles.burst(Kind.Sparkle, this.position, SPARKLES, 14, {
					size: 0.35,
					speed: 2
				});
			return false;
		}
		this.turnTo(dt, action.ahead, 8);
		this.loopTheLoop(action, ease(t / end));
		this.trail(dt, 40);
		return true;
	}

	/** Up into the sky at a run, like Santa's reindeer, in a big arc with sparkles behind, and down far off. */
	private soar(dt: number, action: Playing) {
		const { time: t, ahead } = action;
		this.velocity.set(0, 0, 0);
		const floor = this.floorY();
		if (t < TAKE_OFF) {
			this.turnTo(dt, ahead, 8);
			this.position.y = floor;
			return true;
		}
		const half = this.world.halfWidth(this.position.z) - this.scale * 0.6;
		const to = clamp(action.from.x + ahead * (4 + this.scale), -half, half);
		if (t < TOUCH_DOWN) {
			const k = (t - TAKE_OFF) / (TOUCH_DOWN - TAKE_OFF);
			const high = Math.max(1, Math.min(2.8 + this.scale * 0.3, AIR[1] - floor - this.tall * 0.5));
			this.position.x = action.from.x + (to - action.from.x) * smooth(k);
			this.position.y = floor + Math.sin(k * Math.PI) * (high + Math.sin(k * Math.PI * 3) * 0.2);
			// Its legs run on the air.
			this.stepClock += dt * Math.PI * 2 * 2.2;
			this.velocity.set(ahead * this.cruise, 0, 0);
			this.trail(dt, 45);
			return true;
		}
		this.position.set(to, floor, this.position.z);
		if (t - dt < TOUCH_DOWN)
			this.world.burst(tmp.set(to, this.world.ground ?? floor, this.position.z), 12);
		return true;
	}

	/** Hops that go higher and higher, a little way on each time, squashing as it lands. */
	private bounceAbout(dt: number, action: Playing) {
		const { time: t, ahead } = action;
		this.velocity.set(0, 0, 0);
		this.turnTo(dt, ahead, 8);
		const floor = this.restY(action);
		const end = HOPS * HOP;
		const hop = Math.min(HOPS - 1, Math.floor(t / HOP));
		const k = t < end ? (t - hop * HOP) / HOP : 1;
		const half = this.world.halfWidth(this.position.z) - this.scale * 0.6;
		this.position.x = clamp(
			action.from.x + ahead * 0.5 * (hop + k) * (0.8 + this.scale * 0.2),
			-half,
			half
		);
		const height = (0.5 + 0.55 * hop) * (0.8 + this.scale * 0.25);
		this.position.y = floor + (t < end ? Math.sin(k * Math.PI) * height : 0);
		if (Math.floor(t / HOP) !== Math.floor((t - dt) / HOP) && t <= end + dt)
			this.world.burst(
				tmp.set(this.position.x, this.world.ground ?? floor, this.position.z),
				4 + hop * 3
			);
		return true;
	}

	/** A little dance on the spot: a hop and a lean to one side on every beat, then the other, and a spin to end. */
	private dance(dt: number, action: Playing) {
		const t = action.time;
		this.velocity.set(0, 0, 0);
		this.position.x = action.from.x + Math.sin((t / BEAT) * Math.PI) * 0.35;
		this.position.y = this.restY(action);
		if (Math.floor(t / BEAT) !== Math.floor((t - dt) / BEAT)) {
			const top = tmp.copy(this.position).setY(this.position.y + this.tall * 0.6);
			this.world.particles.burst(Kind.Sparkle, top, SPARKLES, 3, { size: 0.3, speed: 1 });
		}
		if (t >= action.length - BEAT && t - dt < action.length - BEAT)
			this.world.particles.burst(Kind.Heart, this.position, HEARTS, 8, {
				size: 0.4,
				speed: 1.2
			});
		return true;
	}

	/**
	 * A surprise on the spot. A twirl, with the world's own snow, leaves or sparkles swirling round; a quake, whose
	 * stomps shake the world and make every creature near jump; or a shine, with stars bursting out.
	 */
	private inPlace(dt: number, action: Playing) {
		const t = action.time;
		const now = (moment: number) => t >= moment && t - dt < moment;
		this.velocity.set(0, 0, 0);
		this.position.y = this.restY(action);
		if (action.kind === 'twirl' && t < 2.0) {
			for (let i = this.puffs(dt, 16); i > 0; i--) {
				const angle = t * 14 + Math.random();
				const r = this.scale * 0.7;
				this.world.burst(
					tmp.set(
						this.position.x + Math.cos(angle) * r,
						this.position.y + (Math.random() - 0.3) * this.tall,
						this.position.z + Math.sin(angle) * r * 0.5
					),
					1
				);
			}
		}
		if (action.kind === 'quake') {
			for (const stomp of STOMPS) {
				if (!now(stomp)) continue;
				this.world.tremble(0.7);
				this.world.burst(
					tmp.set(this.position.x, this.world.ground ?? this.position.y, this.position.z),
					18
				);
				for (const other of this.world.creatures)
					if (other !== this && other.position.distanceTo(this.position) < 9) other.startle();
			}
			if (now(ROAR)) this.world.tremble(1);
		}
		if (action.kind === 'shine' && (now(0.25) || now(1.3)))
			this.world.particles.burst(Kind.Sparkle, this.position, SPARKLES, 22, {
				size: 0.45,
				speed: 3
			});
		return true;
	}

	/** A penguin's belly slide: it tips over head first, slides across the snow, and gets up again. */
	private slide(dt: number, action: Playing) {
		const { time: t, ahead } = action;
		this.velocity.set(0, 0, 0);
		this.position.y = this.floorY();
		if (t > SLIDE && t < STAND) {
			const k = (t - SLIDE) / (STAND - SLIDE);
			const speed = 7 * (1 - k) * (1 - k);
			this.position.x += ahead * speed * dt;
			// Snow sprays up behind it.
			for (let i = this.puffs(dt, speed * 7); i > 0; i--) {
				const behind = this.side ? this.width : this.height * 0.45;
				const at = tmp.set(
					this.position.x - ahead * behind * this.scale,
					(this.world.ground ?? this.position.y) + 0.1,
					this.position.z
				);
				this.world.particles.add(Kind.Puff, at, '#ffffff', {
					velocity: tmp2.set(
						-ahead * (0.4 + Math.random()),
						0.8 + Math.random(),
						(Math.random() - 0.5) * 0.6
					),
					size: 0.3 + Math.random() * 0.2,
					grow: 0.8,
					life: 0.7,
					gravity: 1.4,
					drag: 1.5
				});
			}
		}
		return true;
	}

	/**
	 * A fox's pounce: it crouches with its eyes on the ground, leaps high, dives nose first into the ground, wags
	 * its tail there, and pops out again.
	 */
	private pounce(dt: number, action: Playing) {
		const { time: t, ahead } = action;
		this.velocity.set(0, 0, 0);
		const floor = this.floorY();
		if (t < LEAP) {
			this.turnTo(dt, ahead, 8);
			this.position.y = floor;
			return true;
		}
		const from = action.from.x;
		const half = this.world.halfWidth(this.position.z) - this.scale * 0.4;
		const to = clamp(from + ahead * (1.6 + this.scale * 0.5), -half, half);
		if (t < DIVE) {
			const k = (t - LEAP) / (DIVE - LEAP);
			this.position.x = from + (to - from) * k;
			this.position.y = floor + Math.sin(k * Math.PI) * (1.4 + this.scale * 0.3);
			return true;
		}
		this.position.x = to;
		// Nose in the ground, a little deeper as it digs, and out again.
		const sink = t < UP ? Math.min(1, (t - DIVE) / 0.2) : 1 - ease(Math.min(1, (t - UP) / 0.35));
		this.position.y = floor - sink * this.tall * 0.12;
		if (t - dt < DIVE) {
			this.world.burst(
				tmp.set(
					to + ahead * this.width * this.scale * 0.6,
					this.world.ground ?? floor,
					this.position.z
				),
				16
			);
		}
		return true;
	}

	/** A triceratops' charge: it paws the ground and snorts, charges head down, and skids to a stop. */
	private charge(dt: number, action: Playing) {
		const { time: t, ahead } = action;
		this.position.y = this.floorY();
		let speed = 0;
		if (t < CHARGE) {
			this.turnTo(dt, ahead, 6);
			this.stepClock += dt * Math.PI * 2 * 2.4;
		} else {
			speed =
				this.cruise *
				7 *
				(t < SKID ? Math.min(1, (t - CHARGE) / 0.3) : Math.max(0, 1 - (t - SKID) / 0.45));
			this.position.x += ahead * speed * dt;
			const half = this.world.halfWidth(this.position.z) - this.scale * 0.4;
			// At the side of the world it stops short.
			if (Math.abs(this.position.x) > half && t < SKID) action.time = SKID;
			this.stepClock +=
				dt * this.species.motion.rate * Math.PI * 2 * (1 + speed / this.cruise) * 0.6;
			if (t < SKID) this.world.tremble(0.2);
			if (t >= SKID && t - dt < SKID)
				this.world.burst(
					tmp.set(
						this.position.x + ahead * this.width * this.scale * 0.5,
						this.world.ground ?? 0,
						this.position.z
					),
					14
				);
		}
		this.velocity.set(ahead * speed, 0, 0);
		// Dust from its feet: a little as it paws, a lot as it runs.
		for (let i = this.puffs(dt, t < CHARGE ? 8 : speed * 5); i > 0; i--) {
			const at = tmp.set(
				this.position.x - ahead * this.width * this.scale * (0.3 + Math.random() * 0.5),
				(this.world.ground ?? this.position.y) + 0.1,
				this.position.z + (Math.random() - 0.5) * 0.4
			);
			this.world.particles.add(Kind.Puff, at, Math.random() < 0.5 ? '#c8a879' : '#a88a5f', {
				velocity: tmp2.set(
					-ahead * (0.3 + Math.random() * 0.8),
					0.5 + Math.random() * 0.8,
					(Math.random() - 0.5) * 0.4
				),
				size: 0.4 + Math.random() * 0.3,
				grow: 1.2,
				life: 0.9,
				gravity: 0.3,
				drag: 1.4
			});
		}
		return true;
	}

	private float(dt: number) {
		this.targetTime -= dt;
		if (this.targetTime <= 0 || this.position.distanceTo(this.target) < 0.8) this.pickTarget();
		const food = this.nearestFood(6);
		want
			.copy(food?.position ?? this.target)
			.sub(this.position)
			.normalize();
		this.apart(want);
		this.velocity.addScaledVector(want, dt * this.cruise * 0.6);
		this.velocity.multiplyScalar(Math.exp(-dt * 0.5));
		// A dash outruns the drift for a moment.
		if (this.action?.kind !== 'dash' && this.velocity.length() > this.cruise * 1.5)
			this.velocity.setLength(this.cruise * 1.5);
		this.position.addScaledVector(this.velocity, dt).addScaledVector(this.push, dt);
		this.keepIn();
		this.spin += dt * 0.25 * Math.sin(this.phase);
		this.face(dt, this.velocity.x);
		this.tryEat(food);
		if (this.mode === 'leave') this.velocity.x += Math.sign(this.position.x || 1) * dt * 0.8;
	}

	/** Steps aside from creatures too close, so they don't stand inside each other. */
	private apart(out: THREE.Vector3) {
		for (const other of this.world.creatures) {
			if (other === this || other.mode !== 'live') continue;
			tmp2.copy(this.position).sub(other.position);
			const distance = tmp2.length();
			const room = (this.scale + other.scale) * 0.4;
			if (distance > 1e-3 && distance < room)
				out.addScaledVector(tmp2.normalize(), (room - distance) / room);
		}
	}

	private keepIn() {
		if (this.mode === 'leave') return;
		const half = this.world.halfWidth(this.position.z) - this.scale * 0.4;
		this.position.x = clamp(this.position.x, -half, half);
		this.position.z = clamp(this.position.z, DEPTH[0], DEPTH[1]);
		if (this.way === 'paddle' && this.world.water)
			this.position.z = clamp(this.position.z, this.world.water[0], this.world.water[1]);
		if (this.airborne) this.position.y = clamp(this.position.y, ...this.band);
	}

	protected animate(dt: number) {
		const u = this.material.uniforms;
		const motion = this.species.motion;
		const moving = this.mode === 'enter' ? 0.5 : clamp(this.velocity.length() / this.cruise, 0, 2);
		u.uStep.value = this.stepClock;
		u.uStride.value =
			this.way === 'walk' || this.way === 'paddle' ? 0.06 * clamp(moving, 0, 1.2) : 0;
		// A mosquito's wings blur as it buzzes about.
		const buzzing = this.action?.kind === 'buzz' ? 2.2 : 1;
		u.uWagAmp.value = motion.wag ?? 1;
		u.uStretch.value = 0;
		this.flapClock += dt * motion.rate * Math.PI * 2 * (this.way === 'fly' ? 1 : 0.3) * buzzing;
		u.uFlap.value =
			this.way === 'fly' || motion.wings || motion.wing
				? Math.sin(this.flapClock) * (this.way === 'fly' ? 0.55 : 0.12)
				: 0;
		u.uWag.value = this.age * 5 + this.phase;
		u.uNod.value =
			this.way === 'walk'
				? Math.sin(this.stepClock * 2) * 0.05 * clamp(moving, 0, 1)
				: Math.sin(this.age * 1.1 + this.phase) * 0.03;
		// A hop squashes before it leaves the ground and as it lands.
		let squash = 0;
		if (this.way === 'hop') {
			if (this.hop) {
				const k = this.hop.time / this.hop.length;
				squash = k < 0.15 ? 0.18 * (1 - k / 0.15) : k > 0.85 ? 0.22 * ((k - 0.85) / 0.15) : -0.08;
			} else squash = this.rest < 0.15 ? 0.15 : 0;
		}
		let glow = 0;
		let extraYaw = 0;
		let extraRoll = 0;
		let bounce = 0;
		let grow = 1;
		const tuck = u.uTuck.value as THREE.Vector2;
		tuck.set(0, 0);
		if (this.action) {
			const { kind, time: t, length, amount, sign, ahead } = this.action;
			const k = t / length;
			switch (kind) {
				case 'jump':
					bounce = Math.sin(Math.min(1, k * 1.25) * Math.PI) * (0.9 + this.scale * 0.3) * amount;
					squash = k < 0.1 ? 0.2 : k > 0.75 && k < 0.9 ? 0.2 : -0.1;
					break;
				case 'spin':
					extraYaw = ease(k) * Math.PI * 2 * sign;
					bounce = Math.sin(k * Math.PI) * 0.4 * amount;
					break;
				case 'flip':
					// Forwards or backwards.
					extraRoll = ease(k) * Math.PI * 2 * -sign;
					bounce =
						Math.sin(k * Math.PI) * (1 + this.scale * 0.3) +
						Math.abs(Math.sin(extraRoll)) * Math.max(0, this.width * this.scale - this.standing());
					break;
				case 'roll':
					extraRoll = -ease(k) * Math.PI * 2;
					this.position.x += Math.cos(this.yaw) * dt * 1.2;
					// A long body turned on its end needs lifting, or it would roll through the ground.
					bounce =
						Math.abs(Math.sin(extraRoll)) * Math.max(0, this.width * this.scale - this.standing());
					break;
				case 'wiggle':
					extraRoll = Math.sin(k * Math.PI * 8) * 0.25 * (1 - k) * amount;
					break;
				case 'grow':
					grow = 1 + Math.sin(k * Math.PI) * 0.45 * amount;
					break;
				case 'hide': {
					// In at once, a while inside, the head peeping out halfway to look around, and then all out again.
					const limbs = k < 0.06 ? ease(k / 0.06) : k < 0.8 ? 1 : 1 - ease((k - 0.8) / 0.2);
					const head =
						k < 0.06
							? ease(k / 0.06)
							: k < 0.56
								? 1
								: k < 0.64
									? 1 - 0.5 * ease((k - 0.56) / 0.08)
									: k < 0.8
										? 0.5
										: 0.5 * (1 - ease((k - 0.8) / 0.2));
					tuck.set(limbs, head);
					// Without its legs, the shell comes down to the ground, and rocks a little as it lands.
					bounce = -limbs * this.legs * this.scale;
					extraRoll = t > 0.2 ? Math.sin((t - 0.2) * 16) * 0.06 * Math.exp(-(t - 0.2) * 3) : 0;
					if (k > 0.64 && k < 0.8) u.uNod.value = Math.sin((k - 0.64) * 40) * 0.12;
					break;
				}
				case 'glow':
					glow = Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k);
					break;
				case 'roar':
					grow = 1 + Math.sin(Math.min(1, k * 3) * Math.PI) * 0.18;
					extraRoll = Math.sin(k * Math.PI * 10) * 0.05 * (1 - k);
					// The head goes up as it roars.
					u.uNod.value = 0.25 * Math.sin(Math.min(1, k * 2) * Math.PI);
					break;
				case 'buzz':
					if (k < LOOPING) extraRoll = this.looped;
					break;
				case 'launch': {
					// The flame grows as the engine roars, flickers long as it flies, and dies down as it coasts.
					const flame =
						t < IGNITION
							? 0.35 * ease(t / IGNITION)
							: t < LANDED
								? 0.9
								: 0.9 * (1 - ease((t - LANDED) / (length - LANDED)));
					u.uStretch.value = flame * (1 + Math.sin(this.age * 47) * 0.12);
					u.uWag.value = this.age * 20;
					if (t < LANDED) extraRoll = this.looped;
					break;
				}
				case 'slide': {
					// Tipped over head first, flippers flapping, then up again with a hop. Lying down, it rests on its side.
					// A side view lies down on its belly instead, its legs drawn in.
					const up = clamp01((t - STAND) / 0.45);
					const lie = t < SLIDE ? ease(t / SLIDE) : 1 - ease(up);
					bounce = Math.sin(Math.min(1, t / SLIDE) * Math.PI) * 0.35;
					if (this.side) {
						tuck.set(lie, 0);
						bounce += Math.sin(up * Math.PI) * 0.4 - lie * this.legs * this.scale;
						extraRoll = -0.08 * lie;
						break;
					}
					bounce +=
						Math.sin(up * Math.PI) * 0.5 + lie * (this.width * this.scale - this.standing());
					extraRoll = (-ahead * lie * Math.PI) / 2;
					if (lie > 0.5) u.uFlap.value = Math.sin(this.age * 16) * 0.45;
					break;
				}
				case 'pounce': {
					// Crouched and wiggling, nose up as it leaps and down as it dives, in the ground with its tail
					// wagging, and up again, shaking its head.
					const pitch =
						t < LEAP
							? 0
							: t < DIVE
								? 0.35 - 1.65 * ease((t - LEAP) / (DIVE - LEAP))
								: t < UP
									? -1.3
									: -1.3 * (1 - ease(Math.min(1, (t - UP) / 0.35)));
					extraRoll = pitch;
					if (t < LEAP) {
						squash = 0.14 * Math.sin(Math.min(1, t / 0.15) * Math.PI * 0.5);
						extraRoll += Math.sin(t * 40) * 0.03;
						u.uNod.value = -0.15;
					} else if (t < UP && t > DIVE) {
						u.uWag.value = this.age * 22;
						u.uWagAmp.value = 1.8;
					} else if (t > UP + 0.35)
						extraRoll +=
							Math.sin((t - UP - 0.35) * 32) * 0.1 * Math.max(0, 1 - (t - UP - 0.35) / 0.5);
					break;
				}
				case 'charge': {
					// Head down, horns first, its legs pawing, then running; it leans back as it skids.
					u.uNod.value = -0.22 * Math.min(1, t / 0.3);
					if (t < CHARGE) u.uStride.value = 0.07;
					if (t > SKID) {
						const s = Math.min(1, (t - SKID) / 0.45);
						extraRoll = 0.14 * Math.sin(s * Math.PI);
						u.uNod.value = -0.22 * (1 - s) + Math.sin((t - SKID) * 28) * 0.1 * s * (1 - s);
					}
					break;
				}
				case 'loop':
					if (t < length * 0.8) extraRoll = this.looped;
					break;
				case 'soar': {
					// Crouched to leap, nose up as it rises and down as it comes in, running on the air; it lands softly.
					if (t < TAKE_OFF) squash = 0.16 * Math.sin(Math.min(1, t / 0.15) * Math.PI * 0.5);
					else if (t < TOUCH_DOWN) {
						const s = (t - TAKE_OFF) / (TOUCH_DOWN - TAKE_OFF);
						if (this.side) extraRoll = 0.3 * Math.cos(s * Math.PI);
						u.uStride.value = 0.07;
					} else
						squash =
							0.22 *
							Math.sin(Math.min(1, ((t - TOUCH_DOWN) / (length - TOUCH_DOWN)) * 2) * Math.PI);
					break;
				}
				case 'bounce': {
					// Squashed as it pushes off and as it lands, harder the higher it went, and stretched in the air.
					const hop = Math.min(HOPS - 1, Math.floor(t / HOP));
					const s = (t - hop * HOP) / HOP;
					const hard = 0.12 + 0.05 * hop;
					squash =
						t >= HOPS * HOP
							? 0.3 * Math.sin(Math.min(1, (t - HOPS * HOP) / 0.4) * Math.PI)
							: s < 0.1 || s > 0.9
								? hard
								: -0.08;
					if (this.side && t < HOPS * HOP) extraRoll = 0.15 * Math.cos(s * Math.PI);
					break;
				}
				case 'twirl': {
					// Faster and faster, five times round, up off the ground; then dizzy, swaying as it comes down.
					const spin = 2.0;
					extraYaw = Math.PI * 2 * 5 * Math.min(1, t / spin) ** 2;
					bounce = Math.sin(Math.min(1, t / spin) * Math.PI) * 0.7;
					if (t > spin) {
						const d = t - spin;
						extraRoll = Math.sin(d * 14) * 0.2 * Math.exp(-d * 3.5);
					}
					break;
				}
				case 'dance': {
					// A hop on every beat, leaning one way and then the other, and a spin on the last two.
					const beat = Math.sin((t / BEAT) * Math.PI);
					bounce = Math.abs(beat) * 0.5;
					extraRoll = beat * 0.28;
					squash = Math.abs(beat) < 0.25 ? 0.12 : 0;
					const last = length - BEAT * 2;
					if (t > last) extraYaw = ease((t - last) / (BEAT * 2)) * Math.PI * 2;
					break;
				}
				case 'quake': {
					// Up before each stomp, leaning back, and down hard; then a roar, its head high.
					for (const stomp of STOMPS) {
						const s = (t - (stomp - 0.3)) / 0.3;
						if (s >= 0 && s < 1) {
							bounce = Math.sin(s * Math.PI * 0.5) * 0.45;
							extraRoll = 0.12 * s;
						}
						const after = t - stomp;
						if (after >= 0 && after < 0.2) squash = 0.25 * (1 - after / 0.2);
					}
					if (t > ROAR) {
						const r = Math.min(1, (t - ROAR) / (length - ROAR));
						grow = 1 + Math.sin(Math.min(1, r * 3) * Math.PI) * 0.22;
						extraRoll = Math.sin(r * Math.PI * 12) * 0.05 * (1 - r);
						u.uNod.value = 0.3 * Math.sin(Math.min(1, r * 2) * Math.PI);
					}
					break;
				}
				case 'shine': {
					// Bigger and shining, twinkling, and once round.
					grow = 1 + Math.sin(k * Math.PI) * 0.5;
					glow = Math.min(1, Math.sin(k * Math.PI) * 1.4) * (0.8 + 0.2 * Math.sin(this.age * 20));
					extraYaw = ease(k) * Math.PI * 2;
					break;
				}
				case 'dash':
					break;
			}
		}
		u.uSquash.value = squash;
		u.uGlow.value = glow;
		this.swell(grow);
		this.group.rotation.set(0, this.yaw + extraYaw, this.roll + this.spin + extraRoll);
		this.bounce = bounce;
	}

	protected override sync() {
		super.sync(this.bounce);
		// The shadow keeps to the ground, fainter and smaller the higher the creature is.
		const { ground } = this.world;
		if (ground !== undefined && this.mode !== 'enter') {
			const height = Math.max(0, this.group.position.y - this.standing() - ground);
			const fade = Math.max(0, 1 - height / 4);
			this.shadow.visible = fade > 0.05;
			this.shadow.position.set(this.group.position.x, ground + 0.02, this.group.position.z);
			const size = this.group.scale.x * this.width * (0.6 + 0.4 * fade);
			this.shadow.scale.set(size, size * 0.45, 1);
			this.shadow.material.opacity = 0.22 * fade;
		} else this.shadow.visible = false;
	}

	override dispose() {
		super.dispose();
		this.shadow.removeFromParent();
		this.shadow.material.dispose();
	}
}
