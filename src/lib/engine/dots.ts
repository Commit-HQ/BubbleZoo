// Many small things drawn in one go, as points: a world's particles, the bubbles and the sand going round a
// whirlpool, the glowing plankton, a forest's fireflies. Whoever has them moves them, and adds each of them again
// every frame; their material's shader draws their shape, from as many of these as it reads: `position`, `aSize`
// (in the world), `aKind`, `aAlpha`, `aSpin` and `aColour`.

import * as THREE from 'three';

/** What the shader can read of each dot, and how many numbers each of them is, one after another in one buffer. */
const PARTS = { position: 3, aSize: 1, aKind: 1, aAlpha: 1, aSpin: 1, aColour: 3 };
const STRIDE = 10;

/** The vertices of dots that differ only in their size, their colour, `vColour`, and how bright they are, `vAlpha`. */
export const dotVertex = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColour;
uniform float uScale;
varying float vAlpha;
varying vec3 vColour;
void main() {
	vec4 view = modelViewMatrix * vec4(position, 1.0);
	vAlpha = aAlpha;
	vColour = aColour;
	gl_PointSize = aSize * uScale / max(0.5, -view.z);
	gl_Position = projectionMatrix * view;
}
`;

export class Dots {
	readonly points: THREE.Points;
	private readonly geometry = new THREE.BufferGeometry();
	private readonly buffer: THREE.InterleavedBuffer;
	private count = 0;

	constructor(
		private readonly max: number,
		material: THREE.Material
	) {
		this.buffer = new THREE.InterleavedBuffer(new Float32Array(max * STRIDE), STRIDE);
		this.buffer.setUsage(THREE.DynamicDrawUsage);
		let offset = 0;
		for (const [name, size] of Object.entries(PARTS)) {
			this.geometry.setAttribute(
				name,
				new THREE.InterleavedBufferAttribute(this.buffer, size, offset)
			);
			offset += size;
		}
		// The dots take their turn among the other see-through things as if they were at the origin, rather than
		// wherever the first of them happened to be.
		this.geometry.boundingSphere = new THREE.Sphere();
		this.points = new THREE.Points(this.geometry, material);
		this.points.frustumCulled = false;
		this.points.renderOrder = 2;
		this.points.visible = false;
	}

	/** Starts a new frame: none are drawn until they're added again. */
	clear() {
		this.count = 0;
	}

	/** One dot this frame. Any beyond `max`, or too faint for a shader to draw, are left out. */
	add(at: THREE.Vector3, size: number, kind: number, alpha: number, colour: THREE.Color, spin = 0) {
		if (this.count >= this.max || alpha <= 0.005) return;
		const { array } = this.buffer;
		let i = this.count++ * STRIDE;
		array[i++] = at.x;
		array[i++] = at.y;
		array[i++] = at.z;
		array[i++] = size;
		array[i++] = kind;
		array[i++] = alpha;
		array[i++] = spin;
		array[i++] = colour.r;
		array[i++] = colour.g;
		array[i] = colour.b;
	}

	/** Sends this frame's dots, and only those, to be drawn. */
	commit() {
		this.points.visible = this.count > 0;
		if (!this.count) return;
		this.geometry.setDrawRange(0, this.count);
		this.buffer.clearUpdateRanges();
		this.buffer.addUpdateRange(0, this.count * STRIDE);
		this.buffer.needsUpdate = true;
	}

	/** Lets go of the dots' buffer; the material belongs to whoever gave it. */
	dispose() {
		this.points.removeFromParent();
		this.geometry.dispose();
	}
}
