// Small things in the sea, all in one draw call: bubbles, little stars, hearts, octopus ink, a ring on the
// water where a finger touches, and food pellets. Each particle is a point, and the shader draws its shape.

import * as THREE from 'three';
import type { Food } from './creature.ts';
import { waterGlsl } from './water.ts';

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

float heart(vec2 p) {
	p.y = -p.y + 0.15;
	p *= 1.25;
	float a = atan(p.x, p.y) / 3.14159;
	float r = length(p);
	float h = abs(a);
	float d = (13.0 * h - 22.0 * h * h + 10.0 * h * h * h) / (6.0 - 5.0 * h);
	return smoothstep(0.02, -0.02, r - d * 0.55);
}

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
		// A little star: four points and a glow.
		float star = max(0.0, 1.0 - abs(p.x * p.y) * 18.0 - r * 0.9);
		alpha = clamp(star * 1.6 + smoothstep(0.55, 0.0, r) * 0.6, 0.0, 1.0);
		colour = mix(colour, vec3(1.0), smoothstep(0.35, 0.0, r));
	} else if (vKind < 2.5) {
		alpha = heart(p);
		colour = mix(colour, vec3(1.0), smoothstep(0.25, 0.0, length(p - vec2(-0.25, -0.2))) * 0.6);
	} else if (vKind < 3.5) {
		// Ink: a soft, dark cloud.
		alpha = smoothstep(1.0, 0.1, r) * 0.85;
	} else if (vKind < 4.5) {
		// A food pellet with a highlight.
		alpha = smoothstep(1.0, 0.8, r);
		colour = mix(colour * 0.75, colour, smoothstep(0.9, 0.2, length(p + vec2(0.25, 0.3))));
		colour = mix(colour, vec3(1.0), smoothstep(0.3, 0.0, length(p - vec2(-0.3, -0.35))) * 0.8);
	} else {
		// A ring on the water where a finger touched.
		alpha = smoothstep(0.78, 0.9, r) * smoothstep(1.0, 0.92, r);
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
	private readonly particles: Particle[] = [];
	private readonly geometry = new THREE.BufferGeometry();
	private readonly position = new Float32Array(MAX * 3);
	private readonly size = new Float32Array(MAX);
	private readonly kind = new Float32Array(MAX);
	private readonly alpha = new Float32Array(MAX);
	private readonly colour = new Float32Array(MAX * 3);
	readonly material: THREE.ShaderMaterial;

	constructor(shared: Record<string, THREE.IUniform>) {
		const attribute = (array: Float32Array, size: number) =>
			new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
		this.geometry.setAttribute('position', attribute(this.position, 3));
		this.geometry.setAttribute('aSize', attribute(this.size, 1));
		this.geometry.setAttribute('aKind', attribute(this.kind, 1));
		this.geometry.setAttribute('aAlpha', attribute(this.alpha, 1));
		this.geometry.setAttribute('aColour', attribute(this.colour, 3));
		this.material = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: { ...shared, uScale: { value: 500 } },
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

	private add(
		kind: Kind,
		at: THREE.Vector3,
		options: Partial<Omit<Particle, 'kind' | 'position'>> = {}
	) {
		if (this.particles.length >= MAX - 200) this.particles.shift();
		this.particles.push({
			position: at.clone(),
			velocity: options.velocity ?? new THREE.Vector3(),
			age: 0,
			life: options.life ?? 2,
			size: options.size ?? 0.15,
			grow: options.grow ?? 0,
			kind,
			colour: options.colour ?? white,
			rise: options.rise ?? 0,
			drag: options.drag ?? 1,
			wobble: options.wobble ?? 0
		});
	}

	bubbles(at: THREE.Vector3, count: number, spread = 0.3) {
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

	sparkles(at: THREE.Vector3, count: number, kind: 'star' | 'heart' = 'star') {
		const palette =
			kind === 'heart'
				? ['#ff6fb1', '#ff5a5f', '#ff9ccc']
				: ['#ffe27a', '#ffffff', '#9ff0ff', '#ffc54d'];
		for (let i = 0; i < count; i++) {
			const direction = new THREE.Vector3(
				Math.random() - 0.5,
				Math.random() - 0.3,
				(Math.random() - 0.5) * 0.4
			).normalize();
			this.add(kind === 'heart' ? Kind.Heart : Kind.Star, at, {
				velocity: direction.multiplyScalar(
					kind === 'heart' ? 0.6 + Math.random() * 0.5 : 1.2 + Math.random() * 2
				),
				life: kind === 'heart' ? 1.6 + Math.random() : 0.8 + Math.random() * 0.8,
				size: kind === 'heart' ? 0.32 + Math.random() * 0.18 : 0.22 + Math.random() * 0.3,
				colour: new THREE.Color(palette[i % palette.length]),
				rise: kind === 'heart' ? 0.5 : 0,
				drag: kind === 'heart' ? 1.5 : 2.5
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
			life: 0.7,
			size: 0.2,
			grow: 2.6,
			colour: ringColour
		});
	}

	update(dt: number, time: number, food: Food[]) {
		let n = 0;
		for (const p of this.particles) {
			p.age += dt;
			if (p.age >= p.life) continue;
			this.particles[n] = p;
			p.velocity.multiplyScalar(Math.exp(-dt * p.drag));
			p.velocity.y += p.rise * dt;
			p.position.addScaledVector(p.velocity, dt);
			if (p.wobble) p.position.x += Math.sin(time * 3 * p.wobble + p.life * 7) * dt * 0.15;
			const k = p.age / p.life;
			let alpha = Math.min(1, p.age * 8) * (1 - k * k);
			if (p.kind === Kind.Bubble)
				alpha = Math.min(1, p.age * 4) * (p.position.y > 5 ? 0 : 1) * (1 - Math.pow(k, 4));
			this.write(n++, p.position, p.size * (1 + p.grow * k), p.kind, alpha, p.colour);
		}
		this.particles.length = n;
		for (const pellet of food) {
			if (pellet.eaten || n >= MAX) continue;
			const fade = pellet.age > 9 ? Math.max(0, 1 - (pellet.age - 9) / 2) : 1;
			this.write(
				n++,
				pellet.position,
				0.13,
				Kind.Food,
				Math.min(1, pellet.age * 6) * fade,
				foodColour
			);
		}
		this.geometry.setDrawRange(0, n);
		for (const name of ['position', 'aSize', 'aKind', 'aAlpha', 'aColour']) {
			const attribute = this.geometry.getAttribute(name) as THREE.BufferAttribute;
			attribute.clearUpdateRanges();
			attribute.addUpdateRange(0, n * attribute.itemSize);
			attribute.needsUpdate = true;
		}
	}

	private write(
		i: number,
		position: THREE.Vector3,
		size: number,
		kind: Kind,
		alpha: number,
		colour: THREE.Color
	) {
		this.position[i * 3] = position.x;
		this.position[i * 3 + 1] = position.y;
		this.position[i * 3 + 2] = position.z;
		this.size[i] = size;
		this.kind[i] = kind;
		this.alpha[i] = alpha;
		this.colour[i * 3] = colour.r;
		this.colour[i * 3 + 1] = colour.g;
		this.colour[i * 3 + 2] = colour.b;
	}

	dispose() {
		this.geometry.dispose();
		this.material.dispose();
	}
}

const foodColour = new THREE.Color('#ffa23a');
const bubbleColour = new THREE.Color('#d8f6ff');
const ringColour = new THREE.Color('#e8fbff');
const white = new THREE.Color(1, 1, 1);
/** Where the next bubble starts: `add` copies it. */
const spot = new THREE.Vector3();
