// Many small things the sea's gatherings move themselves, frame by frame, drawn in one go as points: the bubbles
// and sand going round a whirlpool, the stars over a dizzy creature's head, the glowing plankton. Drawn with the
// sea's own particles' material (fx.ts), whose attributes these are, or with one of their own that reads them.

import * as THREE from 'three';

export class Dots {
	readonly points: THREE.Points;
	private readonly geometry = new THREE.BufferGeometry();
	private readonly position: Float32Array;
	private readonly size: Float32Array;
	private readonly kind: Float32Array;
	private readonly alpha: Float32Array;
	private readonly colour: Float32Array;
	private count = 0;

	constructor(
		readonly max: number,
		material: THREE.Material
	) {
		this.position = new Float32Array(max * 3);
		this.size = new Float32Array(max);
		this.kind = new Float32Array(max);
		this.alpha = new Float32Array(max);
		this.colour = new Float32Array(max * 3);
		const attribute = (array: Float32Array, size: number) =>
			new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
		this.geometry.setAttribute('position', attribute(this.position, 3));
		this.geometry.setAttribute('aSize', attribute(this.size, 1));
		this.geometry.setAttribute('aKind', attribute(this.kind, 1));
		this.geometry.setAttribute('aAlpha', attribute(this.alpha, 1));
		this.geometry.setAttribute('aColour', attribute(this.colour, 3));
		this.geometry.setDrawRange(0, 0);
		this.points = new THREE.Points(this.geometry, material);
		this.points.frustumCulled = false;
		this.points.renderOrder = 2;
	}

	/** Starts a new frame: none drawn until they're added again. */
	clear() {
		this.count = 0;
	}

	/** One dot this frame; any beyond `max` are left out. */
	add(at: THREE.Vector3, size: number, kind: number, alpha: number, colour: THREE.Color) {
		if (this.count >= this.max || alpha <= 0.005) return;
		const i = this.count++;
		this.position[i * 3] = at.x;
		this.position[i * 3 + 1] = at.y;
		this.position[i * 3 + 2] = at.z;
		this.size[i] = size;
		this.kind[i] = kind;
		this.alpha[i] = alpha;
		this.colour[i * 3] = colour.r;
		this.colour[i * 3 + 1] = colour.g;
		this.colour[i * 3 + 2] = colour.b;
	}

	/** Sends this frame's dots to be drawn. */
	commit() {
		this.geometry.setDrawRange(0, this.count);
		for (const name of ['position', 'aSize', 'aKind', 'aAlpha', 'aColour']) {
			const attribute = this.geometry.getAttribute(name) as THREE.BufferAttribute;
			attribute.clearUpdateRanges();
			attribute.addUpdateRange(0, Math.max(1, this.count) * attribute.itemSize);
			attribute.needsUpdate = true;
		}
	}

	/** Lets go of the dots' buffers; the material belongs to whoever gave it. */
	dispose() {
		this.points.removeFromParent();
		this.geometry.dispose();
	}
}
