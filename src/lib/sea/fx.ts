// Small things in the sea, all in one draw call: bubbles, little stars, hearts, octopus ink, a ring on the
// water where a finger touches, and food pellets. Each particle is a point, and the shader draws its shape.

import * as THREE from 'three';
import { clamp01 } from '#lib/maths.ts';
import type { Food } from '#lib/engine/board.ts';
import { Dots } from '#lib/engine/dots.ts';
import { shapesGlsl } from '#lib/engine/glsl.ts';
import { water, waterGlsl } from './water.ts';

/** How long food lies in the sea, in seconds, if no one eats it; it fades over the last two. */
export const FOOD_LIFE = 11;

export const Kind = { Bubble: 0, Star: 1, Heart: 2, Ink: 3, Food: 4, Ring: 5 } as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

type Particle = {
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	age: number;
	life: number;
	size: number;
	grow: number;
	kind: Kind;
	colour: THREE.Color;
	rise: number;
	drag: number;
	wobble: number;
};

/** What a particle is, unless it says otherwise. */
const PLAIN = { grow: 0, rise: 0, drag: 1, wobble: 0 };

/** The little stars and the hearts: their colours, how fast they fly out, how long they last, and how big they are. */
const SPARKLES = {
	star: {
		kind: Kind.Star,
		colours: ['#ffe27a', '#ffffff', '#9ff0ff', '#ffc54d'],
		speed: () => 1.2 + Math.random() * 2,
		life: () => 0.8 + Math.random() * 0.8,
		size: () => 0.22 + Math.random() * 0.3,
		rise: 0,
		drag: 2.5
	},
	heart: {
		kind: Kind.Heart,
		colours: ['#ff6fb1', '#ff5a5f', '#ff9ccc'],
		speed: () => 0.6 + Math.random() * 0.5,
		life: () => 1.6 + Math.random(),
		size: () => 0.32 + Math.random() * 0.18,
		rise: 0.5,
		drag: 1.5
	}
};

const MAX = 1600;

const vertexShader = /* glsl */ `
attribute float aSize;
attribute float aKind;
attribute float aAlpha;
attribute vec3 aColour;
uniform float uScale;
varying float vKind;
varying float vAlpha;
varying vec3 vColour;
varying vec3 vWorld;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vec4 view = viewMatrix * world;
	vWorld = world.xyz;
	vKind = aKind;
	vAlpha = aAlpha;
	vColour = aColour;
	gl_PointSize = aSize * uScale / max(0.5, -view.z);
	gl_Position = projectionMatrix * view;
}
`;

const fragmentShader = /* glsl */ `
${waterGlsl}
varying float vKind;
varying float vAlpha;
varying vec3 vColour;
varying vec3 vWorld;

${shapesGlsl}
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float r = length(p);
	vec3 colour = vColour;
	float alpha = 0.0;
	if (vKind < 0.5) {
		// A bubble: clear in the middle, with a bright rim and a highlight.
		float rim = smoothstep(0.6, 0.95, r) * smoothstep(1.0, 0.92, r);
		float shine = smoothstep(0.32, 0.0, length(p - vec2(-0.35, -0.38)));
		alpha = rim * 0.75 + shine * 0.9 + smoothstep(1.0, 0.0, r) * 0.08;
		colour = mix(colour, vec3(1.0), shine);
	} else if (vKind < 1.5) {
		alpha = star(p, colour);
	} else if (vKind < 2.5) {
		alpha = heart(p, colour);
	} else if (vKind < 3.5) {
		// Ink: a soft, dark cloud.
		alpha = smoothstep(1.0, 0.1, r) * 0.85;
	} else if (vKind < 4.5) {
		alpha = pellet(p, colour);
	} else {
		alpha = ring(p);
	}
	alpha *= vAlpha;
	if (alpha < 0.01) discard;
	vec3 seen = underwater(colour, vWorld, 0.5);
	// At night stars, hearts, food and rings stay bright; bubbles and ink darken with the water.
	bool dark = vKind < 0.5 || abs(vKind - 3.0) < 0.5;
	if (!dark) seen = mix(seen, colour, nightAt(vWorld));
	gl_FragColor = vec4(seen, alpha);
	#include <colorspace_fragment>
}
`;

export class Effects {
	readonly points: THREE.Points;
	readonly material: THREE.ShaderMaterial;
	private readonly particles: Particle[] = [];
	private readonly dots: Dots;

	constructor() {
		this.material = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: { ...water, uScale: { value: 500 } },
			transparent: true,
			depthWrite: false
		});
		this.dots = new Dots(MAX, this.material);
		this.points = this.dots.points;
	}

	setScale(pixelsPerUnit: number) {
		this.material.uniforms.uScale.value = pixelsPerUnit;
	}

	private add(
		kind: Kind,
		at: THREE.Vector3,
		look: Pick<Particle, 'velocity' | 'life' | 'size' | 'colour'> & Partial<typeof PLAIN>
	) {
		if (this.particles.length >= MAX - 200) this.particles.shift();
		this.particles.push({ ...PLAIN, ...look, kind, position: at.clone(), age: 0 });
	}

	bubbles(at: THREE.Vector3, count: number, spread: number) {
		for (let i = 0; i < count; i++) {
			const where = spot
				.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
				.multiplyScalar(spread * 2)
				.add(at);
			this.add(Kind.Bubble, where, {
				velocity: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.4, 0),
				life: 3 + Math.random() * 3,
				size: 0.06 + Math.random() * 0.14,
				colour: bubbleColour,
				rise: 0.5,
				drag: 0.6,
				wobble: 0.6 + Math.random()
			});
		}
	}

	sparkles(at: THREE.Vector3, count: number, kind: keyof typeof SPARKLES = 'star') {
		const { colours, speed, life, size, ...look } = SPARKLES[kind];
		for (let i = 0; i < count; i++) {
			const direction = new THREE.Vector3(
				Math.random() - 0.5,
				Math.random() - 0.3,
				(Math.random() - 0.5) * 0.4
			).normalize();
			this.add(look.kind, at, {
				velocity: direction.multiplyScalar(speed()),
				life: life(),
				size: size(),
				colour: new THREE.Color(colours[i % colours.length]),
				rise: look.rise,
				drag: look.drag
			});
		}
	}

	ink(at: THREE.Vector3) {
		for (let i = 0; i < 26; i++) {
			const direction = new THREE.Vector3(
				Math.random() - 0.5,
				Math.random() - 0.5,
				Math.random() - 0.5
			).normalize();
			this.add(Kind.Ink, at.clone().addScaledVector(direction, 0.2), {
				velocity: direction.multiplyScalar(0.5 + Math.random() * 1.2),
				life: 2.5 + Math.random() * 1.5,
				size: 0.35 + Math.random() * 0.4,
				grow: 0.5,
				colour: new THREE.Color(i % 3 ? '#1d1838' : '#3a2a66'),
				drag: 1.6
			});
		}
	}

	ring(at: THREE.Vector3) {
		this.add(Kind.Ring, at, {
			velocity: new THREE.Vector3(),
			life: 0.7,
			size: 0.2,
			grow: 2.6,
			colour: ringColour
		});
	}

	update(dt: number, time: number, food: Food[]) {
		this.dots.clear();
		let kept = 0;
		for (const p of this.particles) {
			p.age += dt;
			if (p.age >= p.life) continue;
			this.particles[kept++] = p;
			p.velocity.multiplyScalar(Math.exp(-dt * p.drag));
			p.velocity.y += p.rise * dt;
			p.position.addScaledVector(p.velocity, dt);
			if (p.wobble) p.position.x += Math.sin(time * 3 * p.wobble + p.life * 7) * dt * 0.15;
			const k = p.age / p.life;
			let alpha = Math.min(1, p.age * 8) * (1 - k * k);
			if (p.kind === Kind.Bubble)
				alpha = Math.min(1, p.age * 4) * (p.position.y > 5 ? 0 : 1) * (1 - Math.pow(k, 4));
			this.dots.add(p.position, p.size * (1 + p.grow * k), p.kind, alpha, p.colour);
		}
		this.particles.length = kept;
		for (const pellet of food) {
			if (pellet.eaten) continue;
			const alpha = Math.min(1, pellet.age * 6) * clamp01((FOOD_LIFE - pellet.age) / 2);
			this.dots.add(pellet.position, 0.13, Kind.Food, alpha, foodColour);
		}
		this.dots.commit();
	}
}

const foodColour = new THREE.Color('#ffa23a');
const bubbleColour = new THREE.Color('#d8f6ff');
const ringColour = new THREE.Color('#e8fbff');
/** Where the next bubble starts: `add` copies it. */
const spot = new THREE.Vector3();
