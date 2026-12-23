// Fireflies for the forest's night (forest-night.ts): little warm lights that wander through the air, rise a
// little and pulse softly, all of them one drawing for the graphics. A firefly lit by a child's tap starts at its
// brightest, right where the finger landed, so the child sees their own tap counted; the others light up gently
// here and there. They glow a warm yellow by day as well as by night, and the dusk makes them stand out.

import * as THREE from 'three';
import { Dots, dotVertex } from '#lib/engine/dots.ts';
import type { Host } from '../happenings.ts';

/** The most fireflies there can be at once: a few hundred, so the shared particles stay free for the rest. */
const MAX = 320;
/** How long a firefly takes to light up, and to go out at the end of its life, in seconds. */
const LIGHT = 0.35;
const OUT = 1.2;
const GLOW = new THREE.Color('#ffd23a');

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

const fragmentShader = /* glsl */ `
uniform vec3 uCore;
varying float vAlpha;
varying vec3 vColour;
void main() {
	float r = length(gl_PointCoord * 2.0 - 1.0);
	float halo = pow(smoothstep(1.0, 0.0, r), 1.5) * 0.85;
	float core = smoothstep(0.34, 0.18, r);
	float alpha = max(halo, core) * vAlpha;
	if (alpha < 0.01) discard;
	gl_FragColor = vec4(mix(vColour, uCore, core), alpha);
	#include <colorspace_fragment>
}
`;

export class Fireflies {
	private readonly flies: Fly[] = [];
	private readonly material: THREE.ShaderMaterial;
	private readonly dots: Dots;
	private time = 0;

	constructor(host: Host) {
		this.material = new THREE.ShaderMaterial({
			vertexShader: dotVertex,
			fragmentShader,
			uniforms: {
				// As big on the screen as the world's own small things are.
				uScale: host.particles.material.uniforms.uScale,
				uCore: { value: new THREE.Color('#fffdea') }
			},
			transparent: true,
			depthWrite: false
		});
		this.dots = new Dots(MAX, this.material);
		this.dots.points.renderOrder = 3;
		host.scene.add(this.dots.points);
	}

	get count() {
		return this.flies.length;
	}

	/** A firefly at `at`, living `life` seconds, `rise` units a second upwards as it wanders. */
	add(
		at: THREE.Vector3,
		{
			life,
			size,
			rise,
			tapped = false
		}: { life: number; size: number; rise: number; tapped?: boolean }
	) {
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
		this.dots.clear();
		if (this.flies.length) this.time += dt;
		const t = this.time;
		let alight = 0;
		for (const fly of this.flies) {
			fly.age += dt;
			if (fly.age >= fly.life) continue;
			this.flies[alight++] = fly;
			const p = fly.position;
			p.addScaledVector(fly.drift, dt);
			// Wandering this way and that, as fireflies do.
			p.x += Math.sin(t * 0.9 + fly.phase * 3.1) * 0.35 * dt;
			p.y += Math.cos(t * 1.3 + fly.phase * 1.7) * 0.25 * dt;
			p.z += Math.sin(t * 0.7 + fly.phase * 2.3) * 0.2 * dt;
			const lit = fly.tapped ? 1 : Math.min(1, fly.age / LIGHT);
			const out = Math.min(1, (fly.life - fly.age) / OUT);
			const pulse = 0.5 + 0.5 * Math.cos(fly.age * fly.pace + fly.phase);
			const alpha = lit * out * fade * (0.4 + 0.6 * pulse * pulse);
			this.dots.add(p, fly.size * (0.85 + 0.15 * pulse), 0, alpha, GLOW);
		}
		this.flies.length = alight;
		this.dots.commit();
	}

	dispose() {
		this.dots.dispose();
		this.material.dispose();
	}
}
