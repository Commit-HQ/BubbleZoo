// Mushrooms after the forest's storm (forest-storm.ts): when the rain has stopped, little mushrooms pop up out of
// the wet ground where the creatures walk, one after another, each with a springy pop, a puff and a note, the
// notes climbing the scale. They stay a while, then shrink back into the ground one by one. Low-poly, like the
// forest's own mushrooms, and two drawings for all of them: the caps, in their colours, and the stems with the
// caps' white dots.

import * as THREE from 'three';
import { bake, between, onScreen, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { plop } from './forest-sounds.ts';

/** How many mushrooms come up, and how far apart they keep at least. */
export const MUSHROOMS = 14;
const APART = 1.1;
/** Seconds between one popping up and the next. */
const EVERY = 0.22;
/** How long each stays, about, and how long it takes to shrink away. */
const STAY = 20;
const SHRINK = 0.7;
/** Their colours: a fly agaric's red, orange, a rusty brown and a rosy red. */
const CAPS = ['#e0483a', '#e8873a', '#c9663a', '#d9455f'];
/** The notes the pops play, one after another, as steps of the scale: up a run, and down again. */
const NOTES = [5, 6, 7, 8, 9, 10, 11, 12, 11, 10, 9, 8, 7, 6];

type Mushroom = {
	at: THREE.Vector3;
	size: number;
	turn: number;
	/** Seconds since it was planted; it pops up at `delay`, and shrinks away at `delay + stay`. */
	age: number;
	delay: number;
	stay: number;
	popped: boolean;
};

/** A part to bake: a shape of a colour, placed. */
function part(geometry: THREE.BufferGeometry, colour: string, x = 0, y = 0, z = 0) {
	const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour }));
	mesh.position.set(x, y, z);
	return mesh;
}

function baked(parts: THREE.Mesh[]) {
	const paints = parts.map((p) => p.material as THREE.Material);
	const geometry = bake(parts);
	for (const paint of paints) paint.dispose();
	return geometry;
}

/** The stem, and the white dots on the cap above it, in one shape. */
function stemShape() {
	const parts = [part(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 7), '#f3ead8', 0, 0.21, 0)];
	for (let i = 0; i < 5; i++) {
		const angle = (i / 5) * Math.PI * 2 + 0.4;
		const r = i % 2 ? 0.22 : 0.15;
		const y = 0.38 + Math.sqrt(Math.max(0, 0.34 ** 2 - r * r)) * 0.8;
		parts.push(
			part(
				new THREE.SphereGeometry(0.05, 6, 4),
				'#ffffff',
				Math.cos(angle) * r,
				y,
				Math.sin(angle) * r
			)
		);
	}
	return baked(parts);
}

/** The cap: a low dome over the stem. */
function capShape() {
	return new THREE.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
		.scale(1, 0.8, 1)
		.translate(0, 0.38, 0);
}

/** How tall a mushroom stands as it pops up, `t` seconds in: up past its size, and back, like a spring. */
const spring = (t: number) => 1 - Math.exp(-6 * t) * Math.cos(9 * t);

export class Mushrooms {
	private readonly stems: THREE.InstancedMesh;
	private readonly caps: THREE.InstancedMesh;
	private readonly mushrooms: Mushroom[] = [];
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();
	private readonly scale = new THREE.Vector3();
	private note = 0;

	constructor(private readonly host: Host) {
		this.stems = new THREE.InstancedMesh(
			stemShape(),
			new THREE.MeshLambertMaterial({ vertexColors: true }),
			MUSHROOMS
		);
		this.caps = new THREE.InstancedMesh(capShape(), new THREE.MeshLambertMaterial(), MUSHROOMS);
		const colour = new THREE.Color();
		for (let i = 0; i < MUSHROOMS; i++) this.caps.setColorAt(i, colour.set(CAPS[i % CAPS.length]));
		for (const mesh of [this.stems, this.caps]) {
			mesh.count = 0;
			mesh.frustumCulled = false;
			mesh.visible = false;
			host.scene.add(mesh);
		}
	}

	get growing() {
		return this.mushrooms.length > 0;
	}

	/**
	 * Plants them where the creatures walk: a few around each creature on the ground, and the rest about the
	 * clearing, apart from each other, on the screen, and clear of the camera's porthole in the corner.
	 */
	sprout() {
		this.mushrooms.length = 0;
		this.note = 0;
		const { width, height } = this.host.screen();
		const spots: THREE.Vector3[] = [];
		const free = (at: THREE.Vector3) => {
			const half = this.host.halfWidth(at.z) * 0.85;
			if (Math.abs(at.x) > half || at.z < -5.5 || at.z > 2.5) return false;
			if (spots.some((s) => s.distanceTo(at) < APART)) return false;
			const seen = onScreen(this.host, at);
			if (seen.x < width * 0.2 && seen.y > height * 0.68) return false;
			return seen.y < height * 0.97;
		};
		const walkers = this.host.critters.filter(
			(c) => c.mode === 'live' && (c.way === 'walk' || c.way === 'hop' || c.way === 'paddle')
		);
		for (const critter of walkers)
			for (let k = 0; k < 2 && spots.length < MUSHROOMS; k++)
				for (let attempt = 0; attempt < 8; attempt++) {
					const angle = Math.random() * Math.PI * 2;
					const r = between(1.1, 2);
					const at = new THREE.Vector3(
						critter.position.x + Math.cos(angle) * r,
						GROUND,
						critter.position.z + Math.sin(angle) * r * 0.6
					);
					if (free(at)) {
						spots.push(at);
						break;
					}
				}
		for (let attempt = 0; attempt < 200 && spots.length < MUSHROOMS; attempt++) {
			const z = between(-5, 2.2);
			const at = new THREE.Vector3(between(-1, 1) * this.host.halfWidth(z) * 0.8, GROUND, z);
			if (free(at)) spots.push(at);
		}
		// They pop up from one side of the clearing to the other, so the notes run along it.
		spots.sort((a, b) => a.x - b.x);
		if (Math.random() < 0.5) spots.reverse();
		for (const [i, at] of spots.entries())
			this.mushrooms.push({
				at,
				size: between(0.95, 1.3),
				turn: Math.random() * Math.PI * 2,
				age: 0,
				delay: i * EVERY + Math.random() * 0.08,
				stay: STAY + between(-2, 3) + i * 0.15,
				popped: false
			});
		this.stems.count = this.caps.count = this.mushrooms.length;
		this.stems.visible = this.caps.visible = this.mushrooms.length > 0;
	}

	/** Moves them on: false once they've all gone back into the ground. */
	update(dt: number) {
		if (!this.mushrooms.length) return false;
		let left = 0;
		for (const [i, m] of this.mushrooms.entries()) {
			m.age += dt;
			const up = m.age - m.delay;
			let tall = 0;
			let wide = 0;
			if (up > 0) {
				if (!m.popped) {
					m.popped = true;
					this.pop(m);
				}
				tall = spring(up);
				// Squashed wide as it springs up, thin as it stretches past its height.
				wide = 1 + (1 - tall) * 0.35;
				const gone = (up - m.stay) / SHRINK;
				if (gone > 0) {
					const k = smooth(gone);
					tall *= 1 - k;
					wide *= 1 - k * 0.8;
				}
				if (gone < 1) left++;
			} else left++;
			this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, m.turn);
			this.scale.set(
				Math.max(0.001, m.size * wide * Math.max(0.05, Math.min(1, tall * 3))),
				Math.max(0.001, m.size * tall),
				Math.max(0.001, m.size * wide * Math.max(0.05, Math.min(1, tall * 3)))
			);
			this.matrix.compose(m.at, this.turn, this.scale);
			this.stems.setMatrixAt(i, this.matrix);
			this.caps.setMatrixAt(i, this.matrix);
		}
		this.stems.instanceMatrix.needsUpdate = true;
		this.caps.instanceMatrix.needsUpdate = true;
		if (!left) this.clear();
		return left > 0;
	}

	/** One pops up: a puff of earth, a sparkle or two, and its note. */
	private pop(m: Mushroom) {
		const { particles } = this.host;
		const at = m.at.clone().setY(GROUND + 0.15);
		particles.burst(Kind.Puff, at, ['#c9b28a', '#a88f68'], 4, {
			size: 0.35,
			speed: 1.1,
			life: 0.8
		});
		particles.burst(Kind.Sparkle, at.setY(GROUND + 0.6 * m.size), ['#fff6b0', '#ffffff'], 3, {
			size: 0.28,
			speed: 1.4,
			life: 0.9
		});
		const step = NOTES[this.note++ % NOTES.length];
		this.host.hear(() => plop(step));
	}

	clear() {
		this.mushrooms.length = 0;
		this.stems.count = this.caps.count = 0;
		this.stems.visible = this.caps.visible = false;
	}

	dispose() {
		this.clear();
		for (const mesh of [this.stems, this.caps]) {
			mesh.geometry.dispose();
			(mesh.material as THREE.Material).dispose();
			mesh.dispose();
			mesh.removeFromParent();
		}
	}
}
