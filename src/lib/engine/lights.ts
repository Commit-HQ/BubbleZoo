// Many pieces of light drawn in one go: shooting stars, sparks, twinkling stars, and the lines that join them.
// Whoever has them moves them, and adds each of them again every frame, as with the dots (dots.ts), but these are
// as long and as wide as they're asked to be, and turned any way.

import * as THREE from 'three';
import { free } from './cutouts.ts';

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
	vColour = instanceColor;
	gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const ending = /* glsl */ `
	gl_FragColor = vec4(colour, alpha * vAlpha);
	#include <colorspace_fragment>
}
`;

/**
 * A streak that fades out behind its head: `tail` as wide at its end as at its head, solid in to `edge` of its
 * width, and white from `white` along it.
 */
const streak = (tail: number, edge: number, white: number) => /* glsl */ `
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
void main() {
	float t = vUv.x;
	float y = abs(vUv.y - 0.5) * 2.0;
	float width = mix(${tail}, 1.0, t);
	float alpha = smoothstep(width, width * ${edge}, y) * pow(t, 1.6);
	vec3 colour = mix(vColour, vec3(1.0), smoothstep(${white}, 1.0, t) * (1.0 - y));
${ending}`;

/** What a piece of light may look like. A streak and a spark trail behind their heads; a beam runs on ahead. */
const LOOKS = {
	/** A shooting star's. */
	streak: streak(0.12, 0.25, 0.78),
	/** A plumper one, for a spark near by. */
	spark: streak(0.25, 0.3, 0.7),
	/** A soft round glow with a bright middle, or, as far as it's asked to, a star twinkling with four long points. */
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
	/** A line of light, soft at its sides with a white middle. */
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
const size = new THREE.Vector3();

/** Up to `max` pieces of light of one look. They shine through each other, unless `paint` says otherwise. */
export class Lights {
	readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
	private readonly alpha: THREE.InstancedBufferAttribute;
	private readonly spark: THREE.InstancedBufferAttribute;
	private count = 0;

	constructor(
		private readonly max: number,
		look: keyof typeof LOOKS,
		paint: THREE.ShaderMaterialParameters = {}
	) {
		const geometry = new THREE.PlaneGeometry(1, 1);
		if (look === 'beam') geometry.translate(0.5, 0, 0);
		else if (look !== 'glow') geometry.translate(-0.5, 0, 0);
		const attribute = () =>
			new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
		this.alpha = attribute();
		this.spark = attribute();
		geometry.setAttribute('aAlpha', this.alpha);
		geometry.setAttribute('aSpark', this.spark);
		const material = new THREE.ShaderMaterial({
			vertexShader,
			fragmentShader: LOOKS[look],
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			...paint
		});
		this.mesh = new THREE.InstancedMesh(geometry, material, max);
		this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.mesh.setColorAt(0, new THREE.Color());
		this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
		this.mesh.frustumCulled = false;
		this.mesh.visible = false;
	}

	/** Starts a new frame: none are drawn until they're added again. */
	clear() {
		this.count = 0;
	}

	/**
	 * One piece of light this frame: at `at`, turned by `angle` (radians), `length` long and `width` wide, `alpha`
	 * lit, and, for a glow, twinkling with points by `spark`. Any beyond `max`, or too faint, are left out.
	 */
	add(
		at: THREE.Vector3,
		angle: number,
		length: number,
		width: number,
		colour: THREE.Color,
		alpha: number,
		spark = 0
	) {
		if (this.count >= this.max || alpha <= 0.004 || length <= 0) return;
		const i = this.count++;
		matrix
			.makeRotationZ(angle)
			.scale(size.set(length, width, 1))
			.setPosition(at);
		this.mesh.setMatrixAt(i, matrix);
		this.mesh.setColorAt(i, colour);
		this.alpha.setX(i, Math.min(1, alpha));
		this.spark.setX(i, spark);
	}

	/** Sends this frame's lights to be drawn. */
	commit() {
		const { mesh } = this;
		mesh.visible = this.count > 0;
		if (!this.count) return;
		mesh.count = this.count;
		mesh.instanceMatrix.needsUpdate = true;
		mesh.instanceColor!.needsUpdate = true;
		this.alpha.needsUpdate = true;
		this.spark.needsUpdate = true;
	}

	dispose() {
		free(this.mesh);
	}
}
