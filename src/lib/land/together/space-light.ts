// Light in space, drawn cheaply for space's group events (space.ts): many streaks, glows, stars or beams of
// light, each kind in one instanced draw call, added onto the sky so they shine. A meteor is a streak with a
// glow at its head; a constellation is stars joined by beams. Each frame the event puts what it shows now
// (`clear`, `put`, `show`), so nothing is kept per piece but a few numbers.

import * as THREE from 'three';

/** A streak trails behind its head along −x; a glow is round, or a twinkling star; a beam runs along +x. */
export type Look = 'streak' | 'glow' | 'beam';

const vertexShader = /* glsl */ `
attribute float aAlpha;
attribute float aSpark;
varying vec2 vUv;
varying float vAlpha;
varying float vSpark;
varying vec3 vColour;
void main() {
	vUv = uv;
	vAlpha = aAlpha;
	vSpark = aSpark;
	#ifdef USE_INSTANCING_COLOR
	vColour = instanceColor;
	#else
	vColour = vec3(1.0);
	#endif
	gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const ending = /* glsl */ `
	gl_FragColor = vec4(colour, alpha * vAlpha);
	#include <colorspace_fragment>
}
`;

const fragments: Record<Look, string> = {
	// As a shooting star's (happenings.ts): narrow at the tail, white at the head, fading behind it.
	streak: /* glsl */ `
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
void main() {
	float t = vUv.x;
	float y = abs(vUv.y - 0.5) * 2.0;
	float width = mix(0.12, 1.0, t);
	float alpha = smoothstep(width, width * 0.25, y) * pow(t, 1.6);
	vec3 colour = mix(vColour, vec3(1.0), smoothstep(0.78, 1.0, t) * (1.0 - y));
${ending}`,
	// A soft round glow with a bright middle; with `spark`, a star twinkling with four long points.
	glow: /* glsl */ `
varying vec2 vUv;
varying float vAlpha;
varying float vSpark;
varying vec3 vColour;
void main() {
	vec2 p = vUv * 2.0 - 1.0;
	float r = length(p);
	float halo = pow(max(0.0, 1.0 - r), 2.0) * 0.6;
	float core = smoothstep(0.3, 0.06, r);
	float points = max(0.0, 1.0 - abs(p.x * p.y) * 28.0 - r) * vSpark;
	float alpha = clamp(halo + core * (0.45 + 0.55 * vSpark) + points, 0.0, 1.0);
	vec3 colour = mix(vColour, vec3(1.0), clamp(core + points * 0.6, 0.0, 1.0) * 0.85);
${ending}`,
	// A line of light, soft at its sides with a white middle.
	beam: /* glsl */ `
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
void main() {
	float y = abs(vUv.y - 0.5) * 2.0;
	float soft = smoothstep(1.0, 0.0, y);
	float core = smoothstep(0.4, 0.0, y);
	float alpha = clamp(soft * soft * 0.75 + core * 0.6, 0.0, 1.0);
	vec3 colour = mix(vColour, vec3(1.0), core * 0.7);
${ending}`
};

const matrix = new THREE.Matrix4();

/** Up to `capacity` pieces of light of one look, in one draw call; none drawn when there are none. */
export class Lights {
	readonly mesh: THREE.InstancedMesh;
	private readonly alpha: THREE.InstancedBufferAttribute;
	private readonly spark: THREE.InstancedBufferAttribute;
	private count = 0;

	constructor(
		readonly capacity: number,
		look: Look
	) {
		const geometry = new THREE.PlaneGeometry(1, 1);
		if (look === 'streak') geometry.translate(-0.5, 0, 0);
		if (look === 'beam') geometry.translate(0.5, 0, 0);
		const attribute = () =>
			new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(
				THREE.DynamicDrawUsage
			);
		this.alpha = attribute();
		this.spark = attribute();
		geometry.setAttribute('aAlpha', this.alpha);
		geometry.setAttribute('aSpark', this.spark);
		const material = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader: fragments[look],
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending
		});
		this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
		this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
		this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
		this.mesh.frustumCulled = false;
		this.mesh.count = 0;
		this.mesh.visible = false;
	}

	/** How many are put this frame. */
	get size() {
		return this.count;
	}

	/** Starts the frame's drawing over. */
	clear() {
		this.count = 0;
	}

	/**
	 * One more piece of light at `at`, turned by `angle` (radians), `length` long and `width` wide, `alpha` lit,
	 * and, for a glow, twinkling with points by `spark`.
	 */
	put(
		at: THREE.Vector3,
		angle: number,
		length: number,
		width: number,
		colour: THREE.Color,
		alpha: number,
		spark = 0
	) {
		if (this.count >= this.capacity || alpha <= 0.004 || length <= 0) return;
		const i = this.count++;
		const c = Math.cos(angle);
		const s = Math.sin(angle);
		matrix.set(
			c * length,
			-s * width,
			0,
			at.x,
			s * length,
			c * width,
			0,
			at.y,
			0,
			0,
			1,
			at.z,
			0,
			0,
			0,
			1
		);
		this.mesh.setMatrixAt(i, matrix);
		this.mesh.setColorAt(i, colour);
		this.alpha.setX(i, Math.min(1, alpha));
		this.spark.setX(i, spark);
	}

	/** Shows what was put since `clear`. */
	show() {
		this.mesh.count = this.count;
		this.mesh.visible = this.count > 0;
		if (!this.count) return;
		this.mesh.instanceMatrix.needsUpdate = true;
		this.mesh.instanceColor!.needsUpdate = true;
		this.alpha.needsUpdate = true;
		this.spark.needsUpdate = true;
	}

	dispose() {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		(this.mesh.material as THREE.Material).dispose();
		this.mesh.dispose();
	}
}

/** Half the width and half the height of what the camera sees at depth z, in the world's units. */
export function view(
	host: { halfWidth(z: number): number; camera: THREE.PerspectiveCamera },
	z: number
) {
	const width = host.halfWidth(z);
	return { width, height: width / host.camera.aspect };
}

/** How far from (x, y), along (dx, dy), the edge of a box ±w by ±h is, going out of it. */
export function toEdge(x: number, y: number, dx: number, dy: number, w: number, h: number) {
	const across = dx > 1e-6 ? (w - x) / dx : dx < -1e-6 ? (-w - x) / dx : Infinity;
	const up = dy > 1e-6 ? (h - y) / dy : dy < -1e-6 ? (-h - y) / dy : Infinity;
	return Math.max(0, Math.min(across, up));
}
