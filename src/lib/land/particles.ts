// Small things in a land world, all in one draw call: falling snow and
// leaves, fireflies, twinkling stars, dust and embers in the air, butterflies, raindrops, and what a touch
// makes: sparkles, hearts, a puff, a ring on water, and the food. Each particle is a point, and the shader draws
// its shape.

import * as THREE from 'three';

export const Kind = {
	Snow: 0,
	Leaf: 1,
	Firefly: 2,
	Star: 3,
	Sparkle: 4,
	Heart: 5,
	Puff: 6,
	Pellet: 7,
	Carrot: 8,
	Ring: 9,
	Ember: 10,
	Dust: 11,
	Rain: 12,
	Butterfly: 13
} as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

/** Food that a child drops with a touch, which the creatures go and eat. */
export type Food = {
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	age: number;
	eaten: boolean;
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

float heart(vec2 p) {
	p.y = -p.y + 0.15;
	p *= 1.25;
	float a = atan(p.x, p.y) / 3.14159;
	float r = length(p);
	float h = abs(a);
	float d = (13.0 * h - 22.0 * h * h + 10.0 * h * h * h) / (6.0 - 5.0 * h);
	return smoothstep(0.02, -0.02, r - d * 0.55);
}

float star(vec2 p, float r) {
	return clamp(max(0.0, 1.0 - abs(p.x * p.y) * 18.0 - r * 0.9) * 1.6 + smoothstep(0.55, 0.0, r) * 0.6, 0.0, 1.0);
}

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
		// A firefly: a warm glow with a bright middle.
		alpha = smoothstep(1.0, 0.0, r) * 0.8;
		colour = mix(colour, vec3(1.0), smoothstep(0.3, 0.0, r));
	} else if (k < 3.5) {
		// A far star: a point of light.
		alpha = smoothstep(1.0, 0.0, r);
		alpha *= alpha;
	} else if (k < 4.5) {
		alpha = star(p, r);
		colour = mix(colour, vec3(1.0), smoothstep(0.35, 0.0, r));
	} else if (k < 5.5) {
		alpha = heart(p);
		colour = mix(colour, vec3(1.0), smoothstep(0.25, 0.0, length(p - vec2(-0.25, -0.2))) * 0.6);
	} else if (k < 6.5) {
		// A puff: a soft cloud of snow or dust.
		alpha = smoothstep(1.0, 0.0, r) * 0.7;
	} else if (k < 7.5) {
		// A pellet of food, a berry or a crumb, with a highlight.
		alpha = smoothstep(1.0, 0.8, r);
		colour = mix(colour * 0.75, colour, smoothstep(0.9, 0.2, length(p + vec2(0.25, 0.3))));
		colour = mix(colour, vec3(1.0), smoothstep(0.3, 0.0, length(p - vec2(-0.3, -0.35))) * 0.8);
	} else if (k < 8.5) {
		// A carrot: an orange point with green leaves on top.
		float body = step(abs(q.x), (0.9 - q.y) * 0.24) * step(-0.45, q.y) * step(q.y, 0.9);
		float leaves = smoothstep(0.3, 0.2, length(vec2(q.x * 1.6, q.y + 0.62)));
		alpha = max(body, leaves);
		colour = leaves > body ? vec3(0.3, 0.7, 0.25) : colour * (0.85 + 0.2 * step(0.0, sin(q.y * 26.0)));
	} else if (k < 9.5) {
		// A ring on the water where a finger touched.
		alpha = smoothstep(0.78, 0.9, r) * smoothstep(1.0, 0.92, r);
	} else if (k < 10.5) {
		// An ember: a hot spark.
		alpha = smoothstep(1.0, 0.0, r);
		colour = mix(colour, vec3(1.0, 0.95, 0.7), smoothstep(0.4, 0.0, r));
	} else if (k < 11.5) {
		// Dust: a soft brown speck.
		alpha = smoothstep(1.0, 0.1, r) * 0.6;
	} else if (k < 12.5) {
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
	// At night what doesn't shine by itself goes dim and blue; fireflies, stars, sparkles, hearts and embers shine on.
	bool shines = (k > 1.5 && k < 5.5) || (k > 9.5 && k < 10.5);
	if (!shines) colour *= mix(vec3(1.0), vec3(0.4, 0.46, 0.68), uNight);
	gl_FragColor = vec4(mix(colour, uFog, vFog * 0.8), alpha);
	#include <colorspace_fragment>
}
`;

export class Particles {
	readonly points: THREE.Points;
	readonly material: THREE.ShaderMaterial;
	private readonly particles: Particle[] = [];
	private readonly geometry = new THREE.BufferGeometry();
	private readonly position = new Float32Array(MAX * 3);
	private readonly size = new Float32Array(MAX);
	private readonly kind = new Float32Array(MAX);
	private readonly alpha = new Float32Array(MAX);
	private readonly spin = new Float32Array(MAX);
	private readonly colour = new Float32Array(MAX * 3);
	/** Wind from a finger's drag, which the air's particles drift with. */
	readonly wind = new THREE.Vector3();

	constructor(fog: THREE.Color, near: number, far: number) {
		const attribute = (array: Float32Array, size: number) =>
			new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
		this.geometry.setAttribute('position', attribute(this.position, 3));
		this.geometry.setAttribute('aSize', attribute(this.size, 1));
		this.geometry.setAttribute('aKind', attribute(this.kind, 1));
		this.geometry.setAttribute('aAlpha', attribute(this.alpha, 1));
		this.geometry.setAttribute('aSpin', attribute(this.spin, 1));
		this.geometry.setAttribute('aColour', attribute(this.colour, 3));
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
		this.points = new THREE.Points(this.geometry, this.material);
		this.points.frustumCulled = false;
		this.points.renderOrder = 2;
	}

	setScale(pixelsPerUnit: number) {
		this.material.uniforms.uScale.value = pixelsPerUnit;
	}

	add(
		kind: Kind,
		position: THREE.Vector3,
		colour: THREE.ColorRepresentation,
		options: Partial<Omit<Particle, 'kind' | 'position' | 'colour'>> = {}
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
		{ speed = 1.5, size = 0.22, life = 1.1, gravity = 0 } = {}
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
		this.add(Kind.Ring, at, '#ffffff', { size: 0.2, grow: 1.6, life: 1.0, phase: 0 });
	}

	update(dt: number, time: number, food: Food[]) {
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
		let n = 0;
		for (const p of this.particles) {
			const k = Math.min(1, p.age / p.life);
			let alpha = 1;
			if (!p.ambient) alpha = k < 0.1 ? k / 0.1 : 1 - Math.max(0, (k - 0.6) / 0.4);
			if (p.kind === Kind.Star) alpha = 0.55 + 0.45 * Math.sin(time * 2.2 + p.phase);
			if (p.kind === Kind.Firefly) alpha = Math.max(0, Math.sin(time * 1.6 + p.phase)) ** 2;
			const size = p.size * (1 + p.grow * k);
			n = this.write(
				n,
				p.position,
				size,
				p.kind,
				alpha,
				p.colour,
				p.phase + time * (p.kind === Kind.Leaf ? 1.2 : p.kind === Kind.Butterfly ? 9 : 0)
			);
		}
		for (const pellet of food) {
			const fade =
				Math.min(1, pellet.age * 4) * (pellet.age > 14 ? Math.max(0, 1 - (pellet.age - 14)) : 1);
			n = this.write(
				n,
				pellet.position,
				pellet.kind === Kind.Carrot ? 0.34 : 0.2,
				pellet.kind,
				fade,
				pellet.colour,
				0
			);
		}
		this.geometry.setDrawRange(0, n);
		for (const name of ['position', 'aSize', 'aKind', 'aAlpha', 'aSpin', 'aColour']) {
			const attribute = this.geometry.getAttribute(name) as THREE.BufferAttribute;
			attribute.clearUpdateRanges();
			attribute.addUpdateRange(0, n * attribute.itemSize);
			attribute.needsUpdate = true;
		}
	}

	/** Writes one point into slot `n`, if there's room, and returns the next free slot. */
	private write(
		n: number,
		position: THREE.Vector3,
		size: number,
		kind: Kind,
		alpha: number,
		colour: THREE.Color,
		spin: number
	) {
		if (n >= MAX) return n;
		this.position[n * 3] = position.x;
		this.position[n * 3 + 1] = position.y;
		this.position[n * 3 + 2] = position.z;
		this.size[n] = size;
		this.kind[n] = kind;
		this.alpha[n] = alpha;
		this.spin[n] = spin;
		this.colour[n * 3] = colour.r;
		this.colour[n * 3 + 1] = colour.g;
		this.colour[n * 3 + 2] = colour.b;
		return n + 1;
	}

	/** Particles of the air that live for good: they're moved back up, or to the other side, by the stage. */
	*ambient() {
		for (const p of this.particles) if (p.ambient) yield p;
	}

	dispose() {
		this.geometry.dispose();
		this.material.dispose();
	}
}
