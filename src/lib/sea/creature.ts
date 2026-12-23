// One creature in the sea: an inflated body with the child's drawing as its texture, its swimming done in the shader
// (tail, tentacles, fins). Its behaviour is what every creature does (src/lib/engine/inhabitant.ts), with its own
// ways of swimming, schooling, feeding, fleeing and playing; and a ride round a whirlpool, and shining at night, when
// the children make them together (together.ts).

import * as THREE from 'three';
import type { Food } from '#lib/engine/board.ts';
import { bendingVertex } from '#lib/engine/glsl.ts';
import { Inhabitant, type Origin, type Surroundings } from '#lib/engine/inhabitant.ts';
import type { Shape } from '#lib/engine/mesh.ts';
import { clamp, ease, wrap } from '#lib/maths.ts';
import { jig, magic, pop, swoop, twinkle } from '#lib/media/sound.ts';
import type { Pt } from '#lib/paper/art.ts';
import { nextPlay } from '#lib/worlds/plays.ts';
import type { Effects } from './fx.ts';
import type { Species, SpeciesId } from './species.ts';
import { FLOOR, SURFACE, water, waterGlsl } from './water.ts';

const vertexShader = bendingVertex(/* glsl */ `
uniform float uTime;
uniform float uBeat;
uniform float uSwim;
uniform float uTurn;
uniform float uPulse;
uniform float uInflate;
uniform float uPhase;
uniform vec4 uRigA;
uniform vec4 uRigB;

vec3 deform(vec3 p) {
	p.z *= uInflate;
#if defined(FISH)
	// The tail sweeps from side to side (towards the children and away from them), wider towards the tip.
	float s = clamp((uRigA.x - p.x) / (uRigA.x - uRigA.y), 0.0, 1.0);
	float amp = (0.015 + 0.15 * s * s) * (0.45 + 0.55 * uSwim);
	p.z += sin(uBeat - s * 4.2) * amp + uTurn * 0.2 * s * s;
	p.x -= abs(sin(uBeat - s * 4.2)) * amp * 0.25 * s;
#elif defined(DOLPHIN)
	// The dolphin beats its tail up and down.
	float s = clamp((uRigA.x - p.x) / (uRigA.x - uRigA.y), 0.0, 1.0);
	float amp = (0.008 + 0.11 * s * s) * (0.5 + 0.5 * uSwim);
	p.y += sin(uBeat - s * 3.6) * amp;
	p.z += uTurn * 0.16 * s * s;
#elif defined(OCTOPUS)
	// The head squeezes as the octopus pushes the water away, and the tentacles spread and ripple.
	float t = clamp((uRigA.x - p.y) / (uRigA.x - uRigA.y), 0.0, 1.0);
	float head = 1.0 - smoothstep(0.0, 0.25, t);
	p.x *= 1.0 - 0.08 * uPulse * head;
	p.y += 0.03 * uPulse * head;
	float w = t * t;
	float phase = uTime * 2.3 + p.x * 7.0 + uPhase;
	p.x += p.x * 0.5 * w * (uPulse - 0.25);
	p.x += sin(phase - t * 5.0) * 0.05 * w;
	p.z += cos(phase * 0.8 - t * 4.0) * 0.08 * w;
	p.y += sin(phase * 0.6 + 1.0) * 0.02 * w + 0.05 * w * uPulse;
#elif defined(JELLYFISH)
	// The bell squeezes and relaxes, and the tentacles trail after it.
	float t = clamp((uRigA.x - p.y) / (uRigA.x - uRigA.y), 0.0, 1.0);
	float bell = 1.0 - smoothstep(-0.03, 0.05, uRigA.x - p.y);
	p.x *= 1.0 - 0.15 * uPulse * bell - 0.1 * uPulse * (1.0 - bell) * (1.0 - t);
	p.y += 0.03 * uPulse * bell;
	float phase = uTime * 1.7 + uPhase + p.x * 5.0;
	p.x += sin(phase - t * 5.5) * 0.05 * t;
	p.z += cos(phase * 0.9 - t * 4.5) * 0.07 * t;
	p.y -= t * t * 0.08 * uPulse;
#elif defined(TURTLE)
	// The big front flipper paddles, the back one follows, and the head can tuck into the shell.
	vec2 front = uRigA.xy;
	vec2 rear = uRigA.zw;
	vec2 head = uRigB.xy;
	float wf = smoothstep(0.0, 0.07, front.y - p.y)
		* smoothstep(front.x - 0.34, front.x - 0.3, p.x) * (1.0 - smoothstep(front.x + 0.06, front.x + 0.1, p.x));
	float stroke = sin(uBeat) * (0.45 + 0.55 * uSwim);
	vec3 q = rotateZ(p, front, 0.45 * stroke * wf);
	q.z += wf * 0.1 * cos(uBeat);
	float wr = smoothstep(0.0, 0.06, rear.y - p.y)
		* smoothstep(rear.x - 0.14, rear.x - 0.1, p.x) * (1.0 - smoothstep(rear.x + 0.05, rear.x + 0.09, p.x));
	q = rotateZ(q, rear, 0.3 * sin(uBeat + 1.3) * wr);
	float wh = smoothstep(head.x - 0.08, head.x + 0.01, p.x);
	q.x -= wh * uRigB.z * 0.14;
	q.y += wh * (sin(uTime * 1.4 + uPhase) * 0.012 - uRigB.z * 0.02);
	q.yz *= 1.0 - wh * uRigB.z * 0.25;
	p = q;
#elif defined(SEAHORSE)
	// The fin on its back flutters fast, the tail gently curls, and the body sways.
	vec2 fin = uRigA.xy;
	vec2 tail = uRigA.zw;
	float wf = 1.0 - smoothstep(0.03, 0.1, distance(p.xy, fin));
	p.z += wf * sin(uTime * 24.0 + p.y * 40.0) * 0.015;
	float d = clamp((tail.y - p.y) / 0.45, 0.0, 1.0);
	p = rotateZ(p, tail, (0.16 * sin(uTime * 1.1 + uPhase) + 0.06) * d * d);
	p.x += sin(uTime * 0.9 + uPhase + p.y * 2.0) * 0.012;
#endif
	return p;
}
`);

const fragmentShader = /* glsl */ `
${waterGlsl}
uniform sampler2D uMap;
uniform float uGlow;
uniform float uHue;

// Turns a colour round the colour wheel by an angle: an octopus or a jellyfish going through the rainbow.
vec3 hueTurn(vec3 c, float angle) {
	const vec3 k = vec3(0.57735);
	float cosine = cos(angle);
	return c * cosine + cross(k, c) * sin(angle) + k * dot(k, c) * (1.0 - cosine);
}

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;

void main() {
	vec3 albedo = texture2D(uMap, vUv).rgb;
	if (uHue != 0.0) albedo = clamp(hueTurn(albedo, uHue), 0.0, 1.0);
	vec3 n = normalize(vNormal);
	vec3 view = normalize(cameraPosition - vWorld);
	if (dot(n, view) < 0.0 && !gl_FrontFacing) n = -n;
	vec3 light = normalize(vec3(0.25, 0.85, 0.55));
	// Soft light, so the child's colours stay bright: from 0.62 in shade to 1.08 in the sun.
	float diffuse = clamp(dot(n, light) * 0.5 + 0.5, 0.0, 1.0);
	vec3 lit = albedo * (0.62 + 0.46 * diffuse);
	lit *= mix(vec3(0.86, 0.93, 1.0), vec3(1.0), smoothstep(-0.5, 0.6, n.y));
	float sun = caustic(vWorld.xz * 0.32 + vec2(vWorld.y * 0.05, 0.0), uTime * 0.6);
	lit += albedo * sun * smoothstep(-0.1, 0.9, n.y) * 0.32;
	float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
	lit += vec3(0.45, 0.85, 1.0) * rim * 0.32;
	vec3 glow = albedo * uGlow * 0.9 + vec3(0.4, 0.8, 1.0) * uGlow * rim;
	// At night what glows stays bright, and every creature's edge shines softly, so each child finds their own.
	float night = nightAt(vWorld);
	lit = underwater(lit + glow * (1.0 - night), vWorld, 0.75);
	lit += (glow + vec3(0.3, 0.95, 0.8) * rim * 0.45) * night;
	gl_FragColor = vec4(lit, 1.0);
	#include <colorspace_fragment>
}
`;

const defines: Record<Species['id'], string> = {
	fish: 'FISH',
	dolphin: 'DOLPHIN',
	octopus: 'OCTOPUS',
	jellyfish: 'JELLYFISH',
	turtle: 'TURTLE',
	seahorse: 'SEAHORSE'
};

function rigOf(species: Species, shape: Shape): [THREE.Vector4, THREE.Vector4] {
	const point = (name: string) => shape.toLocal(...(species.rig[name] as Pt));
	const height = (name: string) => shape.toLocal(0, species.rig[name] as number)[1];
	switch (species.id) {
		case 'fish':
		case 'dolphin':
			return [new THREE.Vector4(point('head')[0], point('tail')[0], 0, 0), new THREE.Vector4()];
		case 'octopus':
			return [new THREE.Vector4(height('headBottom'), height('tips'), 0, 0), new THREE.Vector4()];
		case 'jellyfish':
			return [new THREE.Vector4(height('bellBottom'), height('tips'), 0, 0), new THREE.Vector4()];
		case 'turtle':
			return [
				new THREE.Vector4(...point('front'), ...point('rear')),
				new THREE.Vector4(...point('head'), 0, 0)
			];
		case 'seahorse':
			return [new THREE.Vector4(...point('fin'), ...point('tail')), new THREE.Vector4()];
	}
}

function creatureMaterial(species: Species, shape: Shape, map: THREE.Texture) {
	const [rigA, rigB] = rigOf(species, shape);
	return new THREE.ShaderMaterial({
		vertexShader,
		fragmentShader,
		defines: { [defines[species.id]]: '' },
		uniforms: {
			...water,
			uMap: { value: map },
			uBeat: { value: 0 },
			uSwim: { value: 0.5 },
			uTurn: { value: 0 },
			uPulse: { value: 0 },
			uInflate: { value: 1 },
			uPhase: { value: Math.random() * 10 },
			uGlow: { value: 0 },
			uHue: { value: 0 },
			uRigA: { value: rigA },
			uRigB: { value: rigB }
		}
	});
}

/** What a creature needs to know about the sea around it. */
export interface Tank extends Surroundings {
	readonly creatures: Creature[];
	readonly food: Food[];
	/** Bubbles, little stars and hearts, ink, and rings on the water. */
	readonly effects: Effects;
	eat(food: Food): void;
	/** Plays a sound, if a grown-up left the sounds on. */
	hear(sound: () => void): void;
}

export const DEPTH: [number, number] = [-4, 2.5];

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const want = new THREE.Vector3();
const spot = new THREE.Vector3();

/**
 * What it does now and then instead of its everyday play (src/lib/worlds/plays.ts), moving about as it does: a
 * `loop` goes round and round; a `leap` arcs up to the surface and down again; in a `rainbow` or a `disco` its
 * colours go round the rainbow; a `dance` bobs and twirls to a tune.
 */
type Surprise = 'loop' | 'leap' | 'rainbow' | 'disco' | 'dance';
type Play = 'flip' | 'twirl' | 'hide' | 'glow' | Surprise;

/** Each species' surprise, now and then instead of its everyday play. */
const SURPRISES: Record<SpeciesId, Surprise> = {
	fish: 'loop',
	dolphin: 'leap',
	octopus: 'rainbow',
	jellyfish: 'disco',
	seahorse: 'dance',
	turtle: 'loop'
};

/** Dancing, and flashing to a tune: a beat every so many seconds. */
const BEAT = 0.4;

/** How long each surprise lasts, in seconds; the turtle's loop, slowly, longer. */
const LENGTHS: Record<Surprise, number> = {
	loop: 2.4,
	leap: 2.6,
	rainbow: 3,
	disco: BEAT * 8,
	dance: BEAT * 8
};

/** The sound of each surprise, in time with it. */
const SOUNDS: Record<Surprise, () => void> = {
	loop: swoop,
	leap: magic,
	rainbow: twinkle,
	disco: () => jig(BEAT),
	dance: () => jig(BEAT)
};

/** How fast each species turns, in radians a second at most, and how often its tail or its fins beat, a second. */
const AGILITY = { fish: 1.7, dolphin: 1.1, turtle: 0.7, seahorse: 1.0, octopus: 1, jellyfish: 1 };
const BEATS = { fish: 2.3, dolphin: 1.1, turtle: 0.45, seahorse: 1, octopus: 1, jellyfish: 1 };

export class Creature extends Inhabitant<Tank, Species, Play> {
	/**
	 * A whirlpool's ride (together-whirlpool.ts): while `hold` is above 0, the water carries it towards `to`, the
	 * more firmly the nearer `hold` is to 1, and a side view faces the way the water goes, `heading`. `spin` turns
	 * it round on the spot, and `dizzy`, from 1 down to 0, makes it wobble once it's let go.
	 */
	readonly ride = { to: new THREE.Vector3(), hold: 0, heading: 0, spin: 0, dizzy: 0 };
	/** A glow from outside, 0 to 1: a jellyfish shining in the night of the glowing plankton. */
	shine = 0;
	protected readonly stage = 0.3;
	protected readonly roam: [number, number] = [7, 16];
	private pitch = 0;
	private roll = 0;
	private yawRate = 0;
	private speed = this.cruise;
	/** Seconds until a front view's next spurt, and since its last one. */
	private pulseClock = Math.random() * 2;
	private pulseTime = 9;
	private fleeTime = 0;
	private readonly flee = new THREE.Vector3();
	private readonly beatRate: number;
	/** How far its body reaches above and below its middle, and to either side, in its own units. */
	private readonly above: number;
	private readonly below: number;
	private readonly halfLength: number;

	constructor(tank: Tank, species: Species, shape: Shape, texture: THREE.Texture, options: Origin) {
		super(tank, species, shape, texture, creatureMaterial(species, shape, texture), options);
		this.group.rotation.order = 'YZX';
		const [minX, minY, maxX, maxY] = shape.box;
		this.above = maxY;
		this.below = -minY;
		this.halfLength = (maxX - minX) / 2;
		this.beatRate = BEATS[species.id] * Math.PI * 2;
	}

	/** How close another creature may come, at its size. */
	get radius() {
		return this.scale * 0.45;
	}

	/** A finger's touch: it plays. Its surprise has a sound of its own; an everyday play, a bubble's pop. */
	react(at: THREE.Vector3) {
		const surprise = this.play(at);
		this.world.hear(surprise ? SOUNDS[surprise] : pop);
	}

	/**
	 * Its everyday play, a little different each time, or now and then its surprise: it says which, if it is one.
	 */
	private play(at: THREE.Vector3): Surprise | undefined {
		this.touched = this.world.time;
		if (this.action) return undefined;
		this.nameTime = 4;
		// Riding a whirlpool, it shows its name and blows a few bubbles; its plays, and its surprise, wait.
		if (this.ride.hold > 0) {
			this.world.effects.bubbles(this.position, 6, 0.3);
			return undefined;
		}
		if (nextPlay(this.plays, 1) === 'surprise') return this.surprise();
		const sign = Math.random() < 0.5 ? -1 : 1;
		const away = tmp.copy(this.position).sub(at).setZ(0);
		if (away.lengthSq() < 1e-4) away.set(Math.random() - 0.5, 0.3, 0);
		away.normalize();
		switch (this.species.id) {
			case 'fish':
				this.flee
					.copy(away)
					.setY(away.y * 0.4)
					.normalize();
				this.fleeTime = 0.9 + Math.random() * 0.5;
				this.world.effects.bubbles(this.position, 8, 0.3);
				break;
			case 'dolphin':
				// Forwards or backwards.
				this.begin('flip', 1.6, 1, sign);
				this.world.effects.bubbles(this.position, 12, 0.6);
				break;
			case 'octopus':
				this.world.effects.ink(this.position.clone());
				this.velocity.addScaledVector(away, 2.2 + Math.random() * 0.8).y += 0.6;
				this.pulseTime = 0;
				this.pulseClock = 2.5;
				break;
			case 'jellyfish':
				this.begin('glow', 2.4);
				this.velocity.y += 0.9 + Math.random() * 0.4;
				this.pulseTime = 0;
				this.world.effects.sparkles(this.position, 14);
				break;
			case 'seahorse':
				this.begin('twirl', 1.3, 1, sign);
				this.world.effects.sparkles(this.position, 6, 'heart');
				break;
			case 'turtle':
				this.begin('hide', 2.2);
				this.world.effects.bubbles(this.position, 10, 0.5);
				break;
		}
		return undefined;
	}

	/**
	 * Its species' surprise: the fish loops the loop twice and the turtle once, slowly, in a trail of bubbles;
	 * the dolphin leaps up to the surface, somersaults there with a splash, and dives; the octopus goes through
	 * the rainbow, and the jellyfish flashes through it to a tune; the seahorse dances.
	 */
	private surprise() {
		const kind = SURPRISES[this.species.id];
		const action = this.begin(kind, this.species.id === 'turtle' ? 3.6 : LENGTHS[kind]);
		action.ahead = this.nose();
		if (kind === 'loop') {
			// Up, or down where there's no room above, and smaller where there's no room either way.
			const reach = this.scale * Math.max(this.above, this.below, this.halfLength);
			const above = SURFACE - 0.3 - reach - this.position.y;
			const below = this.position.y - (FLOOR + 0.15 + reach);
			const r = 0.6 + this.scale * 0.4;
			action.up = 2 * r <= above ? 1 : 2 * r <= below ? -1 : above >= below ? 1 : -1;
			action.r = Math.max(0.5, Math.min(r, Math.max(above, below) / 2));
		}
		this.pitch = 0;
		this.fleeTime = 0;
		this.world.effects.bubbles(this.position, 14, 0.6);
		if (kind === 'rainbow' || kind === 'disco') this.world.effects.sparkles(this.position, 16);
		return kind;
	}

	/** A surprise that moves the creature itself, frame by frame: true while it does, so its swimming waits. */
	private perform(dt: number) {
		const { action } = this;
		if (!action || !(action.kind in LENGTHS)) return false;
		const { from, ahead, time: t } = action;
		const k = Math.min(1, t / action.length);
		this.turnTo(dt, ahead, 6);
		this.yawRate = 0;
		this.velocity.set(0, 0, 0);
		this.speed = this.cruise * 2;
		const now = (moment: number) => t >= moment && t - dt < moment;
		switch (action.kind) {
			case 'loop': {
				const end = action.length * 0.85;
				if (t >= end) {
					if (now(end)) this.world.effects.sparkles(this.position, 10);
					this.looped = 0;
					this.speed = this.cruise;
					return false;
				}
				this.loopTheLoop(action, ease(t / end) * (this.species.id === 'turtle' ? 1 : 2));
				if (Math.random() < dt * 16) this.world.effects.bubbles(this.position, 1, 0.2);
				return true;
			}
			case 'leap': {
				const reach = this.scale * Math.max(this.above, this.halfLength * 0.6);
				const top = SURFACE - 0.35 - reach;
				const half = this.world.halfWidth(from.z) - this.scale * 0.6;
				const to = clamp(from.x + ahead * 6, -half, half);
				const rise = Math.max(0, top - from.y);
				this.position.set(
					from.x + (to - from.x) * k,
					from.y + rise * Math.sin(k * Math.PI),
					from.z
				);
				// Its nose along the arc, and a somersault at the top, where it splashes.
				const run = Math.max(0.5, Math.abs(to - from.x));
				this.pitch = clamp(Math.atan((rise * Math.PI * Math.cos(k * Math.PI)) / run), -1, 1);
				this.looped = k < 0.38 ? 0 : k < 0.62 ? ease((k - 0.38) / 0.24) * Math.PI * 2 : 0;
				if (now(action.length * 0.5)) {
					const splash = tmp.set(this.position.x, SURFACE - 0.15, from.z);
					this.world.effects.ring(splash);
					this.world.effects.bubbles(splash, 24, 1.2);
					this.world.effects.sparkles(splash, 10);
				}
				if (Math.random() < dt * 12) this.world.effects.bubbles(this.position, 1, 0.2);
				return true;
			}
			case 'rainbow':
				// It stays where it is, its arms fluttering, as its colours go round.
				this.position.copy(from);
				if (now(0.2) || now(1.6)) this.world.effects.sparkles(this.position, 10);
				return true;
			case 'disco':
				this.position.copy(from).setY(from.y + ease(k) * 0.6);
				if (Math.floor(t / BEAT) !== Math.floor((t - dt) / BEAT))
					this.world.effects.sparkles(this.position, 4);
				return true;
			case 'dance': {
				const beat = Math.sin((t / BEAT) * Math.PI);
				this.position.copy(from);
				this.position.x += beat * 0.2;
				this.position.y += Math.abs(beat) * 0.45;
				if (now(action.length - 0.4)) this.world.effects.sparkles(this.position, 8, 'heart');
				return true;
			}
			default:
				return false;
		}
	}

	protected grown() {
		this.world.effects.sparkles(this.position, 26);
		this.world.effects.bubbles(this.position, 20, 1.2);
	}

	protected override arrive(dt: number) {
		super.arrive(dt);
		this.pitch = Math.sin(this.age * 3) * 0.05;
	}

	protected live(dt: number) {
		this.pulseTime += dt;
		if (!this.perform(dt)) {
			if (this.side) this.steerSide(dt);
			else this.steerFront(dt);
		}
		if (this.ride.hold > 0) this.carried(dt);
		this.keepInWater();
	}

	/** A place it might swim to, at the heights its species likes. */
	protected somewhere(first: boolean) {
		const z = first
			? -1 - Math.random() * 3
			: clamp(this.position.z + (Math.random() - 0.5) * 3.5, DEPTH[0], DEPTH[1]);
		const half = this.world.halfWidth(z) - this.scale * 0.6;
		const [low, high] = this.species.zone;
		const y0 = FLOOR + 0.7 + this.scale * 0.35;
		const y1 = SURFACE - 1.0 - this.scale * 0.35;
		const y = y0 + (y1 - y0) * (low + Math.random() * (high - low));
		const otherSide =
			Math.random() < 0.75 ? -Math.sign(this.position.x || 1) : Math.sign(this.position.x || 1);
		const x =
			this.side && !first
				? otherSide * half * (0.3 + Math.random() * 0.65)
				: (Math.random() * 2 - 1) * half * 0.85;
		return spot.set(x, y, z);
	}

	protected crowdAt(place: THREE.Vector3) {
		const across = place.x / this.world.halfWidth(place.z);
		const near = (other: THREE.Vector3) => {
			const dx = (other.x / this.world.halfWidth(other.z) - across) / 0.3;
			const dy = (other.y - place.y) / 1.4;
			return Math.exp(-(dx * dx + dy * dy));
		};
		let crowd = 0;
		for (const other of this.world.creatures) {
			if (other === this || other.mode !== 'live') continue;
			crowd += near(other.position) + near(other.target);
		}
		return crowd;
	}

	/** The nearest food the creature can reach, if there is any; on its way home it eats no more. */
	private nearestFood(range: number) {
		if (this.mode !== 'live') return undefined;
		let best: Food | undefined;
		let bestDistance = range;
		const mouth = this.mouthWorld(tmp2);
		for (const food of this.world.food) {
			if (food.eaten) continue;
			const distance = food.position.distanceTo(mouth);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = food;
			}
		}
		return best;
	}

	private tryEat(food: Food | undefined) {
		if (!food) return;
		if (food.position.distanceTo(this.mouthWorld(tmp2)) < 0.22 + this.scale * 0.12) {
			this.world.eat(food);
			this.eatTime = 0;
			if (Math.random() < 0.35) this.world.effects.sparkles(this.position, 2, 'heart');
		}
	}

	/** Carried round by a whirlpool: towards where the water takes it, facing the way it goes. */
	private carried(dt: number) {
		const { to, hold, heading } = this.ride;
		this.position.lerp(to, 1 - Math.exp(-dt * 6 * hold));
		if (this.side) {
			const turn = 1 - Math.exp(-dt * 10 * hold);
			this.yaw = wrap(this.yaw + wrap(heading - this.yaw) * turn);
			this.pitch -= this.pitch * turn;
		}
		// It swims along with the water, a play that moves it about waits for another time, and soon after it's let
		// go it finds a new place to swim to.
		this.target.set(Math.cos(heading), 0, -Math.sin(heading)).multiplyScalar(2).add(to);
		this.targetTime = 1;
		if (this.action && this.action.kind in LENGTHS) this.action = undefined;
	}

	/**
	 * However it swims, after food near the surface or on the sand, fleeing or jetting off, it stays in the water:
	 * no part of it above the surface, none in the sand. `bounds` steers it back gently; this is the wall.
	 */
	private keepInWater() {
		const tilt = Math.abs(Math.sin(this.pitch)) * this.halfLength;
		const upright = Math.abs(Math.cos(this.pitch));
		const low = FLOOR + 0.15 + this.scale * (this.below * upright + tilt);
		const high = SURFACE - 0.3 - this.scale * (this.above * upright + tilt);
		const y = high < low ? (low + high) / 2 : clamp(this.position.y, low, high);
		if (y !== this.position.y) {
			if (
				(y > this.position.y && this.velocity.y < 0) ||
				(y < this.position.y && this.velocity.y > 0)
			)
				this.velocity.y = 0;
			this.position.y = y;
		}
	}

	private bounds(out: THREE.Vector3) {
		const half = this.world.halfWidth(this.position.z) - this.scale * 0.4;
		const y0 = FLOOR + 0.5 + this.scale * 0.3;
		const y1 = SURFACE - 0.8 - this.scale * 0.3;
		if (this.mode !== 'leave') {
			if (this.position.x > half) out.x -= (this.position.x - half) * 3;
			if (this.position.x < -half) out.x -= (this.position.x + half) * 3;
		}
		if (this.position.y < y0) out.y += (y0 - this.position.y) * 4;
		if (this.position.y > y1) out.y -= (this.position.y - y1) * 4;
		if (this.position.z < DEPTH[0]) out.z += (DEPTH[0] - this.position.z) * 2;
		if (this.position.z > DEPTH[1]) out.z -= (this.position.z - DEPTH[1]) * 2;
	}

	private separate(out: THREE.Vector3) {
		for (const other of this.world.creatures) {
			if (other === this || other.mode === 'enter') continue;
			const d = tmp.copy(this.position).sub(other.position);
			const distance = d.length();
			const reach = (this.radius + other.radius) * 1.1;
			if (distance > 1e-3 && distance < reach)
				out.addScaledVector(d, ((reach - distance) / reach / distance) * 1.6);
		}
	}

	private school(out: THREE.Vector3) {
		let count = 0;
		const centre = tmp.set(0, 0, 0);
		const heading = tmp2.set(0, 0, 0);
		for (const other of this.world.creatures) {
			if (other === this || other.species !== this.species || other.mode !== 'live') continue;
			if (other.position.distanceTo(this.position) > 3) continue;
			centre.add(other.position);
			heading.add(other.velocity);
			count++;
		}
		if (!count) return;
		centre.divideScalar(count).sub(this.position);
		out
			.addScaledVector(centre, 0.12)
			.addScaledVector(heading.divideScalar(count).normalize(), 0.35);
	}

	/** A side view: swims head first, turns at a limited rate and stays mostly in profile. */
	private steerSide(dt: number) {
		this.targetTime -= dt;
		if (this.targetTime <= 0 || this.position.distanceTo(this.target) < 1) this.pickTarget();
		const food = this.nearestFood(5.5);
		let speed = this.cruise * (1 + 0.15 * Math.sin(this.age * 0.4 + this.phase));
		if (food) {
			want.copy(food.position).sub(this.mouthWorld(tmp2)).normalize();
			speed = this.cruise * 1.7;
		} else {
			want.copy(this.target).sub(this.position).normalize();
		}
		if (this.species.id === 'fish' && !food) this.school(want);
		this.separate(want);
		this.bounds(want);
		if (this.fleeTime > 0) {
			this.fleeTime -= dt;
			want.addScaledVector(this.flee, 3);
			speed = this.cruise * 2.8;
		}
		if (this.mode === 'leave') speed = this.cruise * 1.4;

		const agility = AGILITY[this.species.id];
		const desiredYaw = Math.atan2(-want.z, want.x);
		let delta = wrap(desiredYaw - this.yaw);
		if (Math.abs(delta) > 2.5) {
			// Near the glass a U-turn swings through facing away from the children, elsewhere through facing them.
			const via = this.position.z > -1.5 ? Math.PI / 2 : -Math.PI / 2;
			delta = Math.sign(wrap(via - this.yaw) || 1) * Math.abs(delta);
		}
		const rate = clamp(delta * 2.2, -agility, agility);
		this.yawRate += (rate - this.yawRate) * Math.min(1, dt * 4);
		this.yaw = wrap(this.yaw + this.yawRate * dt);
		// Keep to profile: don't let it swim straight towards the children or away from them for long.
		const facing = Math.cos(this.yaw) >= 0 ? 0 : Math.PI;
		const off = wrap(this.yaw - facing);
		if (Math.abs(off) > 0.6 && Math.abs(delta) < 1)
			this.yaw = wrap(facing + Math.sign(off) * (Math.abs(off) - dt * 0.6));

		const maxPitch =
			this.species.id === 'seahorse' ? 0.15 : this.species.id === 'dolphin' ? 0.6 : 0.45;
		const desiredPitch = clamp(Math.atan2(want.y, Math.hypot(want.x, want.z)), -maxPitch, maxPitch);
		this.pitch += (desiredPitch - this.pitch) * Math.min(1, dt * 1.8);
		this.roll += (-this.yawRate * 0.18 - this.roll) * Math.min(1, dt * 3);
		this.speed += (speed - this.speed) * Math.min(1, dt * 2.5);

		const cp = Math.cos(this.pitch);
		this.velocity
			.set(Math.cos(this.yaw) * cp, Math.sin(this.pitch), -Math.sin(this.yaw) * cp)
			.multiplyScalar(this.speed);
		this.position.addScaledVector(this.velocity, dt).addScaledVector(this.push, dt);
		this.tryEat(food);
	}

	/** A front view (octopus, jellyfish): swims in spurts, and between them drifts and slowly sinks. */
	private steerFront(dt: number) {
		this.targetTime -= dt;
		if (this.targetTime <= 0 || this.position.distanceTo(this.target) < 0.8) this.pickTarget();
		const jelly = this.species.id === 'jellyfish';
		const food = this.nearestFood(4.5);
		const goal = food
			? tmp.copy(food.position).sub(this.mouthWorld(tmp2))
			: tmp.copy(this.target).sub(this.position);
		want.copy(goal).normalize();
		this.separate(want);
		this.bounds(want);
		this.pulseClock -= dt * (food ? 1.6 : 1);
		if (this.pulseClock <= 0) {
			this.pulseTime = 0;
			this.pulseClock = (jelly ? 1.9 : 2.8) * (0.8 + Math.random() * 0.4);
			const impulse = jelly ? 0.75 : 1.2;
			if (jelly) want.y = Math.max(want.y, 0.35);
			this.velocity.addScaledVector(want.normalize(), impulse);
		}
		this.velocity.multiplyScalar(Math.exp(-dt * (jelly ? 1.1 : 1.3)));
		this.velocity.y -= (jelly ? 0.09 : 0.13) * dt;
		if (this.mode === 'leave') this.velocity.x += Math.sign(this.position.x || 1) * dt * 0.8;
		this.position.addScaledVector(this.velocity, dt).addScaledVector(this.push, dt);
		this.tryEat(food);
		const lean = clamp(-this.velocity.x * 0.4, -0.5, 0.5);
		this.roll += (lean - this.roll) * Math.min(1, dt * 2);
		this.yaw = Math.sin(this.age * 0.45 + this.phase) * 0.35;
	}

	protected animate(dt: number) {
		const u = this.material.uniforms;
		const swim = this.mode === 'enter' ? 0.6 : clamp(this.speed / this.cruise, 0, 2.5);
		const fast = this.fleeTime > 0 ? 2.2 : 1;
		u.uBeat.value += dt * this.beatRate * (0.55 + 0.45 * swim) * fast;
		u.uSwim.value = swim;
		u.uTurn.value = clamp(this.yawRate / 1.6, -1, 1);
		const p = this.pulseTime;
		u.uPulse.value = p < 0.25 ? p / 0.25 : Math.max(0, 1 - (p - 0.25) / 0.8);
		let glow = 0;
		let hide = 0;
		let hue = 0;
		let extraPitch = 0;
		let extraYaw = 0;
		if (this.action) {
			const { kind, time, length, sign } = this.action;
			const k = time / length;
			if (kind === 'flip') extraPitch = ease(k) * Math.PI * 2 * sign;
			if (kind === 'twirl') extraYaw = ease(k) * Math.PI * 2 * sign;
			if (kind === 'glow') glow = Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k);
			if (kind === 'hide') hide = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1;
			if (kind === 'loop' || kind === 'leap') extraPitch = this.looped;
			// Twice round the rainbow, softly shining, its arms fluttering.
			if (kind === 'rainbow') {
				hue = k * Math.PI * 4;
				glow = 0.25 + 0.2 * Math.sin(time * 6);
				u.uPulse.value = 0.5 + 0.5 * Math.sin(time * 7);
			}
			// Three times round the rainbow, flashing on every beat.
			if (kind === 'disco') {
				hue = k * Math.PI * 6;
				glow = 0.3 + 0.7 * Math.abs(Math.sin((time / BEAT) * Math.PI));
			}
			// Twice round on the spot, in the second half of its dance.
			if (kind === 'dance' && k > 0.5) extraYaw = ease((k - 0.5) * 2) * Math.PI * 4;
		}
		u.uHue.value = hue;
		if (this.species.id === 'jellyfish')
			glow = Math.max(glow, 0.12 + 0.08 * Math.sin(this.world.time * 1.3 + this.phase));
		u.uGlow.value = Math.max(glow, this.shine);
		// Round on the spot in the whirlpool, and dizzy after it.
		const { spin, dizzy } = this.ride;
		extraYaw += spin + Math.sin(this.age * 4.3 + this.phase) * 0.3 * dizzy;
		const wobble = Math.sin(this.age * 6.5 + this.phase) * 0.35 * dizzy;
		if (this.species.id === 'turtle') u.uRigB.value.z = hide;
		this.swell();
		this.group.rotation.set(this.roll + wobble, this.yaw + extraYaw, this.pitch + extraPitch);
		if (this.fleeTime > 0 && Math.random() < dt * 10)
			this.world.effects.bubbles(this.mouthWorld(tmp2), 1, 0.1);
	}

	protected override sync() {
		// A seahorse bobs a little.
		super.sync(this.species.id === 'seahorse' ? Math.sin(this.age * 1.4 + this.phase) * 0.08 : 0);
	}
}
