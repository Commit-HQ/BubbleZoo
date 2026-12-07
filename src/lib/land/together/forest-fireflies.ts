// Fireflies for the forest's night (forest-night.ts): little warm lights that wander through the air, rise a
// little and pulse softly, all of them one drawing for the graphics. A firefly lit by a child's tap starts at its
// brightest, right where the finger landed, so the child sees their own tap counted; the others light up gently
// here and there. They glow a warm yellow by day as well as by night, and the dusk makes them stand out.

import * as THREE from 'three';
import type { Host } from '../happenings.ts';

/** The most fireflies there can be at once: a few hundred, so the shared particles stay free for the rest. */
const MAX = 320;
/** How long a firefly takes to light up, and to go out at the end of its life, in seconds. */
const LIGHT = 0.35;
const OUT = 1.2;

type Fly = {
	position: THREE.Vector3;
	/** Its own slow way through the air, units a second. */
	drift: THREE.Vector3;
	age: number;
	life: number;
	size: number;
	phase: number;
	/** How fast it pulses, in radians a second. */
	pace: number;
	/** Lit by a tap: it starts at once, at its brightest. */
	tapped: boolean;
};

const vertexShader = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
void main() {
	vec4 view = modelViewMatrix * vec4(position, 1.0);
	vAlpha = aAlpha;
	gl_PointSize = aSize * uScale / max(0.5, -view.z);
	gl_Position = projectionMatrix * view;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uGlow;
uniform vec3 uCore;
varying float vAlpha;
void main() {
	float r = length(gl_PointCoord * 2.0 - 1.0);
	float halo = pow(smoothstep(1.0, 0.0, r), 1.5) * 0.85;
	float core = smoothstep(0.34, 0.18, r);
	float alpha = max(halo, core) * vAlpha;
	if (alpha < 0.01) discard;
	gl_FragColor = vec4(mix(uGlow, uCore, core), alpha);
	#include <colorspace_fragment>
}
`;

export class Fireflies {
	private readonly flies: Fly[] = [];
	private readonly geometry = new THREE.BufferGeometry();
	private readonly material: THREE.ShaderMaterial;
	private readonly points: THREE.Points;
	private readonly position = new Float32Array(MAX * 3);
	private readonly size = new Float32Array(MAX);
	private readonly alpha = new Float32Array(MAX);
	private time = 0;

	constructor(private readonly host: Host) {
		const attribute = (array: Float32Array, size: number) =>
			new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
		this.geometry.setAttribute('position', attribute(this.position, 3));
		this.geometry.setAttribute('aSize', attribute(this.size, 1));
		this.geometry.setAttribute('aAlpha', attribute(this.alpha, 1));
		this.material = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: {
				uScale: { value: 500 },
				uGlow: { value: new THREE.Color('#ffd23a') },
				uCore: { value: new THREE.Color('#fffdea') }
			},
			transparent: true,
			depthWrite: false
		});
		this.points = new THREE.Points(this.geometry, this.material);
		this.points.frustumCulled = false;
		this.points.renderOrder = 3;
		this.points.visible = false;
		host.scene.add(this.points);
	}

	get count() {
		return this.flies.length;
	}

	/** A firefly at `at`, living `life` seconds, `rise` units a second upwards as it wanders. */
	add(at: THREE.Vector3, { life = 5, size = 0.4, rise = 0.15, tapped = false } = {}) {
		if (this.flies.length >= MAX) return;
		this.flies.push({
			position: at.clone(),
			drift: new THREE.Vector3(
				(Math.random() - 0.5) * 0.3,
				rise * (0.6 + Math.random() * 0.8),
				(Math.random() - 0.5) * 0.2
			),
			age: 0,
			life,
			size,
			// A tapped one is at the top of its pulse now.
			phase: tapped ? 0 : Math.random() * Math.PI * 2,
			pace: 1.6 + Math.random() * 1.4,
			tapped
		});
	}

	/** Moves them on; `fade`, 0 to 1, dims them all, as the level falls or the dawn comes. */
	update(dt: number, fade: number) {
		if (!this.flies.length) {
			this.points.visible = false;
			return;
		}
		this.time += dt;
		const t = this.time;
		for (let i = this.flies.length - 1; i >= 0; i--) {
			const fly = this.flies[i];
			fly.age += dt;
			if (fly.age >= fly.life) {
				this.flies.splice(i, 1);
				continue;
			}
			const p = fly.position;
			p.addScaledVector(fly.drift, dt);
			// Wandering this way and that, as fireflies do.
			p.x += Math.sin(t * 0.9 + fly.phase * 3.1) * 0.35 * dt;
			p.y += Math.cos(t * 1.3 + fly.phase * 1.7) * 0.25 * dt;
			p.z += Math.sin(t * 0.7 + fly.phase * 2.3) * 0.2 * dt;
		}
		const n = this.flies.length;
		for (let i = 0; i < n; i++) {
			const fly = this.flies[i];
			const lit = fly.tapped ? 1 : Math.min(1, fly.age / LIGHT);
			const out = Math.min(1, (fly.life - fly.age) / OUT);
			const pulse = 0.5 + 0.5 * Math.cos(fly.age * fly.pace + fly.phase);
			this.position[i * 3] = fly.position.x;
			this.position[i * 3 + 1] = fly.position.y;
			this.position[i * 3 + 2] = fly.position.z;
			this.size[i] = fly.size * (0.85 + 0.15 * pulse);
			this.alpha[i] = lit * out * fade * (0.4 + 0.6 * pulse * pulse);
		}
		this.geometry.setDrawRange(0, n);
		for (const name of ['position', 'aSize', 'aAlpha']) {
			const attribute = this.geometry.getAttribute(name) as THREE.BufferAttribute;
			attribute.clearUpdateRanges();
			attribute.addUpdateRange(0, n * attribute.itemSize);
			attribute.needsUpdate = true;
		}
		// As big on the screen as the world's own small things are.
		this.material.uniforms.uScale.value = this.host.particles.material.uniforms.uScale.value;
		this.points.visible = n > 0 && fade > 0;
	}

	clear() {
		this.flies.length = 0;
		this.points.visible = false;
	}

	dispose() {
		this.clear();
		this.geometry.dispose();
		this.material.dispose();
		this.points.removeFromParent();
	}
}
