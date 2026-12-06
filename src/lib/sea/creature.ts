// One creature in the sea: an inflated body with the child's drawing as its texture, its swimming done in
// the shader (tail, tentacles, fins), and its behaviour: wandering, schooling, feeding, fleeing, reacting
// to a touch, a new drawing's entrance, and leaving; and a ride round a whirlpool, and shining at night, when the
// children make them together (together.ts).

import * as THREE from 'three';
import type { Shape } from './mesh.ts';
import { nextPlay, startPlays } from '#lib/worlds/plays.ts';
import type { Species } from './species.ts';
import { FLOOR, SURFACE, water, waterGlsl } from './water.ts';

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uBeat;
uniform float uSwim;
uniform float uTurn;
uniform float uPulse;
uniform float uInflate;
uniform float uPhase;
uniform vec4 uRigA;
uniform vec4 uRigB;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;

vec3 rotateZ(vec3 p, vec2 centre, float angle) {
	vec2 d = p.xy - centre;
	float s = sin(angle);
	float c = cos(angle);
	return vec3(centre + vec2(c * d.x - s * d.y, s * d.x + c * d.y), p.z);
}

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

void main() {
	vec3 p = position;
	vec3 d0 = deform(p);
	float e = 0.004;
	vec3 dx = deform(p + vec3(e, 0.0, 0.0)) - d0;
	vec3 dy = deform(p + vec3(0.0, e, 0.0)) - d0;
	vec3 dz = deform(p + vec3(0.0, 0.0, e)) - d0;
	// The normal, through the cofactor of the deformation's Jacobian, stays correct even as the body bends.
	vec3 n = cross(dy, dz) * normal.x + cross(dz, dx) * normal.y + cross(dx, dy) * normal.z + normal * 1e-9;
	vec4 world = modelMatrix * vec4(d0, 1.0);
	vWorld = world.xyz;
	vNormal = normalize(mat3(modelMatrix) * n);
	vUv = uv;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
${waterGlsl}
uniform sampler2D uMap;
uniform float uGlow;
uniform float uFade;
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
	gl_FragColor = vec4(lit, uFade);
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
	const point = (name: string) => shape.toLocal(...(species.rig[name] as [number, number]));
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

export function creatureMaterial(species: Species, shape: Shape, map: THREE.Texture) {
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
			uFade: { value: 1 },
			uHue: { value: 0 },
			uRigA: { value: rigA },
			uRigB: { value: rigB }
		}
	});
}

/** Food that a child drops with a touch. */
export type Food = {
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	age: number;
	eaten: boolean;
};

/** What a creature needs to know about the sea around it. */
export interface Tank {
	time: number;
	creatures: Creature[];
	food: Food[];
	/** Half the width of the visible sea at depth z. */
	halfWidth(z: number): number;
	eat(food: Food, creature: Creature): void;
	bubbles(at: THREE.Vector3, count: number, spread?: number): void;
	sparkles(at: THREE.Vector3, count: number, kind?: 'star' | 'heart'): void;
	ink(at: THREE.Vector3): void;
	/** A ring spreading on the water, where something breaks the surface. */
	ring(at: THREE.Vector3): void;
}

export const DEPTH: [number, number] = [-4, 2.5];

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const want = new THREE.Vector3();
const spot = new THREE.Vector3();

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * What a touch set going: an everyday play (`flip`, `twirl`, `hide`, `glow`), one way or the other by its `sign`,
 * or a surprise (src/lib/worlds/plays.ts). A `loop` goes round `loops` times, `up` (or down, -1) round a circle
 * of radius `r`, from where it began, `from`, the way it faces, `ahead`; a `leap` arcs up to the surface and down
 * again; in a `rainbow` or a `disco` its colours go round the rainbow; a `dance` bobs and twirls to a tune.
 */
type Action = {
	kind: 'flip' | 'twirl' | 'hide' | 'glow' | 'loop' | 'leap' | 'rainbow' | 'disco' | 'dance';
	time: number;
	length: number;
	sign?: number;
	from?: THREE.Vector3;
	ahead?: number;
	up?: number;
	r?: number;
	loops?: number;
	puff?: number;
};

/** Each species' surprise, now and then instead of its everyday play. */
const SURPRISES: Record<Species['id'], Action['kind']> = {
	fish: 'loop',
	dolphin: 'leap',
	octopus: 'rainbow',
	jellyfish: 'disco',
	seahorse: 'dance',
	turtle: 'loop'
};

let serial = 0;

export class Creature {
	readonly id = ++serial;
	readonly group = new THREE.Group();
	readonly mesh: THREE.Mesh;
	readonly material: THREE.ShaderMaterial;
	readonly position = new THREE.Vector3();
	readonly velocity = new THREE.Vector3();
	readonly push = new THREE.Vector3();
	readonly target = new THREE.Vector3();
	readonly mouth: THREE.Vector3;
	mode: 'enter' | 'swim' | 'leave' = 'swim';
	dead = false;
	age = 0;
	/** When a child last touched it, in the sea's seconds (src/lib/worlds/room.ts). */
	touched = -Infinity;
	/** Seconds left until the child's name above the creature disappears. */
	nameTime = 0;
	/**
	 * A whirlpool's ride (together-whirlpool.ts): while `hold` is above 0, the water carries it towards `to`, the
	 * more firmly the nearer `hold` is to 1, and a side view faces the way the water goes, `heading`. `spin` turns
	 * it round on the spot, and `dizzy`, from 1 down to 0, makes it wobble once it's let go.
	 */
	readonly ride = { to: new THREE.Vector3(), hold: 0, heading: 0, spin: 0, dizzy: 0 };
	/** A glow from outside, 0 to 1: a jellyfish shining in the night of the glowing plankton. */
	shine = 0;
	/** Its touches since its last surprise, and when the next one comes (src/lib/worlds/plays.ts). */
	private readonly plays = startPlays();
	private yaw = 0;
	private pitch = 0;
	private roll = 0;
	private yawRate = 0;
	private speed: number;
	private cruise: number;
	private targetTime = 0;
	private beatRate: number;
	private pulseClock = Math.random() * 2;
	private pulseTime = 9;
	private fleeTime = 0;
	private readonly flee = new THREE.Vector3();
	private eatTime = 9;
	private action: Action | undefined;
	private enterFrom = new THREE.Vector3();
	/** Its size in the sea now, which grows or shrinks to `sized` when a grown-up chooses another size. */
	private scale: number;
	private sized: number;
	/** Its species' size, a little bigger or smaller than the others', before the size a grown-up chose. */
	private readonly natural: number;
	private readonly phase = Math.random() * 100;
	/** How far its body reaches above and below its middle, and to either side, in its own units. */
	private readonly above: number;
	private readonly below: number;
	private readonly halfLength: number;

	constructor(
		readonly species: Species,
		shape: Shape,
		readonly texture: THREE.Texture,
		/** A sample's `seed` is the one the computer coloured it with, to colour it the same again. */
		readonly options: { demo?: boolean; seed?: number; name?: THREE.Sprite } = {}
	) {
		this.material = creatureMaterial(species, shape, texture);
		this.mesh = new THREE.Mesh(shape.geometry, this.material);
		this.group.add(this.mesh);
		this.group.rotation.order = 'YZX';
		this.natural = species.size * (0.9 + Math.random() * 0.2);
		this.scale = this.sized = this.natural;
		const [mx, my] = shape.toLocal(...species.mouth);
		this.mouth = new THREE.Vector3(mx, my, 0);
		const [minX, minY, maxX, maxY] = shape.box;
		this.above = maxY;
		this.below = -minY;
		this.halfLength = (maxX - minX) / 2;
		this.cruise = species.speed * (0.85 + Math.random() * 0.3);
		this.speed = this.cruise;
		this.beatRate =
			{ fish: 2.3, dolphin: 1.1, turtle: 0.45, seahorse: 1, octopus: 1, jellyfish: 1 }[species.id] *
			Math.PI *
			2;
		if (options.name) options.name.visible = false;
	}

	get side() {
		return this.species.view === 'side';
	}

	/** How close another creature may come, at its size. */
	get radius() {
		return this.scale * 0.45;
	}

	/** The size a grown-up chose for the creatures, 1 as drawn: at once, or growing or shrinking to it. */
	resize(size: number, now = false) {
		this.sized = this.natural * size;
		if (now) this.scale = this.sized;
	}

	/** Which way it faces: its turn about the upright, 0 as drawn. */
	get heading() {
		return this.yaw;
	}

	/** Puts it at a spot in the sea, facing the way given, or left or right at random. */
	place(position: THREE.Vector3, heading = Math.random() < 0.5 ? 0 : Math.PI) {
		this.position.copy(position);
		this.yaw = heading;
		this.targetTime = 0;
		this.sync();
	}

	/** A new drawing: it flies out of the camera porthole, inflates mid-screen and swims off into the sea. */
	enter(from: THREE.Vector3) {
		this.mode = 'enter';
		this.age = 0;
		this.enterFrom.copy(from);
		this.position.copy(from);
		this.yaw = 0;
		this.material.uniforms.uInflate.value = 0;
		this.nameTime = 6;
	}

	/** Swims off the nearest side of the screen; a child's creature says goodbye first, with its name showing. */
	leave(goodbye = false) {
		if (this.mode === 'leave') return;
		this.mode = 'leave';
		this.targetTime = 0;
		if (goodbye) this.nameTime = 5;
	}

	/**
	 * A finger's touch: its everyday play, a little different each time, or now and then its surprise. Says which
	 * surprise it is, if it is one, so the sea can play its sound.
	 */
	react(at: THREE.Vector3, tank: Tank): Action['kind'] | undefined {
		if (this.mode !== 'swim') return undefined;
		this.touched = tank.time;
		if (this.action) return undefined;
		this.nameTime = 4;
		// Riding a whirlpool, it shows its name and blows a few bubbles; its plays, and its surprise, wait.
		if (this.ride.hold > 0) {
			tank.bubbles(this.position, 6, 0.3);
			return undefined;
		}
		if (nextPlay(this.plays, 1) === 'surprise') return this.surprise(tank);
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
				tank.bubbles(this.position, 8, 0.3);
				break;
			case 'dolphin':
				// Forwards or backwards.
				this.action = { kind: 'flip', time: 0, length: 1.6, sign };
				tank.bubbles(this.position, 12, 0.6);
				break;
			case 'octopus':
				tank.ink(this.position.clone());
				this.velocity.addScaledVector(away, 2.2 + Math.random() * 0.8).y += 0.6;
				this.pulseTime = 0;
				this.pulseClock = 2.5;
				break;
			case 'jellyfish':
				this.action = { kind: 'glow', time: 0, length: 2.4 };
				this.velocity.y += 0.9 + Math.random() * 0.4;
				this.pulseTime = 0;
				tank.sparkles(this.position, 14);
				break;
			case 'seahorse':
				this.action = { kind: 'twirl', time: 0, length: 1.3, sign };
				tank.sparkles(this.position, 6, 'heart');
				break;
			case 'turtle':
				this.action = { kind: 'hide', time: 0, length: 2.2 };
				tank.bubbles(this.position, 10, 0.5);
				break;
		}
		return undefined;
	}

	/**
	 * Its species' surprise: the fish loops the loop twice and the turtle once, slowly, in a trail of bubbles;
	 * the dolphin leaps up to the surface, somersaults there with a splash, and dives; the octopus goes through
	 * the rainbow, and the jellyfish flashes through it to a tune; the seahorse dances.
	 */
	private surprise(tank: Tank) {
		const kind = SURPRISES[this.species.id];
		const turtle = this.species.id === 'turtle';
		const action: Action = {
			kind,
			time: 0,
			length: { loop: turtle ? 3.6 : 2.4, leap: 2.6, rainbow: 3.0, disco: 3.2, dance: 3.2 }[
				kind as 'loop'
			],
			from: this.position.clone(),
			ahead: Math.cos(this.yaw) >= 0 ? 1 : -1
		};
		if (kind === 'loop') {
			// Up, or down where there's no room above, and smaller where there's no room either way.
			const reach = this.scale * Math.max(this.above, this.below, this.halfLength);
			const above = SURFACE - 0.3 - reach - this.position.y;
			const below = this.position.y - (FLOOR + 0.15 + reach);
			const r = 0.6 + this.scale * 0.4;
			action.up = 2 * r <= above ? 1 : 2 * r <= below ? -1 : above >= below ? 1 : -1;
			action.r = Math.max(0.5, Math.min(r, Math.max(above, below) / 2));
			action.loops = turtle ? 1 : 2;
		}
		this.action = action;
		this.pitch = 0;
		this.fleeTime = 0;
		tank.bubbles(this.position, 14, 0.6);
		if (kind === 'rainbow' || kind === 'disco') tank.sparkles(this.position, 16);
		return kind;
	}

	/** A surprise that moves the creature itself, frame by frame: true while it does, so its swimming waits. */
	private perform(dt: number, tank: Tank) {
		const action = this.action;
		const from = action?.from;
		if (!action || !from) return false;
		const t = action.time;
		const k = Math.min(1, t / action.length);
		const ahead = action.ahead ?? 1;
		// Side on, the way it goes.
		if (this.side) {
			this.yaw += clamp(wrap((ahead > 0 ? 0 : Math.PI) - this.yaw), -dt * 6, dt * 6);
			this.yawRate = 0;
		}
		this.velocity.set(0, 0, 0);
		this.speed = this.cruise * 2;
		const now = (moment: number) => t >= moment && t - dt < moment;
		switch (action.kind) {
			case 'loop': {
				const end = action.length * 0.85;
				if (t >= end) {
					if (now(end)) tank.sparkles(this.position, 10);
					this.looped = 0;
					this.speed = this.cruise;
					return false;
				}
				const turn = ease(t / end) * Math.PI * 2 * (action.loops ?? 1);
				const r = action.r ?? 1;
				const up = action.up ?? 1;
				this.position.set(
					from.x + ahead * r * Math.sin(turn),
					from.y + up * r * (1 - Math.cos(turn)),
					from.z
				);
				this.looped = up * turn;
				if (Math.random() < dt * 16) tank.bubbles(this.position, 1, 0.2);
				return true;
			}
			case 'leap': {
				const reach = this.scale * Math.max(this.above, this.halfLength * 0.6);
				const top = SURFACE - 0.35 - reach;
				const half = tank.halfWidth(from.z) - this.scale * 0.6;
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
					tank.ring(splash);
					tank.bubbles(splash, 24, 1.2);
					tank.sparkles(splash, 10);
				}
				if (Math.random() < dt * 12) tank.bubbles(this.position, 1, 0.2);
				return true;
			}
			case 'rainbow':
				// It stays where it is, its arms fluttering, as its colours go round.
				this.position.copy(from);
				if (now(0.2) || now(1.6)) tank.sparkles(this.position, 10);
				return true;
			case 'disco':
				this.position.copy(from).setY(from.y + ease(k) * 0.6);
				if (Math.floor(t / 0.4) !== Math.floor((t - dt) / 0.4)) tank.sparkles(this.position, 4);
				return true;
			case 'dance': {
				const beat = Math.sin((t / 0.4) * Math.PI);
				this.position.copy(from);
				this.position.x += beat * 0.2;
				this.position.y += Math.abs(beat) * 0.45;
				if (now(action.length - 0.4)) tank.sparkles(this.position, 8, 'heart');
				return true;
			}
			default:
				return false;
		}
	}

	private looped = 0;

	/** The current from a dragging finger. */
	nudge(force: THREE.Vector3) {
		this.push.add(force);
	}

	/** Where the mouth is in the world (for eating). */
	mouthWorld(out: THREE.Vector3) {
		return this.group.localToWorld(out.copy(this.mouth));
	}

	update(dt: number, tank: Tank) {
		this.age += dt;
		this.scale += (this.sized - this.scale) * Math.min(1, dt * 3);
		this.nameTime = Math.max(0, this.nameTime - dt);
		this.push.multiplyScalar(Math.exp(-dt * 1.8));
		this.eatTime += dt;
		this.pulseTime += dt;
		if (this.action) {
			this.action.time += dt;
			if (this.action.time >= this.action.length) this.action = undefined;
		}
		if (this.mode === 'enter') this.updateEnter(dt, tank);
		else {
			if (this.perform(dt, tank)) {
				// Played out.
			} else if (this.side) this.steerSide(dt, tank);
			else this.steerFront(dt, tank);
			if (this.ride.hold > 0) this.carried(dt);
			this.keepInWater();
		}
		this.animate(dt, tank);
		this.sync();
	}

	private updateEnter(dt: number, tank: Tank) {
		const t = this.age;
		const u = this.material.uniforms;
		const stage = tmp.set(0, 0.3, 5.2);
		if (t < 0.7) {
			const k = ease(t / 0.7);
			this.position.lerpVectors(this.enterFrom, stage, k);
			this.position.y += Math.sin(k * Math.PI) * 0.8;
		} else {
			this.position.copy(stage);
		}
		const grow = clamp(t / 0.7, 0, 1);
		let scale = 0.25 + 1.55 * ease(grow);
		if (t > 0.7) {
			const k = clamp((t - 0.7) / 0.8, 0, 1);
			u.uInflate.value = 1 - Math.cos(k * Math.PI * 2.5) * Math.exp(-k * 4) * (1 - k);
			if (k > 0.98) u.uInflate.value = 1;
		}
		if (t > 0.7 && t - dt <= 0.7) {
			tank.sparkles(this.position, 26);
			tank.bubbles(this.position, 20, 1.2);
		}
		this.yaw = 0;
		this.pitch = Math.sin(t * 3) * 0.05;
		if (t > 2.6) {
			const k = ease(clamp((t - 2.6) / 1.1, 0, 1));
			scale = 1.8 - 0.8 * k;
			if (!this.target.lengthSq() || t - dt <= 2.6) this.pickTarget(tank, true);
			this.position.lerpVectors(stage, this.target, k);
			if (k >= 1) {
				this.mode = 'swim';
				this.targetTime = 0;
				this.yaw = 0;
				this.speed = this.cruise;
			}
		}
		this.group.scale.setScalar(this.scale * scale);
	}

	/**
	 * Where it swims next: of a few places it might go, the one with the fewest creatures near it on the screen, so
	 * a full sea spreads across the screen instead of heaping up in the middle. A side view swims across the sea,
	 * mostly to the other side; on its way out, off the nearest side.
	 */
	private pickTarget(tank: Tank, first = false) {
		if (this.mode === 'leave') {
			const sideX = this.position.x >= 0 ? 1 : -1;
			this.target.set(
				sideX * (tank.halfWidth(this.position.z) + this.scale * 2 + 2),
				this.position.y,
				this.position.z
			);
			this.targetTime = 99;
			return;
		}
		let least = Infinity;
		for (let i = 0; i < (first ? 8 : 4); i++) {
			const place = this.somewhere(tank, first);
			const crowd = this.crowdAt(tank, place);
			if (crowd < least) {
				least = crowd;
				this.target.copy(place);
			}
		}
		this.targetTime = 7 + Math.random() * 9;
	}

	/** A place it might swim to, at the heights its species likes. */
	private somewhere(tank: Tank, first: boolean) {
		const z = first
			? -1 - Math.random() * 3
			: clamp(this.position.z + (Math.random() - 0.5) * 3.5, DEPTH[0], DEPTH[1]);
		const half = tank.halfWidth(z) - this.scale * 0.6;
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

	/** How crowded a place looks: the creatures near it on the screen, where they are and where they're going. */
	private crowdAt(tank: Tank, place: THREE.Vector3) {
		const across = place.x / tank.halfWidth(place.z);
		const near = (other: THREE.Vector3) => {
			const dx = (other.x / tank.halfWidth(other.z) - across) / 0.3;
			const dy = (other.y - place.y) / 1.4;
			return Math.exp(-(dx * dx + dy * dy));
		};
		let crowd = 0;
		for (const other of tank.creatures) {
			if (other === this || other.mode !== 'swim') continue;
			crowd += near(other.position) + near(other.target);
		}
		return crowd;
	}

	/** The nearest food the creature can reach, if there is any. */
	private nearestFood(tank: Tank, range: number) {
		let best: Food | undefined;
		let bestDistance = range;
		const mouth = this.mouthWorld(tmp2);
		for (const food of tank.food) {
			if (food.eaten) continue;
			const distance = food.position.distanceTo(mouth);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = food;
			}
		}
		return best;
	}

	private tryEat(tank: Tank, food: Food | undefined) {
		if (!food || food.eaten) return;
		if (food.position.distanceTo(this.mouthWorld(tmp2)) < 0.22 + this.scale * 0.12) {
			tank.eat(food, this);
			this.eatTime = 0;
			if (Math.random() < 0.35) tank.sparkles(this.position, 2, 'heart');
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
		if (this.action?.from) this.action = undefined;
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

	private bounds(tank: Tank, out: THREE.Vector3) {
		const half = tank.halfWidth(this.position.z) - this.scale * 0.4;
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

	private separate(tank: Tank, out: THREE.Vector3) {
		for (const other of tank.creatures) {
			if (other === this || other.mode === 'enter') continue;
			const d = tmp.copy(this.position).sub(other.position);
			const distance = d.length();
			const reach = (this.radius + other.radius) * 1.1;
			if (distance > 1e-3 && distance < reach)
				out.addScaledVector(d, ((reach - distance) / reach / distance) * 1.6);
		}
	}

	private school(tank: Tank, out: THREE.Vector3) {
		let count = 0;
		const centre = tmp.set(0, 0, 0);
		const heading = tmp2.set(0, 0, 0);
		for (const other of tank.creatures) {
			if (other === this || other.species !== this.species || other.mode !== 'swim') continue;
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
	private steerSide(dt: number, tank: Tank) {
		this.targetTime -= dt;
		if (this.targetTime <= 0 || this.position.distanceTo(this.target) < 1) this.pickTarget(tank);
		const food = this.mode === 'swim' ? this.nearestFood(tank, 5.5) : undefined;
		let speed = this.cruise * (1 + 0.15 * Math.sin(this.age * 0.4 + this.phase));
		if (food) {
			want.copy(food.position).sub(this.mouthWorld(tmp2)).normalize();
			speed = this.cruise * 1.7;
		} else {
			want.copy(this.target).sub(this.position).normalize();
		}
		if (this.species.id === 'fish' && !food) this.school(tank, want);
		this.separate(tank, want);
		this.bounds(tank, want);
		if (this.fleeTime > 0) {
			this.fleeTime -= dt;
			want.addScaledVector(this.flee, 3);
			speed = this.cruise * 2.8;
		}
		if (this.mode === 'leave') speed = this.cruise * 1.4;

		const agility = {
			fish: 1.7,
			dolphin: 1.1,
			turtle: 0.7,
			seahorse: 1.0,
			octopus: 1,
			jellyfish: 1
		}[this.species.id];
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
		this.tryEat(tank, food);
		if (
			this.mode === 'leave' &&
			Math.abs(this.position.x) > tank.halfWidth(this.position.z) + this.scale + 1.5
		)
			this.dead = true;
	}

	/** A front view (octopus, jellyfish): swims in spurts, and between them drifts and slowly sinks. */
	private steerFront(dt: number, tank: Tank) {
		this.targetTime -= dt;
		if (this.targetTime <= 0 || this.position.distanceTo(this.target) < 0.8) this.pickTarget(tank);
		const jelly = this.species.id === 'jellyfish';
		const food = this.mode === 'swim' ? this.nearestFood(tank, 4.5) : undefined;
		const goal = food
			? tmp.copy(food.position).sub(this.mouthWorld(tmp2))
			: tmp.copy(this.target).sub(this.position);
		want.copy(goal).normalize();
		this.separate(tank, want);
		this.bounds(tank, want);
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
		this.tryEat(tank, food);
		const lean = clamp(-this.velocity.x * 0.4, -0.5, 0.5);
		this.roll += (lean - this.roll) * Math.min(1, dt * 2);
		this.yaw = Math.sin(this.age * 0.45 + this.phase) * 0.35;
		if (
			this.mode === 'leave' &&
			Math.abs(this.position.x) > tank.halfWidth(this.position.z) + this.scale + 1.5
		)
			this.dead = true;
	}

	private animate(dt: number, tank: Tank) {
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
			const { kind, time, sign = 1 } = this.action;
			const k = time / this.action.length;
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
				glow = 0.3 + 0.7 * Math.abs(Math.sin((time / 0.4) * Math.PI));
			}
			// Twice round on the spot, in the second half of its dance.
			if (kind === 'dance' && k > 0.5) extraYaw = ease((k - 0.5) * 2) * Math.PI * 4;
		}
		u.uHue.value = hue;
		if (this.species.id === 'jellyfish')
			glow = Math.max(glow, 0.12 + 0.08 * Math.sin(tank.time * 1.3 + this.phase));
		u.uGlow.value = Math.max(glow, this.shine);
		// Round on the spot in the whirlpool, and dizzy after it.
		const { spin, dizzy } = this.ride;
		extraYaw += spin + Math.sin(this.age * 4.3 + this.phase) * 0.3 * dizzy;
		const wobble = Math.sin(this.age * 6.5 + this.phase) * 0.35 * dizzy;
		if (this.species.id === 'turtle') u.uRigB.value.z = hide;
		if (this.mode !== 'enter') {
			const chomp = this.eatTime < 0.35 ? Math.sin((this.eatTime / 0.35) * Math.PI) * 0.12 : 0;
			this.group.scale.setScalar(this.scale * (1 + chomp));
		}
		this.group.rotation.set(this.roll + wobble, this.yaw + extraYaw, this.pitch + extraPitch);
		if (this.fleeTime > 0 && Math.random() < dt * 10) tank.bubbles(this.mouthWorld(tmp2), 1, 0.1);
	}

	private sync() {
		this.group.position.copy(this.position);
		if (this.species.id === 'seahorse')
			this.group.position.y += Math.sin(this.age * 1.4 + this.phase) * 0.08;
		this.group.updateMatrixWorld();
		const name = this.options.name;
		if (name) {
			name.visible = this.nameTime > 0;
			if (name.visible) {
				// As it enters, the body is big in the middle of the screen, so the name goes below; otherwise above.
				const above = this.group.scale.x * 0.55 + 0.35;
				name.position
					.copy(this.position)
					.add(tmp.set(0, this.mode === 'enter' ? -above * 0.9 : above, 0.4));
				(name.material as THREE.SpriteMaterial).opacity = Math.min(1, this.nameTime * 2);
			}
		}
	}

	dispose() {
		this.material.dispose();
		this.texture.dispose();
		const name = this.options.name;
		if (name) {
			name.removeFromParent();
			(name.material as THREE.SpriteMaterial).map?.dispose();
			name.material.dispose();
		}
		this.group.removeFromParent();
	}
}
