// Small things in a land world, all in one draw call: falling snow and leaves, twinkling stars, dust and embers in
// the air, butterflies, raindrops, and what a touch makes: sparkles, hearts, a puff, a ring on water, and the food.
// Each particle is a point, and the shader draws its shape.

import * as THREE from 'three';
import type { Food } from '#lib/engine/board.ts';
import { Dots } from '#lib/engine/dots.ts';
import { shapesGlsl } from '#lib/engine/glsl.ts';
import { clamp01 } from '#lib/maths.ts';

export const Kind = {
	Snow: 0,
	Leaf: 1,
	Star: 2,
	Sparkle: 3,
	Heart: 4,
	Puff: 5,
	Pellet: 6,
	Carrot: 7,
	Ring: 8,
	Ember: 9,
	Dust: 10,
	Rain: 11,
	Butterfly: 12
} as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

/** The colours of the hearts something happy gives. */
export const HEARTS = ['#ff6fb1', '#ff8fa3'];

/** How long food lies about, in seconds, if no one eats it; it fades over the last one. */
export const FOOD_LIFE = 15;

/** Food in a land world: it's thrown up a little as it's dropped, and it's one of the world's own kinds. */
export type Morsel = Food & {
	velocity: THREE.Vector3;
	/** Resting on the ground (or the water), where walkers can reach it. */
	landed: boolean;
	colour: THREE.Color;
	kind: Kind;
};

type Particle = {
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	age: number;
	life: number;
	size: number;
	grow: number;
	kind: Kind;
	colour: THREE.Color;
	/** Pull downwards, in units per second squared; negative rises. */
	gravity: number;
	drag: number;
	/** How much it sways from side to side as it falls, like a snowflake or a leaf. */
	sway: number;
	phase: number;
	/** Ambient particles start over at the top instead of dying. */
	ambient: boolean;
};

const MAX = 2400;

const vertexShader = /* glsl */ `
attribute float aSize;
attribute float aKind;
attribute float aAlpha;
attribute float aSpin;
attribute vec3 aColour;
uniform float uScale;
varying float vKind;
varying float vAlpha;
varying float vSpin;
varying vec3 vColour;
varying float vFog;
uniform float uFogNear;
uniform float uFogFar;
void main() {
	vec4 view = viewMatrix * modelMatrix * vec4(position, 1.0);
	vKind = aKind;
	vAlpha = aAlpha;
	vSpin = aSpin;
	vColour = aColour;
	vFog = smoothstep(uFogNear, uFogFar, -view.z);
	gl_PointSize = aSize * uScale / max(0.5, -view.z);
	gl_Position = projectionMatrix * view;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uFog;
uniform float uNight;
varying float vKind;
varying float vAlpha;
varying float vSpin;
varying vec3 vColour;
varying float vFog;

${shapesGlsl}
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float c = cos(vSpin);
	float s = sin(vSpin);
	vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
	float r = length(p);
	vec3 colour = vColour;
	float alpha = 0.0;
	float k = vKind;
	if (k < 0.5) {
		// Snow: a soft white flake.
		alpha = smoothstep(1.0, 0.2, r);
	} else if (k < 1.5) {
		// A leaf: a pointed oval with a vein, turning as it falls.
		float leaf = length(vec2(q.x * 1.9, q.y)) + abs(q.x) * 0.4;
		alpha = smoothstep(0.95, 0.85, leaf);
		colour *= 0.8 + 0.25 * smoothstep(0.12, 0.0, abs(q.x));
	} else if (k < 2.5) {
		// A far star: a point of light.
		alpha = smoothstep(1.0, 0.0, r);
		alpha *= alpha;
	} else if (k < 3.5) {
		alpha = star(p, colour);
	} else if (k < 4.5) {
		alpha = heart(p, colour);
	} else if (k < 5.5) {
		// A puff: a soft cloud of snow or dust.
		alpha = smoothstep(1.0, 0.0, r) * 0.7;
	} else if (k < 6.5) {
		// A berry or a crumb.
		alpha = pellet(p, colour);
	} else if (k < 7.5) {
		// A carrot: an orange point with green leaves on top.
		float body = step(abs(q.x), (0.9 - q.y) * 0.24) * step(-0.45, q.y) * step(q.y, 0.9);
		float leaves = smoothstep(0.3, 0.2, length(vec2(q.x * 1.6, q.y + 0.62)));
		alpha = max(body, leaves);
		colour = leaves > body ? vec3(0.3, 0.7, 0.25) : colour * (0.85 + 0.2 * step(0.0, sin(q.y * 26.0)));
	} else if (k < 8.5) {
		alpha = ring(p);
	} else if (k < 9.5) {
		// An ember: a hot spark.
		alpha = smoothstep(1.0, 0.0, r);
		colour = mix(colour, vec3(1.0, 0.95, 0.7), smoothstep(0.4, 0.0, r));
	} else if (k < 10.5) {
		// Dust: a soft brown speck.
		alpha = smoothstep(1.0, 0.1, r) * 0.6;
	} else if (k < 11.5) {
		// A raindrop: a short streak.
		alpha = smoothstep(0.16, 0.03, abs(p.x)) * smoothstep(1.0, 0.35, abs(p.y)) * 0.75;
	} else {
		// A butterfly, its wings opening and closing (the spin is how far): two lobes a side and a dark body.
		float open = 0.2 + 0.8 * abs(sin(vSpin));
		vec2 w = vec2(abs(p.x) / open, p.y);
		float upper = length((w - vec2(0.48, -0.22)) / vec2(0.5, 0.5));
		float lower = length((w - vec2(0.36, 0.38)) / vec2(0.34, 0.32));
		float wing = min(upper, lower);
		float wings = smoothstep(1.0, 0.88, wing) * step(0.05, abs(p.x));
		float body = smoothstep(0.09, 0.05, abs(p.x)) * smoothstep(0.75, 0.6, abs(p.y));
		alpha = max(wings, body);
		colour = body > wings ? vec3(0.22, 0.16, 0.12) : vColour * mix(1.1, 0.7, smoothstep(0.55, 1.0, wing));
	}
	alpha *= vAlpha;
	if (alpha < 0.01) discard;
	// At night what doesn't shine by itself goes dim and blue; stars, sparkles, hearts and embers shine on.
	bool shines = (k > 1.5 && k < 4.5) || (k > 8.5 && k < 9.5);
	if (!shines) colour *= mix(vec3(1.0), vec3(0.4, 0.46, 0.68), uNight);
	gl_FragColor = vec4(mix(colour, uFog, vFog * 0.8), alpha);
	#include <colorspace_fragment>
}
`;

export class Particles {
	readonly points: THREE.Points;
	readonly material: THREE.ShaderMaterial;
	private readonly particles: Particle[] = [];
	private readonly dots: Dots;
	/** Wind from a finger's drag, which the air's particles drift with. */
	readonly wind = new THREE.Vector3();

	constructor(fog: THREE.Color, near: number, far: number) {
		this.material = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: {
				uScale: { value: 500 },
				uFog: { value: fog },
				/** Night, from 0 to 1, which dims what doesn't shine by itself. */
				uNight: { value: 0 },
				uFogNear: { value: near },
				uFogFar: { value: far }
			},
			transparent: true,
			depthWrite: false
		});
		this.dots = new Dots(MAX, this.material);
		this.points = this.dots.points;
	}

	setScale(pixelsPerUnit: number) {
		this.material.uniforms.uScale.value = pixelsPerUnit;
	}

	add(
		kind: Kind,
		position: THREE.Vector3,
		colour: THREE.ColorRepresentation,
		options: Partial<Omit<Particle, 'kind' | 'position' | 'colour' | 'age'>>
	) {
		if (this.particles.length >= MAX) return;
		this.particles.push({
			position: position.clone(),
			velocity: options.velocity?.clone() ?? new THREE.Vector3(),
			age: 0,
			life: options.life ?? 1.5,
			size: options.size ?? 0.2,
			grow: options.grow ?? 0,
			kind,
			colour: new THREE.Color(colour),
			gravity: options.gravity ?? 0,
			drag: options.drag ?? 1,
			sway: options.sway ?? 0,
			phase: options.phase ?? Math.random() * 100,
			ambient: options.ambient ?? false
		});
	}

	/** A burst where something happened: `count` particles flying out in all directions. */
	burst(
		kind: Kind,
		at: THREE.Vector3,
		colours: THREE.ColorRepresentation[],
		count: number,
		{
			size,
			speed = 1.5,
			life = 1.1,
			gravity = 0
		}: { size: number; speed?: number; life?: number; gravity?: number }
	) {
		for (let i = 0; i < count; i++) {
			const direction = new THREE.Vector3(
				Math.random() - 0.5,
				Math.random() - 0.3,
				(Math.random() - 0.5) * 0.6
			).normalize();
			this.add(kind, at, colours[i % colours.length], {
				velocity: direction.multiplyScalar(speed * (0.4 + Math.random() * 0.8)),
				size: size * (0.7 + Math.random() * 0.6),
				life: life * (0.7 + Math.random() * 0.6),
				gravity,
				drag: 2.2
			});
		}
	}

	ring(at: THREE.Vector3) {
		this.add(Kind.Ring, at, '#ffffff', { size: 0.4, grow: 2.4, life: 1.1 });
		this.add(Kind.Ring, at, '#ffffff', { size: 0.2, grow: 1.6, life: 1 });
	}

	update(dt: number, time: number, food: Morsel[]) {
		let kept = 0;
		for (const p of this.particles) {
			p.age += dt;
			if (p.age >= p.life && !p.ambient) continue;
			this.particles[kept++] = p;
			p.velocity.y -= p.gravity * dt;
			p.velocity.multiplyScalar(Math.exp(-dt * p.drag));
			p.position.addScaledVector(p.velocity, dt);
			if (p.sway) {
				p.position.x += Math.sin(time * 1.3 + p.phase) * p.sway * dt;
				p.position.z += Math.cos(time * 0.9 + p.phase) * p.sway * 0.5 * dt;
			}
			if (p.kind === Kind.Butterfly) p.position.y += Math.sin(time * 2.3 + p.phase) * 0.45 * dt;
			if (p.ambient) p.position.addScaledVector(this.wind, dt);
		}
		this.particles.length = kept;
		this.dots.clear();
		for (const p of this.particles) {
			const k = Math.min(1, p.age / p.life);
			let alpha = 1;
			if (!p.ambient) alpha = k < 0.1 ? k / 0.1 : 1 - Math.max(0, (k - 0.6) / 0.4);
			if (p.kind === Kind.Star) alpha = 0.55 + 0.45 * Math.sin(time * 2.2 + p.phase);
			const turning = p.kind === Kind.Leaf ? 1.2 : p.kind === Kind.Butterfly ? 9 : 0;
			this.dots.add(
				p.position,
				p.size * (1 + p.grow * k),
				p.kind,
				alpha,
				p.colour,
				p.phase + time * turning
			);
		}
		for (const pellet of food) {
			const fade = Math.min(1, pellet.age * 4) * clamp01(FOOD_LIFE - pellet.age);
			const size = pellet.kind === Kind.Carrot ? 0.34 : 0.2;
			this.dots.add(pellet.position, size, pellet.kind, fade, pellet.colour);
		}
		this.dots.commit();
	}

	/** Particles of the air that live for good: they're moved back up, or to the other side, by the stage. */
	*ambient() {
		for (const p of this.particles) if (p.ambient) yield p;
	}
}
