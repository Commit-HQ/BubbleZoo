// What happens now and then in a land world, far off, while the children play: shooting stars, a comet and
// a shower of meteors in space; Santa's sleigh over the snow; gusts of wind that blow the snow or the leaves
// about; flocks of storks, wild geese or pterosaurs; a fish jumping out of the pond; rain, and a rainbow after
// it; a hot air balloon; the volcano erupting; and a herd of brachiosaurs walking by on the horizon. When each
// comes is decided in src/lib/worlds/happenings.ts; each world lists its own (`scene.happenings`). The bigger
// ones answer a child's touch: the comet leaves stars to eat, the sleigh drops a present, a touched volcano
// erupts. The volcano also smokes all the time. Everything is a few simple shapes, flat or low-poly, so a smart
// board draws it easily.

import * as THREE from 'three';
import {
	burner,
	call,
	clatter,
	footsteps,
	gust,
	honk,
	jingle,
	present,
	rain,
	rainbowNotes,
	rumble,
	screech,
	splash,
	twinkle
} from '#lib/media/sound.ts';
import { spline, type Pt } from '#lib/paper/art.ts';
import type { Shape } from '#lib/sea/mesh.ts';
import {
	began,
	due,
	startSchedule,
	type HappeningKind,
	type Schedule
} from '#lib/worlds/happenings.ts';
import type { Bird, Happening, LandWorld } from '#lib/worlds/types.ts';
import type { Critter, Field } from './critter.ts';
import type { Mood } from './mood.ts';
import { Kind } from './particles.ts';
import { GROUND, glowTexture, type Clouds, type Props, type Sky } from './scenery.ts';
import { between, ramp, smooth } from '#lib/maths.ts';

/** A push given to a creature: `nudge` adds it, and keeps nothing of it. */
const shove = new THREE.Vector3();

const random = Math.random;

/** What a happening needs of the stage it's on. */
export interface Host extends Field {
	readonly scene: THREE.Scene;
	readonly camera: THREE.PerspectiveCamera;
	readonly world: LandWorld;
	readonly sky: Sky;
	readonly clouds: Clouds | undefined;
	readonly props: Props;
	/** The scene's lights. Darken the world through `mood`, which lights them and everything else. */
	readonly lights: { ambient: THREE.HemisphereLight; sun: THREE.DirectionalLight };
	/** How dark the world is: grey under clouds, or night (mood.ts). */
	readonly mood: Mood;
	/** The screen's size, in the pixels a touch is measured in. */
	screen(): { width: number; height: number };
	/** A species' body, for a herd's outlines. */
	shapeOf(species: string): Shape | undefined;
	/** The point under a spot of the screen: on the ground, or at depth z. */
	worldAt(x: number, y: number, z?: number): THREE.Vector3;
	dropFood(at: THREE.Vector3, count: number): void;
	/** Plays a sound, if a grown-up left the sounds on. */
	hear(sound: () => void): void;
	/** Makes one of the happenings happen now, whether or not the world lists it. */
	happen(kind: HappeningKind): void;
	/** Lets the volcano rest for `seconds`, as after an eruption, before a touch can make it erupt again. */
	rest(seconds: number): void;
}

/** One happening while it's on. */
export interface Act {
	readonly kind: HappeningKind | 'present';
	/** Moves it on by `dt` seconds; false once it's over. */
	update(dt: number): boolean;
	/** Whether a touch at (x, y), in the screen's pixels, is on it. */
	hits?(x: number, y: number): boolean;
	/** A child touched it; it may let something else happen, as the sleigh lets a present fall. */
	touch?(x: number, y: number): Act | void;
	dispose(): void;
}

export { between, ramp, smooth };

const tmp = new THREE.Vector3();

/** Where a point of the world is on the screen, in pixels. */
export function onScreen(host: Host, at: THREE.Vector3) {
	const { width, height } = host.screen();
	tmp.copy(at).project(host.camera);
	return { x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height };
}

/** How many of the screen's pixels a unit of the world is, at a point. */
export function pixels(host: Host, at: THREE.Vector3) {
	const distance = host.camera.position.distanceTo(at);
	const tan = Math.tan(THREE.MathUtils.degToRad(host.camera.fov / 2));
	return host.screen().height / (2 * distance * tan);
}

/** Whether a touch is on the volcano, if the world has one, or up to `above` of its height over its crater. */
export function onVolcano(host: Host, x: number, y: number, above = 0.15) {
	const volcano = host.props.volcano;
	if (!volcano) return false;
	const top = onScreen(host, volcano.crater);
	const foot = volcano.crater.clone().setY(GROUND);
	const bottom = onScreen(host, foot);
	const t = (y - top.y) / (bottom.y - top.y);
	if (t < -above || t > 1) return false;
	const half = (0.9 + 3.3 * Math.max(0, t)) * volcano.scale * pixels(host, foot);
	return Math.abs(x - (top.x + (bottom.x - top.x) * t)) < half;
}

/** Whether a touch is within `radius` units of a point, or a finger's width of it, whichever is more. */
export function near(host: Host, at: THREE.Vector3, radius: number, x: number, y: number) {
	const spot = onScreen(host, at);
	return Math.hypot(spot.x - x, spot.y - y) < Math.max(56, radius * pixels(host, at));
}

const raycaster = new THREE.Raycaster();

/** The point under a spot of the screen (pixels) on the upright plane at depth z. */
export function onPlane(host: Host, x: number, y: number, z: number) {
	const { width, height } = host.screen();
	raycaster.setFromCamera(
		new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1),
		host.camera
	);
	const { origin, direction } = raycaster.ray;
	return origin.clone().addScaledVector(direction, (z - origin.z) / direction.z);
}

/** Frees an act's shapes and paints. */
export function free(root: THREE.Object3D) {
	const done = new Set<{ dispose(): void }>();
	root.traverse((object) => {
		const { geometry, material } = object as THREE.Mesh;
		if (geometry) done.add(geometry);
		for (const m of Array.isArray(material) ? material : material ? [material] : []) done.add(m);
	});
	for (const thing of done) thing.dispose();
	root.removeFromParent();
}

// Flat shapes for paper cut-outs (the sleigh), from a few points made smooth.

const v2 = ([x, y]: Pt) => new THREE.Vector2(x, y);

/** Paints by colour, for the parts of a figure; they only carry their colours until it's baked (`bake`). */
export function painter(tint?: { colour: THREE.Color; amount: number }) {
	const paints = new Map<string, THREE.MeshBasicMaterial>();
	return (colour: string) => {
		let paint = paints.get(colour);
		if (!paint) {
			const c = new THREE.Color(colour);
			if (tint) c.lerp(tint.colour, tint.amount);
			paint = new THREE.MeshBasicMaterial({ color: c });
			paints.set(colour, paint);
		}
		return paint;
	};
}

/**
 * Shapes, each placed and painted, baked into one shape with its colours in its corners, so a figure of many
 * parts is one drawing for the graphics, not one for each part.
 */
export function bake(parts: THREE.Mesh[]) {
	const positions: number[] = [];
	const normals: number[] = [];
	const colours: number[] = [];
	const index: number[] = [];
	const point = new THREE.Vector3();
	const turn = new THREE.Matrix3();
	for (const part of parts) {
		part.updateMatrix();
		turn.getNormalMatrix(part.matrix);
		const { geometry } = part;
		const colour = (part.material as THREE.MeshBasicMaterial).color;
		const position = geometry.getAttribute('position');
		const normal = geometry.getAttribute('normal');
		const base = positions.length / 3;
		for (let i = 0; i < position.count; i++) {
			point.fromBufferAttribute(position, i).applyMatrix4(part.matrix);
			positions.push(point.x, point.y, point.z);
			point.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
			normals.push(point.x, point.y, point.z);
			colours.push(colour.r, colour.g, colour.b);
		}
		const order = geometry.getIndex();
		for (let i = 0; i < (order ? order.count : position.count); i++)
			index.push(base + (order ? order.getX(i) : i));
		geometry.dispose();
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.setIndex(index);
	return geometry;
}

/** A part to bake with others: a shape of a colour, placed, with a paint of its own that `baked` lets go. */
export function part(geometry: THREE.BufferGeometry, colour: string, x = 0, y = 0, z = 0) {
	const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour }));
	mesh.position.set(x, y, z);
	return mesh;
}

/** Bakes `part`s into one shape with their colours in its corners, and lets go of their paints. */
export function baked(parts: THREE.Mesh[]) {
	const paints = parts.map((p) => p.material as THREE.Material);
	const geometry = bake(parts);
	for (const paint of paints) paint.dispose();
	return geometry;
}

/** Bakes a group's own meshes into one, in `material` (which takes its colours from the corners). */
export function flatten(group: THREE.Object3D, material: THREE.Material) {
	const parts = group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
	if (!parts.length) return;
	group.remove(...parts);
	group.add(new THREE.Mesh(bake(parts), material));
}

export function shapeMesh(outline: Pt[], material: THREE.Material, z: number) {
	const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline.map(v2))), material);
	mesh.position.z = z;
	return mesh;
}

/** A smooth closed shape through the points. */
export const blobMesh = (points: Pt[], material: THREE.Material, z = 0) =>
	shapeMesh(spline(points, true, 6), material, z);

/** A line of a width, smooth through the points, with square ends. */
export function strokeMesh(points: Pt[], width: number, material: THREE.Material, z = 0) {
	const line = points.length > 2 ? spline(points, false, 6) : points;
	const left: Pt[] = [];
	const right: Pt[] = [];
	for (let i = 0; i < line.length; i++) {
		const a = line[Math.max(0, i - 1)];
		const b = line[Math.min(line.length - 1, i + 1)];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const [nx, ny] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
		left.push([line[i][0] + (nx * width) / 2, line[i][1] + (ny * width) / 2]);
		right.push([line[i][0] - (nx * width) / 2, line[i][1] - (ny * width) / 2]);
	}
	return shapeMesh([...left, ...right.reverse()], material, z);
}

export function discMesh(x: number, y: number, r: number, material: THREE.Material, z = 0) {
	const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 16), material);
	mesh.position.set(x, y, z);
	return mesh;
}

// A streak of light: a shooting star, or a comet's tail. Its head is at its origin and it trails along −x,
// tapering and fading.

const streakVertex = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const streakFragment = /* glsl */ `
uniform vec3 uColour;
uniform float uAlpha;
uniform float uSoft;
uniform vec2 uWidth;
uniform float uFade;
varying vec2 vUv;
void main() {
	float t = vUv.x;
	float y = abs(vUv.y - 0.5) * 2.0;
	float width = mix(uWidth.x, uWidth.y, t);
	float alpha = smoothstep(width, width * uSoft, y) * pow(t, uFade);
	vec3 colour = mix(uColour, vec3(1.0), smoothstep(0.75, 1.0, t) * (1.0 - y));
	gl_FragColor = vec4(colour, alpha * uAlpha);
	#include <colorspace_fragment>
}
`;

const streakGeometry = new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0);

/**
 * A streak of `colour`: `soft` is how much of its width fades at the edges, `width` its width at the tail and at
 * the head (a shooting star's narrows behind it, a comet's tail fans out), and `fade` how quickly it fades
 * towards the tail.
 */
export function streak(colour: string, { soft = 0.25, width = [0.15, 1], fade = 1.7 } = {}) {
	const mesh = new THREE.Mesh(
		streakGeometry,
		new THREE.ShaderMaterial({
			vertexShader: streakVertex,
			fragmentShader: streakFragment,
			uniforms: {
				uColour: { value: new THREE.Color(colour) },
				uAlpha: { value: 1 },
				uSoft: { value: soft },
				uWidth: { value: new THREE.Vector2(...width) },
				uFade: { value: fade }
			},
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending
		})
	);
	mesh.frustumCulled = false;
	return mesh;
}

export function glow(colour: string, size: number, opacity = 1) {
	const sprite = new THREE.Sprite(
		new THREE.SpriteMaterial({
			map: glowTexture(),
			color: colour,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			transparent: true,
			opacity,
			fog: false
		})
	);
	sprite.scale.setScalar(size);
	return sprite;
}

// Space: shooting stars, a shower of them, and a comet.

/** A shooting star: a streak of light that flashes across the far sky and is gone. */
export class ShootingStar implements Act {
	readonly kind = 'shooting-star';
	private readonly mesh = streak('#cfe8ff');
	private readonly velocity: THREE.Vector3;
	private readonly life = between(0.9, 1.3);
	private readonly length = between(9, 14);
	private time = 0;

	constructor(
		host: Host,
		direction?: THREE.Vector3,
		private readonly delay = 0
	) {
		const z = -26 - random() * 8;
		const half = host.halfWidth(z);
		const way =
			direction ?? new THREE.Vector3(random() < 0.5 ? -1 : 1, -between(0.25, 0.75), 0).normalize();
		this.velocity = way.clone().multiplyScalar(between(26, 34));
		// It starts on the side it comes from, and high, so it crosses the sky.
		const top = (14 - z) * Math.tan(THREE.MathUtils.degToRad(host.camera.fov / 2)) * 0.9;
		this.mesh.position.set(-Math.sign(way.x) * between(0, half * 0.8), between(top * 0.1, top), z);
		this.mesh.rotation.z = Math.atan2(way.y, way.x);
		this.mesh.visible = false;
		host.scene.add(this.mesh);
	}

	update(dt: number) {
		this.time += dt;
		if (this.time < this.delay) return true;
		const t = (this.time - this.delay) / this.life;
		this.mesh.visible = true;
		this.mesh.position.addScaledVector(this.velocity, dt);
		this.mesh.scale.set(this.length * Math.min(1, t * 2.5), 0.34, 1);
		(this.mesh.material as THREE.ShaderMaterial).uniforms.uAlpha.value =
			1 - smooth((t - 0.6) / 0.4);
		return t < 1;
	}

	dispose() {
		(this.mesh.material as THREE.Material).dispose();
		this.mesh.removeFromParent();
	}
}

/** A shower of meteors: a dozen shooting stars over a few seconds, all from the same part of the sky. */
export class MeteorShower implements Act {
	readonly kind = 'meteor-shower';
	private readonly stars: ShootingStar[];

	constructor(host: Host) {
		const direction = new THREE.Vector3(
			random() < 0.5 ? -1 : 1,
			-between(0.35, 0.6),
			0
		).normalize();
		this.stars = Array.from(
			{ length: 14 },
			(_, i) => new ShootingStar(host, direction, i * 0.45 + random() * 0.4)
		);
		host.hear(() => twinkle());
	}

	update(dt: number) {
		let on = false;
		for (const star of this.stars) on = star.update(dt) || on;
		return on;
	}

	dispose() {
		for (const star of this.stars) star.dispose();
	}
}

/**
 * A comet gliding slowly across the sky, its glowing head trailing a long tail and a dust of sparkles. Touched,
 * it bursts into sparkles and leaves little stars for the creatures to eat.
 */
class Comet implements Act {
	readonly kind = 'comet';
	private readonly group = new THREE.Group();
	private readonly head = glow('#dff6ff', 3.2);
	private readonly path: THREE.QuadraticBezierCurve3;
	private readonly length = 16;
	private time = 0;
	private shed = 0;
	private flash = 0;

	constructor(private readonly host: Host) {
		const z = -18 - random() * 4;
		const half = host.halfWidth(z);
		const way = random() < 0.5 ? -1 : 1;
		const y = between(3.5, 7);
		// It comes in head first, so it's seen at once, and goes on until its tail has gone too.
		this.path = new THREE.QuadraticBezierCurve3(
			new THREE.Vector3(-way * (half + 1), y + between(-1, 2), z),
			new THREE.Vector3(way * 4, y + between(1, 3), z),
			new THREE.Vector3(way * (half + 13), y - between(2, 5), z)
		);
		const tail = streak('#8fe0ff', { soft: 0, width: [1, 0.2], fade: 0.8 });
		tail.scale.set(13, 3, 1);
		const dust = streak('#ffe6b8', { soft: 0, width: [1, 0.25], fade: 1 });
		dust.scale.set(9, 4.5, 1);
		dust.rotation.z = 0.12;
		(dust.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.5;
		this.group.add(dust, tail, glow('#9fe8ff', 7, 0.35), this.head, glow('#ffffff', 1.1));
		host.scene.add(this.group);
		this.update(0);
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time / this.length;
		const at = this.path.getPoint(Math.min(1, t));
		const ahead = this.path.getTangent(Math.min(1, t));
		this.group.position.copy(at);
		this.group.rotation.z = Math.atan2(ahead.y, ahead.x);
		this.flash = Math.max(0, this.flash - dt);
		this.head.scale.setScalar(3.2 * (1 + 0.08 * Math.sin(this.time * 5)) + this.flash * 3);
		this.shed -= dt;
		if (this.shed <= 0) {
			this.shed = 0.06;
			this.host.particles.add(Kind.Sparkle, at, random() < 0.5 ? '#cfefff' : '#ffd9f4', {
				velocity: new THREE.Vector3(
					-ahead.x * 0.4 + (random() - 0.5) * 0.5,
					-ahead.y * 0.4 + (random() - 0.5) * 0.5,
					0
				),
				size: between(0.2, 0.35),
				life: 1.8,
				drag: 0.6
			});
		}
		return t < 1;
	}

	hits(x: number, y: number) {
		return near(this.host, this.group.position, 1.6, x, y);
	}

	touch(x: number, y: number) {
		this.flash = 0.6;
		const { particles } = this.host;
		particles.burst(Kind.Sparkle, this.group.position, ['#fff6b0', '#9fe8ff', '#ffb3f0'], 30, {
			size: 0.4,
			speed: 3,
			life: 1.6
		});
		this.host.dropFood(this.host.worldAt(x, y), 5);
		this.host.hear(twinkle);
	}

	dispose() {
		free(this.group);
	}
}

// Winter: Santa's sleigh, and a present from it.

/** A reindeer cut out of paper, galloping in the air: its legs swing from its hips. */
function reindeer(paint: (colour: string) => THREE.Material) {
	const group = new THREE.Group();
	const legs: THREE.Group[] = [];
	const fur = paint('#9a6440');
	const dark = paint('#5b3a26');
	for (const [x, front] of [
		[0.28, false],
		[1.0, true]
	] as const)
		for (const k of [0, 1]) {
			const hip = new THREE.Group();
			hip.position.set(x + k * 0.1, 0.02, k ? 0.01 : -0.03);
			hip.add(
				strokeMesh(
					[
						[0, 0],
						[0.02, -0.55]
					],
					0.1,
					k ? fur : dark
				)
			);
			hip.add(discMesh(0.02, -0.56, 0.06, paint('#3b2618')));
			hip.userData.front = front;
			hip.userData.k = k;
			legs.push(hip);
			group.add(hip);
		}
	group.add(
		blobMesh(
			[
				[-0.05, 0.12],
				[0.2, 0.3],
				[0.75, 0.33],
				[1.12, 0.3],
				[1.28, 0.12],
				[1.15, -0.1],
				[0.7, -0.12],
				[0.2, -0.1]
			],
			fur
		),
		blobMesh(
			[
				[0.4, -0.05],
				[0.9, -0.04],
				[0.95, -0.1],
				[0.45, -0.12]
			],
			paint('#e9d4b2'),
			0.01
		),
		strokeMesh(
			[
				[1.08, 0.2],
				[1.22, 0.48],
				[1.35, 0.72]
			],
			0.26,
			fur
		),
		blobMesh(
			[
				[1.24, 0.8],
				[1.46, 0.9],
				[1.75, 0.78],
				[1.78, 0.66],
				[1.5, 0.63],
				[1.3, 0.66]
			],
			fur,
			0.01
		),
		discMesh(1.77, 0.71, 0.06, paint('#2b1c12'), 0.02),
		discMesh(1.5, 0.8, 0.035, paint('#1d1410'), 0.02),
		blobMesh(
			[
				[1.28, 0.86],
				[1.2, 1.0],
				[1.36, 0.92]
			],
			dark,
			0.005
		),
		blobMesh(
			[
				[-0.1, 0.22],
				[0.02, 0.34],
				[0.06, 0.2]
			],
			paint('#f6efe4')
		)
	);
	// Antlers: a beam each, with two tines.
	for (const shift of [0, 0.12]) {
		const antler = paint('#6b4226');
		const x = 1.36 + shift;
		group.add(
			strokeMesh(
				[
					[x, 0.86],
					[x - 0.08, 1.12],
					[x - 0.22, 1.3]
				],
				0.05,
				antler,
				-0.01 + shift * 0.1
			),
			strokeMesh(
				[
					[x - 0.07, 1.08],
					[x + 0.06, 1.22]
				],
				0.04,
				antler,
				-0.01
			),
			strokeMesh(
				[
					[x - 0.16, 1.24],
					[x - 0.12, 1.38]
				],
				0.04,
				antler,
				-0.01
			)
		);
	}
	// A red harness with a golden bell.
	group.add(
		strokeMesh(
			[
				[0.95, 0.32],
				[1.05, -0.08]
			],
			0.09,
			paint('#d63a2f'),
			0.02
		),
		discMesh(1.02, -0.12, 0.07, paint('#f2c14e'), 0.03)
	);
	return { group, legs };
}

/** Santa in his sleigh, with his sack, a cut-out to fly across the sky, facing +x. */
function sleighShape(paint: (colour: string) => THREE.Material) {
	const group = new THREE.Group();
	const red = paint('#d63a2f');
	const gold = paint('#f2c14e');
	const white = paint('#ffffff');
	group.add(
		// The sack, behind Santa.
		blobMesh(
			[
				[-2.05, 0.3],
				[-1.95, 0.85],
				[-1.65, 1.0],
				[-1.4, 0.75],
				[-1.35, 0.3]
			],
			paint('#8b5e3c'),
			-0.03
		),
		strokeMesh(
			[
				[-1.78, 0.95],
				[-1.62, 1.1]
			],
			0.06,
			paint('#5b3a24'),
			-0.02
		),
		// Santa: his coat, its white trim, his belt, his face, his beard, and his hat.
		blobMesh(
			[
				[-1.45, 0.05],
				[-0.68, 0.05],
				[-0.62, 0.5],
				[-0.85, 0.86],
				[-1.25, 0.86],
				[-1.46, 0.5]
			],
			red,
			-0.01
		),
		strokeMesh(
			[
				[-1.44, 0.4],
				[-0.64, 0.4]
			],
			0.1,
			paint('#2b2622'),
			0
		),
		discMesh(-1.0, 0.4, 0.06, gold, 0.005),
		discMesh(-1.0, 1.02, 0.2, paint('#f5cba7'), 0),
		blobMesh(
			[
				[-1.22, 1.02],
				[-0.8, 1.02],
				[-0.82, 0.82],
				[-1.0, 0.68],
				[-1.18, 0.82]
			],
			white,
			0.01
		),
		discMesh(-0.86, 1.02, 0.05, paint('#ef8f8f'), 0.02),
		discMesh(-0.95, 1.08, 0.025, paint('#2b1c12'), 0.02),
		blobMesh(
			[
				[-1.22, 1.12],
				[-0.82, 1.12],
				[-0.95, 1.35],
				[-1.2, 1.52],
				[-1.34, 1.4]
			],
			red,
			0.01
		),
		strokeMesh(
			[
				[-1.23, 1.13],
				[-0.8, 1.13]
			],
			0.1,
			white,
			0.02
		),
		discMesh(-1.36, 1.4, 0.08, white, 0.02),
		// His arm, holding the reins.
		strokeMesh(
			[
				[-0.95, 0.66],
				[-0.62, 0.58],
				[-0.4, 0.62]
			],
			0.14,
			red,
			0.02
		),
		discMesh(-0.38, 0.62, 0.08, paint('#2f6b4f'), 0.03),
		// The sleigh: its body, a golden stripe, and its runner, curled at the front.
		blobMesh(
			[
				[-2.3, 0.62],
				[-2.02, 0.66],
				[-1.88, 0.12],
				[-0.4, 0.06],
				[0.05, 0.26],
				[0.32, 0.34],
				[0.3, 0.02],
				[-0.08, -0.42],
				[-2.0, -0.45],
				[-2.3, -0.1]
			],
			red,
			0.04
		),
		strokeMesh(
			[
				[-2.05, -0.28],
				[-1.0, -0.26],
				[-0.12, -0.2],
				[0.22, 0.05]
			],
			0.07,
			gold,
			0.05
		),
		strokeMesh(
			[
				[-1.6, -0.45],
				[-1.6, -0.66]
			],
			0.06,
			gold,
			0.03
		),
		strokeMesh(
			[
				[-0.4, -0.42],
				[-0.4, -0.66]
			],
			0.06,
			gold,
			0.03
		),
		strokeMesh(
			[
				[-2.25, -0.68],
				[-0.5, -0.68],
				[0.25, -0.62],
				[0.5, -0.42],
				[0.42, -0.25]
			],
			0.09,
			gold,
			0.05
		)
	);
	return group;
}

/**
 * Santa's sleigh, pulled by two reindeer, flying across the sky with its bells ringing and a trail of golden
 * sparkles. Touched, the bells ring out, and a present falls to the children's creatures.
 */
class Sleigh implements Act {
	readonly kind = 'sleigh';
	private readonly group = new THREE.Group();
	private readonly team: { group: THREE.Group; legs: THREE.Group[] }[] = [];
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly from: number;
	private readonly length = 14;
	private readonly y = between(4.6, 5.8);
	private time = 0;
	private trail = 0;
	private gifts = 0;

	constructor(private readonly host: Host) {
		const paint = painter();
		const z = -17;
		this.group.add(sleighShape(paint));
		for (const [x, phase] of [
			[1.0, 0],
			[2.9, 1.3]
		]) {
			const deer = reindeer(paint);
			deer.group.position.x = x;
			deer.group.userData.phase = phase;
			this.team.push(deer);
			this.group.add(deer.group);
		}
		// The reins, from Santa's hand to each reindeer.
		this.group.add(
			strokeMesh(
				[
					[-0.38, 0.62],
					[0.6, 0.38],
					[2.2, 0.6],
					[3.9, 0.62]
				],
				0.035,
				paint('#5b3a24'),
				0.06
			)
		);
		// Each cut-out, and each leg, is one drawing.
		const flat = new THREE.MeshBasicMaterial({
			vertexColors: true,
			side: THREE.DoubleSide,
			fog: false
		});
		this.group.traverse((object) => {
			if (object instanceof THREE.Group) flatten(object, flat);
		});
		this.group.scale.set(1.15 * this.way, 1.15, 1.15);
		this.from = host.halfWidth(z) + 6;
		this.group.position.set(-this.way * this.from, this.y, z);
		host.scene.add(this.group);
		host.hear(() => jingle(this.length - 1, 0.035));
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time / this.length;
		const { position } = this.group;
		position.x = -this.way * this.from + this.way * 2 * this.from * t;
		const rise = Math.cos(this.time * 1.1);
		position.y = this.y + Math.sin(this.time * 1.1) * 0.6;
		this.group.rotation.z = rise * 0.08 * this.way;
		for (const [i, deer] of this.team.entries()) {
			const phase = this.time * 7.5 + deer.group.userData.phase;
			deer.group.position.y = Math.sin(phase) * 0.07;
			for (const hip of deer.legs) {
				const swing = Math.sin(phase + (hip.userData.k ? 0.5 : 0) + i);
				hip.rotation.z = hip.userData.front ? 0.5 + swing * 0.45 : -0.5 - swing * 0.45;
			}
		}
		this.trail -= dt;
		if (this.trail <= 0) {
			this.trail = 0.05;
			const behind = this.group.localToWorld(new THREE.Vector3(-2.2, -0.6, 0));
			this.host.particles.add(Kind.Sparkle, behind, random() < 0.6 ? '#ffe27a' : '#ffffff', {
				velocity: new THREE.Vector3(-this.way * 0.4, -0.35, 0),
				size: between(0.25, 0.4),
				life: 1.5,
				drag: 0.6
			});
		}
		return t < 1;
	}

	hits(x: number, y: number) {
		const middle = this.group.localToWorld(new THREE.Vector3(0.6, 0.4, 0));
		return near(this.host, middle, 3.2, x, y);
	}

	touch(x: number, y: number) {
		this.host.hear(() => jingle(2.2, 0.12));
		const at = this.group.localToWorld(new THREE.Vector3(-1.1, 0.2, 0));
		this.host.particles.burst(Kind.Sparkle, at, ['#ffe27a', '#ffffff', '#ff8fa3'], 20, {
			size: 0.4,
			speed: 2.5
		});
		// Not too many presents: the sleigh has other children to visit.
		if (this.gifts >= 3) return;
		this.gifts++;
		return new Present(this.host, at, x, y);
	}

	dispose() {
		free(this.group);
	}
}

/**
 * A present falling from the sleigh to where a child touched, near the creatures: it bounces, pops open with
 * sparkles and a little tune, and out come carrots for everyone.
 */
class Present implements Act {
	readonly kind = 'present';
	private readonly box = new THREE.Group();
	private readonly from: THREE.Vector3;
	private readonly to: THREE.Vector3;
	private time = 0;
	private opened = false;

	constructor(
		private readonly host: Host,
		from: THREE.Vector3,
		x: number,
		y: number
	) {
		const colours = ['#e23b3b', '#3b7be2', '#7a3be2', '#2fa35a'];
		const wrap = new THREE.MeshLambertMaterial({
			color: colours[Math.floor(random() * colours.length)]
		});
		const ribbon = new THREE.MeshLambertMaterial({ color: '#ffd24a' });
		const cube = new THREE.BoxGeometry(0.6, 0.5, 0.6);
		this.box.add(new THREE.Mesh(cube, wrap));
		const band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.52, 0.14), ribbon);
		const across = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.64), ribbon);
		this.box.add(band, across);
		for (const side of [-1, 1]) {
			const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 10), ribbon);
			loop.position.set(side * 0.1, 0.32, 0);
			loop.rotation.set(0, 0, side * 0.6);
			this.box.add(loop);
		}
		this.from = from.clone();
		const z = between(-2.5, 1.5);
		const aim = host.worldAt(x, y, z);
		const half = host.halfWidth(z) * 0.7;
		this.to = new THREE.Vector3(THREE.MathUtils.clamp(aim.x, -half, half), GROUND + 0.26, z);
		this.box.position.copy(this.from);
		this.box.scale.setScalar(0.9);
		host.scene.add(this.box);
	}

	update(dt: number) {
		this.time += dt;
		const fall = 1.8;
		if (this.time < fall) {
			const t = this.time / fall;
			this.box.position.lerpVectors(this.from, this.to, t);
			this.box.position.y = this.from.y + (this.to.y - this.from.y) * t * t + 2 * t * (1 - t);
			this.box.rotation.y += dt * 4;
			this.box.rotation.z = Math.sin(this.time * 6) * 0.25;
			return true;
		}
		const after = this.time - fall;
		if (!this.opened) {
			this.box.rotation.z = 0;
			this.box.position.y =
				this.to.y + Math.abs(Math.sin(after * 9)) * 0.35 * Math.max(0, 1 - after * 1.6);
			this.box.scale.setScalar(0.9 + Math.max(0, after - 0.5) * 0.6);
			if (after > 0.75) {
				this.opened = true;
				this.box.visible = false;
				const { particles } = this.host;
				particles.burst(Kind.Sparkle, this.to, ['#ffe27a', '#ffffff', '#ff8fa3'], 26, {
					size: 0.4,
					speed: 2.4
				});
				particles.burst(Kind.Puff, this.to, ['#ffffff'], 10, {
					size: 0.45,
					speed: 1.4,
					gravity: 0.8
				});
				this.host.dropFood(this.to.clone().setY(GROUND + 0.4), 6);
				this.host.hear(present);
			}
			return true;
		}
		return false;
	}

	dispose() {
		free(this.box);
	}
}

// Wind.

/**
 * A gust of wind that blows the snow or the leaves across the screen: the trees lean, the clouds hurry, and the
 * creatures in the air drift with it.
 */
export class Gust implements Act {
	readonly kind = 'gust';
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly length = between(4.5, 6.5);
	private time = 0;
	private blow = 0;

	constructor(private readonly host: Host) {
		host.hear(() => gust(this.length, 0.05));
	}

	update(dt: number) {
		this.time += dt;
		const strength = Math.sin(Math.PI * Math.min(1, this.time / this.length)) ** 2;
		const { particles } = this.host;
		particles.wind.x += (this.way * 3.4 * strength - particles.wind.x) * Math.min(1, dt * 3);
		const drift = this.host.world.scene.drift?.kind;
		this.blow -= dt * strength * 45;
		while (this.blow < 0) {
			this.blow += 1;
			const z = between(-10, 3);
			const at = new THREE.Vector3(
				-this.way * (this.host.halfWidth(z) + 0.5),
				between(GROUND + 0.3, 6),
				z
			);
			if (drift === 'leaves')
				particles.add(Kind.Leaf, at, ['#e8a33d', '#d9552b', '#c9b03d'][Math.floor(random() * 3)], {
					velocity: new THREE.Vector3(this.way * between(5, 8), between(-0.5, 0.8), 0),
					size: 0.3,
					life: 4,
					drag: 0.1,
					sway: 0.6
				});
			else
				particles.add(Kind.Snow, at, '#ffffff', {
					velocity: new THREE.Vector3(this.way * between(6, 9), between(-0.8, 0.2), 0),
					size: between(0.14, 0.24),
					life: 3.5,
					drag: 0.1,
					sway: 0.4
				});
		}
		for (const critter of this.host.critters)
			if (critter.airborne) critter.nudge(shove.set(this.way * 2 * strength * dt, 0, 0));
		return this.time < this.length;
	}

	dispose() {}
}

// Flocks of birds.

type Look = {
	body: string;
	wing: string;
	tip: string;
	head: string;
	beak: string;
	/** The neck's length, and the legs' colour for long legs that trail behind. */
	neck: number;
	legs?: string;
	crest?: boolean;
	/** Wings that are pointed, as a pterosaur's, rather than rounded. */
	pointed?: boolean;
	/** Wingbeats a second, how big the birds are, and how many fly together. */
	beat: number;
	size: number;
	count: number;
	sound: () => void;
};

const LOOKS: Record<Bird, Look> = {
	stork: {
		body: '#f4f1ea',
		wing: '#f4f1ea',
		tip: '#2a2522',
		head: '#f4f1ea',
		beak: '#e0532b',
		neck: 0.5,
		legs: '#e0532b',
		beat: 1.6,
		size: 1.3,
		count: 7,
		sound: () => clatter(2)
	},
	goose: {
		body: '#9d8f7b',
		wing: '#8a7c67',
		tip: '#51473d',
		head: '#2b2622',
		beak: '#2b2622',
		neck: 0.42,
		beat: 2.4,
		size: 1.15,
		count: 9,
		sound: () => honk(4, 0.09)
	},
	pterosaur: {
		body: '#b5603f',
		wing: '#cf8158',
		tip: '#9a4f35',
		head: '#b5603f',
		beak: '#e8b04a',
		neck: 0.2,
		crest: true,
		pointed: true,
		beat: 1.2,
		size: 1.6,
		count: 4,
		sound: () => screech(2, 0.07)
	}
};

/**
 * A bird from the side, facing +x: its body, with its neck, head, beak, tail and legs, and a wing, lying flat
 * from its root along the body out to its tip, which beats about the body's length. Every bird of a flock shares
 * them, a wing on each side.
 */
function birdShape(look: Look, paint: (colour: string) => THREE.Material) {
	const group = new THREE.Group();
	const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 7), paint(look.body));
	body.scale.set(0.95, 0.34, 0.34);
	group.add(body);
	const neck = new THREE.Mesh(
		new THREE.CylinderGeometry(0.06, 0.09, look.neck, 6),
		paint(look.legs ? look.body : look.head)
	);
	neck.rotation.z = -Math.PI / 2 + 0.15;
	neck.position.set(0.42 + look.neck / 2, 0.06, 0);
	group.add(neck);
	const tip = 0.42 + look.neck;
	const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), paint(look.head));
	head.position.set(tip + 0.04, 0.12, 0);
	group.add(head);
	const beak = new THREE.Mesh(
		new THREE.ConeGeometry(0.045, look.legs ? 0.45 : 0.3, 6),
		paint(look.beak)
	);
	beak.rotation.z = -Math.PI / 2;
	beak.position.set(tip + 0.15 + (look.legs ? 0.22 : 0.15), 0.1, 0);
	group.add(beak);
	if (look.crest) {
		const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 5), paint(look.tip));
		crest.rotation.z = Math.PI / 2 - 0.3;
		crest.position.set(tip - 0.15, 0.2, 0);
		group.add(crest);
	}
	if (look.legs) {
		const legs = new THREE.Mesh(
			new THREE.CylinderGeometry(0.025, 0.025, 0.75, 5),
			paint(look.legs)
		);
		legs.rotation.z = Math.PI / 2 - 0.08;
		legs.position.set(-0.75, -0.06, 0);
		group.add(legs);
	}
	const tail = new THREE.Mesh(
		new THREE.ConeGeometry(0.12, 0.35, 5),
		paint(look.legs ? look.tip : look.body)
	);
	tail.rotation.z = Math.PI / 2;
	tail.position.set(-0.5, 0.02, 0);
	tail.scale.set(1, 1, 0.4);
	group.add(tail);
	const outline: Pt[] = look.pointed
		? [
				[-0.25, 0],
				[0.35, 0],
				[0.2, 0.5],
				[-0.1, 1.5],
				[-0.3, 0.6]
			]
		: [
				[-0.32, 0],
				[0.32, 0],
				[0.3, 0.55],
				[0.12, 1.25],
				[-0.12, 1.3],
				[-0.32, 0.7]
			];
	const outer: Pt[] = look.pointed
		? [
				[0.05, 0.9],
				[-0.1, 1.5],
				[-0.2, 1.0]
			]
		: [
				[-0.32, 0.25],
				[-0.32, 0.7],
				[-0.12, 1.3],
				[0.12, 1.25],
				[0.2, 0.9],
				[-0.1, 0.8]
			];
	const wing = new THREE.Mesh(
		new THREE.ShapeGeometry(new THREE.Shape(spline(outline, true, 5).map(v2))),
		paint(look.wing)
	);
	const end = new THREE.Mesh(
		new THREE.ShapeGeometry(new THREE.Shape(spline(outer, true, 5).map(v2))),
		paint(look.tip)
	);
	end.position.z = 0.01;
	// Flat in the shape's own plane, then laid down: its length runs out along z.
	const wings = bake([wing, end]).rotateX(Math.PI / 2);
	return { body: bake(group.children as THREE.Mesh[]), wing: wings };
}

/**
 * A flock flying over in a V, far off: storks, wild geese or pterosaurs, their wings beating, now and then
 * gliding. Touched, they call and give a hop in the air.
 */
export class Flock implements Act {
	readonly kind = 'flock';
	private readonly group = new THREE.Group();
	private readonly birds: {
		group: THREE.Group;
		wings: THREE.Group[];
		place: THREE.Vector3;
		phase: number;
	}[] = [];
	private readonly look: Look;
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly from: number;
	private readonly speed: number;
	private time = 0;
	private hello = 0;
	/** How far the wings have beaten, in radians: faster for a moment after a touch. */
	private beats = 0;

	constructor(
		private readonly host: Host,
		kind: Bird
	) {
		this.look = LOOKS[kind];
		const shape = birdShape(
			this.look,
			painter({ colour: new THREE.Color(host.world.scene.fog), amount: 0.1 })
		);
		// Lit, so the wings shade as they beat, with a glow of their own colours, so a white stork stays white
		// whatever colour the ground throws up at it.
		const material = new THREE.MeshLambertMaterial({
			vertexColors: true,
			emissive: new THREE.Color(0.55, 0.55, 0.55),
			side: THREE.DoubleSide,
			fog: false
		});
		material.onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace(
				'vec3 totalEmissiveRadiance = emissive;',
				'vec3 totalEmissiveRadiance = emissive * vColor.rgb;'
			);
		};
		const z = -21;
		for (let i = 0; i < this.look.count; i++) {
			const made = { group: new THREE.Group(), wings: [] as THREE.Group[] };
			made.group.add(new THREE.Mesh(shape.body, material));
			for (const side of [1, -1]) {
				const pivot = new THREE.Group();
				pivot.position.set(0, 0.08, 0.06 * side);
				pivot.scale.z = side;
				pivot.add(new THREE.Mesh(shape.wing, material));
				made.wings.push(pivot);
				made.group.add(pivot);
			}
			const rank = Math.ceil(i / 2);
			const side = i % 2 ? 1 : -1;
			const place = new THREE.Vector3(
				-rank * 1.7 * this.look.size,
				side * rank * 0.55 * this.look.size + (random() - 0.5) * 0.2,
				side * rank * 0.5
			);
			made.group.scale.setScalar(this.look.size * between(0.92, 1.08));
			if (this.way < 0) made.group.rotation.y = Math.PI;
			this.birds.push({ ...made, place, phase: random() * 6 });
			this.group.add(made.group);
		}
		this.from = host.halfWidth(z) + 4;
		const span = 2 * this.from + this.look.count * this.look.size;
		this.speed = span / 19;
		this.group.position.set(-this.way * this.from, between(5, 6.5), z);
		host.scene.add(this.group);
	}

	update(dt: number) {
		this.time += dt;
		this.hello = Math.max(0, this.hello - dt);
		this.group.position.x += this.way * this.speed * dt;
		this.beats += dt * this.look.beat * Math.PI * 2 * (1 + this.hello);
		// Storks soar and glide between beats; the others beat steadily.
		const gliding = this.look.legs ? Math.max(0, Math.sin(this.time * 0.5)) : 0;
		for (const b of this.birds) {
			const beat = this.beats + b.phase;
			const amount = (1 - gliding * 0.85) * (1 + this.hello * 0.6);
			const angle = 0.12 + Math.sin(beat) * 0.6 * amount;
			b.wings[0].rotation.x = -angle;
			b.wings[1].rotation.x = angle;
			const hop =
				Math.sin(Math.PI * Math.min(1, (1.2 - this.hello) / 1.2)) * (this.hello > 0 ? 0.8 : 0);
			b.group.position.set(
				this.way * b.place.x,
				b.place.y + Math.sin(this.time * 1.3 + b.phase) * 0.12 + hop,
				b.place.z
			);
		}
		const tail = this.group.position.x - this.way * this.look.count * this.look.size;
		return this.way > 0 ? tail < this.from : tail > -this.from;
	}

	hits(x: number, y: number) {
		return this.birds.some((b) =>
			near(this.host, b.group.getWorldPosition(tmp.clone()), 1.2, x, y)
		);
	}

	touch() {
		if (this.hello > 0.4) return;
		this.hello = 1.2;
		this.host.hear(this.look.sound);
		const leader = this.birds[0].group.getWorldPosition(new THREE.Vector3());
		this.host.particles.burst(Kind.Heart, leader, ['#ff6fb1', '#ff8fa3'], 8, {
			size: 0.45,
			speed: 1.2
		});
	}

	dispose() {
		free(this.group);
	}
}

// Kopački rit: a fish jumping, and rain with a rainbow after it.

const FISH: Pt[] = [
	[0.5, 0],
	[0.3, 0.15],
	[0.0, 0.17],
	[-0.28, 0.06],
	[-0.5, 0.2],
	[-0.43, 0],
	[-0.5, -0.2],
	[-0.28, -0.06],
	[0.0, -0.15],
	[0.3, -0.12]
];

/** A fish that leaps out of the pond in an arc and splashes back. Touched in the air, it flips. */
class Jump implements Act {
	readonly kind = 'jump';
	private readonly fish = new THREE.Group();
	private readonly position: THREE.Vector3;
	private readonly velocity: THREE.Vector3;
	private readonly water: number;
	private time = 0;
	private spin = 0;
	private out = false;

	constructor(private readonly host: Host) {
		const [from, to] = host.water ?? [-2, 0];
		const z = between(from + 0.4, to - 0.5);
		this.water = GROUND + 0.03;
		const half = host.halfWidth(z) * 0.75;
		this.position = new THREE.Vector3(between(-half, half), this.water - 0.2, z);
		const way = this.position.x > 0 ? -1 : 1;
		this.velocity = new THREE.Vector3(way * between(1.1, 1.6), between(5.2, 6), 0);
		const colour = new THREE.Color(['#f0a830', '#ff8c3a', '#b9c8d0'][Math.floor(random() * 3)]);
		this.fish.add(
			new THREE.Mesh(
				new THREE.ShapeGeometry(new THREE.Shape(spline(FISH, true, 6).map(v2))),
				new THREE.MeshLambertMaterial({
					color: colour,
					emissive: colour.clone().multiplyScalar(0.35),
					side: THREE.DoubleSide
				})
			)
		);
		const eye = new THREE.Mesh(
			new THREE.CircleGeometry(0.04, 8),
			new THREE.MeshBasicMaterial({ color: '#1d1a18' })
		);
		eye.position.set(0.32, 0.04, 0.01);
		this.fish.add(eye);
		this.fish.scale.setScalar(1.05);
		if (way < 0) this.fish.rotation.y = Math.PI;
		this.fish.visible = false;
		host.scene.add(this.fish);
	}

	update(dt: number) {
		this.time += dt;
		this.velocity.y -= 7.5 * dt;
		this.position.addScaledVector(this.velocity, dt);
		const { particles } = this.host;
		if (!this.out && this.position.y > this.water) {
			this.out = true;
			this.fish.visible = true;
			particles.ring(this.position.clone().setY(this.water));
			particles.burst(Kind.Puff, this.position, ['#d8f3ff', '#ffffff'], 6, {
				size: 0.16,
				speed: 1.6,
				gravity: 6
			});
			this.host.hear(() => splash(true, 0.05));
		}
		this.spin = Math.max(0, this.spin - dt);
		this.fish.position.copy(this.position);
		const flip = this.spin > 0 ? (1 - this.spin / 0.6) * Math.PI * 2 : 0;
		this.fish.rotation.z = Math.atan2(this.velocity.y, Math.abs(this.velocity.x)) + flip;
		if (this.out && this.position.y < this.water - 0.15) {
			const at = this.position.clone().setY(this.water);
			particles.ring(at);
			particles.burst(Kind.Puff, at, ['#d8f3ff', '#ffffff'], 10, {
				size: 0.2,
				speed: 2,
				gravity: 6
			});
			this.host.hear(() => splash(false, 0.07));
			return false;
		}
		return this.time < 4;
	}

	hits(x: number, y: number) {
		return this.out && near(this.host, this.position, 0.6, x, y);
	}

	touch() {
		if (this.spin > 0) return;
		this.spin = 0.6;
		this.velocity.y = Math.max(this.velocity.y, 3.5);
		this.host.particles.burst(Kind.Sparkle, this.position, ['#fff6b0', '#9fe8ff'], 12, {
			size: 0.3
		});
		this.host.hear(() => splash(true, 0.12));
	}

	dispose() {
		free(this.fish);
	}
}

/** A rainbow's place: its middle (across and up the screen, 0 to 1), its radius as a share of the height. */
export const RAINBOW = { x: 0.64, y: 0.3, radius: 0.52 };
export const RAINBOW_COLOURS = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'];

/** Where a touch is across the rainbow's band: 0 at its outer edge, 1 at its inner edge. */
export function rainbowBand(host: Host, x: number, y: number) {
	const { width, height } = host.screen();
	const aspect = width / height;
	const px = ((x / width) * 2 - 1) * aspect - (RAINBOW.x * 2 - 1) * aspect;
	const py = 1 - (y / height) * 2 - (RAINBOW.y * 2 - 1);
	return (1 - Math.hypot(px, py) / (RAINBOW.radius * 2)) / 0.17;
}

/** A point on the rainbow, in the sky, at `angle` round it and `across` of its radius from its middle. */
export function onRainbow(host: Host, angle: number, across: number) {
	const { width, height } = host.screen();
	const aspect = width / height;
	const r = RAINBOW.radius * 2 * across;
	const px = (RAINBOW.x * 2 - 1) * aspect + Math.cos(angle) * r;
	const py = RAINBOW.y * 2 - 1 + Math.sin(angle) * r;
	return host.worldAt(((px / aspect + 1) / 2) * width, ((1 - py) / 2) * height, -12);
}

/**
 * Rain: the clouds and the sky go grey, rain falls and rings the pond, and when it stops, a rainbow comes out
 * from behind the hills. Touched, the rainbow plays its colours as notes and sparkles along its arc.
 */
export class Rain implements Act {
	readonly kind = 'rain';
	private readonly length = 34;
	private time = 0;
	private drops = 0;
	private rings = 0;
	private heard = false;
	private bow = 0;

	constructor(private readonly host: Host) {
		host.sky.uniforms.uRainbow.value.set(RAINBOW.x, RAINBOW.y, RAINBOW.radius, 0);
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time;
		const grey = ramp(t, 0, 3, 13, 17);
		const raining = ramp(t, 2, 4, 12.5, 14.5);
		this.bow = ramp(t, 15, 18.5, 29, 33);
		const { sky, mood, particles } = this.host;
		mood.set('rain', { dim: grey });
		sky.uniforms.uRainbow.value.w = this.bow;
		if (!this.heard && t > 2) {
			this.heard = true;
			this.host.hear(() => rain(12.5, 0.035));
		}
		this.drops -= dt * 170 * raining;
		while (this.drops < 0) {
			this.drops += 1;
			const z = between(-12, 3);
			const y = between(6, 9);
			particles.add(
				Kind.Rain,
				new THREE.Vector3(between(-1, 1) * this.host.halfWidth(z), y, z),
				'#d6ecff',
				{
					velocity: new THREE.Vector3(particles.wind.x * 0.3, -12, 0),
					size: 0.32,
					life: (y - GROUND) / 12,
					drag: 0
				}
			);
		}
		const water = this.host.water;
		this.rings -= dt * 9 * raining;
		while (water && this.rings < 0) {
			this.rings += 1;
			const z = between(water[0] + 0.2, water[1] - 0.2);
			particles.add(
				Kind.Ring,
				new THREE.Vector3(between(-0.9, 0.9) * this.host.halfWidth(z), GROUND + 0.06, z),
				'#ffffff',
				{ size: 0.18, grow: 1.6, life: 0.9 }
			);
		}
		return t < this.length;
	}

	hits(x: number, y: number) {
		const band = rainbowBand(this.host, x, y);
		return this.bow > 0.4 && band > -0.4 && band < 1.4;
	}

	touch() {
		this.host.hear(rainbowNotes);
		for (let i = 0; i <= 8; i++) {
			const at = onRainbow(this.host, Math.PI * (0.18 + (0.64 * i) / 8), 0.92);
			this.host.particles.burst(Kind.Sparkle, at, RAINBOW_COLOURS, 6, {
				size: 0.5,
				speed: 1.6,
				life: 1.4
			});
		}
	}

	dispose() {
		this.host.mood.clear('rain');
		this.host.sky.uniforms.uRainbow.value.w = 0;
	}
}

// The forest: a hot air balloon.

/** A striped balloon with a basket, low-poly, and a burner's flame under it. */
function balloonShape() {
	const group = new THREE.Group();
	const profile = [
		[0.18, -1.0],
		[0.42, -0.78],
		[0.78, -0.38],
		[1.0, 0.05],
		[1.03, 0.42],
		[0.9, 0.78],
		[0.58, 1.02],
		[0.001, 1.12]
	].map(([r, y]) => new THREE.Vector2(r, y));
	const geometry = new THREE.LatheGeometry(profile, 12).toNonIndexed();
	const stripes = ['#ff5a5f', '#ffd166', '#ff5a5f', '#4cc9f0'].map((c) => new THREE.Color(c));
	const position = geometry.getAttribute('position');
	const colours: number[] = [];
	for (let i = 0; i < position.count; i += 3) {
		let x = 0;
		let z = 0;
		for (let k = 0; k < 3; k++) {
			x += position.getX(i + k);
			z += position.getZ(i + k);
		}
		const segment = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 12) % 12;
		const c = stripes[segment % stripes.length];
		for (let k = 0; k < 3; k++) colours.push(c.r, c.g, c.b);
	}
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.computeVertexNormals();
	group.add(
		new THREE.Mesh(
			geometry,
			new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
		)
	);
	const wicker = new THREE.MeshLambertMaterial({ color: '#8a5a2b' });
	const basket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), wicker);
	basket.position.y = -1.55;
	group.add(basket);
	const rope = new THREE.MeshBasicMaterial({ color: '#5b3a24' });
	for (const [x, z] of [
		[-1, -1],
		[1, -1],
		[-1, 1],
		[1, 1]
	]) {
		const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 3), rope);
		line.position.set(x * 0.17, -1.2, z * 0.17);
		group.add(line);
	}
	const flame = new THREE.Mesh(
		new THREE.ConeGeometry(0.09, 0.32, 6),
		new THREE.MeshBasicMaterial({ color: '#ffb347', fog: false })
	);
	flame.position.y = -1.08;
	const fire = glow('#ff9a3c', 0.9, 0.9);
	fire.position.y = -1.05;
	group.add(flame, fire);
	return { group, flame, fire };
}

/**
 * A hot air balloon drifting slowly across the far sky, swaying, its burner flaring now and then. Touched, the
 * burner roars and it rises, with sparkles.
 */
class Balloon implements Act {
	readonly kind = 'balloon';
	private readonly made = balloonShape();
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly from: number;
	private readonly length = 40;
	private readonly y = between(3.5, 4.8);
	private time = 0;
	private lift = 0;
	private flare = 0;
	private nextFlare = between(2, 5);

	constructor(private readonly host: Host) {
		const z = -15;
		this.from = host.halfWidth(z) + 3;
		this.made.group.scale.setScalar(1.25);
		this.made.group.position.set(-this.way * this.from, this.y, z);
		host.scene.add(this.made.group);
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time / this.length;
		const { group, flame, fire } = this.made;
		this.nextFlare -= dt;
		if (this.nextFlare <= 0) {
			this.nextFlare = between(5, 8);
			this.flare = Math.max(this.flare, 0.7);
			this.host.hear(() => burner(0.7, 0.02));
		}
		this.flare = Math.max(0, this.flare - dt);
		this.lift = Math.max(0, this.lift - dt * 0.12);
		const on = this.flare > 0 ? 1 : 0;
		flame.visible = fire.visible = on > 0;
		flame.scale.set(1, 1 + Math.sin(this.time * 40) * 0.2 + this.flare, 1);
		fire.scale.setScalar(0.9 + this.flare * 1.2);
		group.position.x = -this.way * this.from + this.way * 2 * this.from * t;
		group.position.y =
			this.y +
			Math.sin(this.time * 0.4) * 0.4 +
			(1 - Math.cos(Math.min(1, this.lift) * Math.PI)) * 0.8;
		group.rotation.z = Math.sin(this.time * 0.7) * 0.04;
		group.rotation.y += dt * 0.15;
		return t < 1;
	}

	hits(x: number, y: number) {
		return near(this.host, this.made.group.position, 1.6, x, y);
	}

	touch() {
		if (this.flare > 0.7) return;
		this.flare = 1.4;
		this.lift = Math.min(1.6, this.lift + 1);
		this.host.hear(() => burner(1.4, 0.12));
		this.host.particles.burst(
			Kind.Sparkle,
			this.made.group.position,
			['#ffe27a', '#ffffff', '#ff8fa3'],
			18,
			{ size: 0.4, speed: 2.2 }
		);
	}

	dispose() {
		free(this.made.group);
	}
}

// Dinosaurs: the volcano, and a herd on the horizon.

/**
 * The volcano erupts: it rumbles, its glow and its lava brighten, a fountain of lava flies up and rains down its
 * sides, smoke billows, the ground shakes, and every creature jumps.
 */
export class Eruption implements Act {
	readonly kind = 'eruption';
	private readonly length = 9;
	private time = 0;
	private lava = 0;
	private smoke = 0;
	private shook = false;
	private readonly startles: { critter: Critter; at: number }[] = [];

	/** A touched volcano rumbles louder than one that erupts by itself, far off, while the children play. */
	constructor(
		private readonly host: Host,
		touched = false
	) {
		host.hear(() => rumble(touched ? 0.3 : 0.18));
	}

	update(dt: number) {
		const volcano = this.host.props.volcano;
		if (!volcano) return false;
		this.time += dt;
		const t = this.time;
		const fire = ramp(t, 0, 0.8, 3.5, 7.5);
		const spout = ramp(t, 0.7, 0.9, 3.4, 4);
		volcano.fire.material.opacity = 0.55 + 0.45 * fire;
		volcano.fire.scale.setScalar(3.2 + 4 * spout + Math.sin(t * 30) * 0.4 * spout);
		volcano.lava.color.setScalar(1 + 0.9 * fire);
		const { particles } = this.host;
		const s = volcano.scale;
		this.lava -= dt * 55 * spout;
		while (this.lava < 0) {
			this.lava += 1;
			particles.add(
				Kind.Ember,
				volcano.crater
					.clone()
					.add(new THREE.Vector3(between(-0.5, 0.5) * s, 0.2, between(-0.3, 0.3))),
				['#fff2a8', '#ffd04a', '#ff9a3c', '#ff5a2a'][Math.floor(random() * 4)],
				{
					velocity: new THREE.Vector3(
						between(-3, 3),
						between(8, 13),
						between(-1, 1)
					).multiplyScalar(s / 1.5),
					gravity: 9,
					size: between(0.55, 1.1),
					life: between(2, 2.8),
					drag: 0.1
				}
			);
		}
		this.smoke -= dt * 9 * ramp(t, 0.5, 1.2, 5, 8);
		while (this.smoke < 0) {
			this.smoke += 1;
			particles.add(Kind.Puff, volcano.crater, random() < 0.5 ? '#4f4744' : '#6f6560', {
				velocity: new THREE.Vector3(
					between(-0.8, 0.8) + particles.wind.x * 0.3,
					between(2.5, 4),
					0
				),
				size: between(1.6, 2.4),
				grow: 2.4,
				life: 5.5,
				gravity: -0.1,
				drag: 0.4
			});
		}
		if (!this.shook && t > 0.8) {
			this.shook = true;
			this.host.tremble(1.3);
			for (const critter of this.host.critters)
				this.startles.push({ critter, at: t + 0.1 + random() * 0.5 });
		}
		for (let i = this.startles.length - 1; i >= 0; i--)
			if (this.startles[i].at <= t) {
				this.startles[i].critter.startle();
				this.startles.splice(i, 1);
			}
		return t < this.length;
	}

	dispose() {
		const volcano = this.host.props.volcano;
		if (!volcano) return;
		volcano.fire.material.opacity = 0.55;
		volcano.fire.scale.setScalar(3.2);
		volcano.lava.color.setScalar(1);
	}
}

/** A species' outline as a flat silhouette, its mask a picture's alpha: for creatures seen far off. */
function silhouette(shape: Shape, colour: THREE.Color) {
	const [w, h] = [250, 140];
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const context = canvas.getContext('2d')!;
	const image = context.createImageData(w, h);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			let inside = 0;
			for (let dy = 0; dy < 4; dy++)
				for (let dx = 0; dx < 4; dx++) inside += shape.mask[(y * 4 + dy) * 1000 + x * 4 + dx];
			const i = (y * w + x) * 4;
			image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
			image.data[i + 3] = (inside / 16) * 255;
		}
	context.putImageData(image, 0, 0);
	const texture = new THREE.CanvasTexture(canvas);
	const [x0, y0] = shape.toLocal(0, 560);
	const [x1, y1] = shape.toLocal(1000, 0);
	const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate(
		(x0 + x1) / 2,
		(y0 + y1) / 2,
		0
	);
	return new THREE.Mesh(
		geometry,
		new THREE.MeshBasicMaterial({
			color: colour,
			map: texture,
			alphaTest: 0.5,
			side: THREE.DoubleSide
		})
	);
}

/**
 * A mother and her baby of one of the world's species, walking by far off, as silhouettes in the haze, rocking
 * with each step. Touched, the mother calls and the baby answers.
 */
class Herd implements Act {
	readonly kind = 'herd';
	private readonly walkers: { mesh: THREE.Mesh; size: number; pace: number; behind: number }[] = [];
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly from: number;
	private readonly speed: number;
	private readonly z = -13;
	private time = 0;
	private x: number;
	private hello = 0;
	private steps = 0;
	/** How far below its middle its feet are, in its body's units. */
	private feet = 0;
	/** Its species' body, whose outline a touch has to land on. */
	private shape: Shape | undefined;

	constructor(
		private readonly host: Host,
		species: string
	) {
		const shape = host.shapeOf(species);
		const figure = host.world.species.find((s) => s.id === species);
		this.from = host.halfWidth(this.z) + 9;
		this.x = -this.way * this.from;
		this.speed = (2 * this.from) / 42;
		if (!shape || !figure) return;
		const colour = new THREE.Color('#62705a');
		const faces = figure.motion.facesRight === false ? -1 : 1;
		let behind = 0;
		// The two share one silhouette, its picture and its paint, at their own sizes.
		const body = silhouette(shape, colour);
		for (const [size, pace] of [
			[figure.size * 2.3, 0.85],
			[figure.size * 1.0, 1.7]
		]) {
			const mesh = this.walkers.length ? body.clone() : body;
			mesh.scale.set(size * faces * this.way, size, 1);
			this.walkers.push({ mesh, size, pace, behind });
			behind += size * 0.75 + 0.6;
			host.scene.add(mesh);
		}
		this.feet = shape.box[1];
		this.shape = shape;
	}

	update(dt: number) {
		if (!this.walkers.length) return false;
		this.time += dt;
		this.hello = Math.max(0, this.hello - dt);
		this.x += this.way * this.speed * dt;
		for (const [i, w] of this.walkers.entries()) {
			const step = this.time * w.pace * Math.PI;
			const rear =
				i === 0
					? Math.sin(Math.PI * Math.min(1, (1.6 - this.hello) / 1.6)) * (this.hello > 0 ? 1 : 0)
					: 0;
			const hop =
				i === 1 && this.hello > 0 && this.hello < 0.8
					? Math.sin(((0.8 - this.hello) / 0.8) * Math.PI) * 0.5
					: 0;
			w.mesh.position.set(
				this.x - this.way * w.behind,
				GROUND - this.feet * w.size + Math.abs(Math.sin(step)) * 0.08 * w.size + hop,
				this.z - i * 0.4
			);
			w.mesh.rotation.z = (Math.sin(step * 2) * 0.025 + rear * 0.14) * this.way;
		}
		// Soft, deep footsteps, every other step of the mother's.
		const step = Math.floor(this.time * this.walkers[0].pace);
		if (step > this.steps) {
			this.steps = step;
			if (step % 2 === 0 && Math.abs(this.x) < this.from - 6)
				this.host.hear(() => footsteps(1, 0, 0.06));
		}
		const last = this.x - this.way * this.walkers[this.walkers.length - 1].behind;
		return this.way > 0 ? last < this.from : last > -this.from;
	}

	/**
	 * Whether a touch is on a walker's outline, or a finger's width from it: its tall neck and its head count,
	 * and the empty sky around them doesn't.
	 */
	hits(x: number, y: number) {
		const shape = this.shape;
		if (!shape) return false;
		const [x0, y0] = shape.toLocal(0, 560);
		const [x1, y1] = shape.toLocal(1000, 0);
		return this.walkers.some(({ mesh, size }) => {
			const point = onPlane(this.host, x, y, mesh.position.z);
			mesh.updateMatrixWorld();
			const local = mesh.worldToLocal(point.clone());
			// Where the touch is in the drawing, and a finger's width in its units.
			const u = ((local.x - x0) / (x1 - x0)) * 1000;
			const v = ((y1 - local.y) / (y1 - y0)) * 560;
			const finger = 30 / (((x1 - x0) / 1000) * size * pixels(this.host, point));
			for (let k = 0; k <= 12; k++) {
				const r = k ? finger : 0;
				const pu = Math.round(u + r * Math.cos((k * Math.PI) / 6));
				const pv = Math.round(v + r * Math.sin((k * Math.PI) / 6));
				if (pu >= 0 && pu < 1000 && pv >= 0 && pv < 560 && shape.mask[pv * 1000 + pu]) return true;
			}
			return false;
		});
	}

	touch() {
		if (this.hello > 0) return;
		this.hello = 1.6;
		this.host.hear(() => call(0.14));
		const mother = this.walkers[0];
		const at = mother.mesh.position.clone().setY(GROUND + mother.size * 0.8);
		this.host.particles.burst(Kind.Heart, at, ['#ff6fb1', '#ff8fa3'], 10, {
			size: 0.6,
			speed: 1.4
		});
	}

	dispose() {
		for (const w of this.walkers) {
			(w.mesh.material as THREE.MeshBasicMaterial).map?.dispose();
			free(w.mesh);
		}
	}
}

/** How long the volcano rests after an eruption, in seconds, before a touch makes it erupt again. */
export const VOLCANO_REST = 8;

function make(happening: Happening, host: Host): Act | undefined {
	switch (happening.kind) {
		case 'shooting-star':
			return new ShootingStar(host);
		case 'meteor-shower':
			return new MeteorShower(host);
		case 'comet':
			return new Comet(host);
		case 'sleigh':
			return new Sleigh(host);
		case 'gust':
			return new Gust(host);
		case 'flock':
			return new Flock(host, happening.bird);
		case 'jump':
			return host.water ? new Jump(host) : undefined;
		case 'rain':
			return new Rain(host);
		case 'balloon':
			return new Balloon(host);
		case 'eruption':
			return host.props.volcano ? new Eruption(host) : undefined;
		case 'herd':
			return new Herd(host, happening.species);
	}
}

/**
 * A land world's happenings: it starts each when its time comes, moves them on, hands them the touches that
 * land on them, and keeps the volcano smoking.
 */
export class Happenings {
	private readonly schedule: Schedule;
	private readonly acts: Act[] = [];
	private time = 0;
	private smoke = 0;
	/** Until when the volcano rests after erupting, so a touch can't keep it erupting. */
	private rested = 0;
	/** Until when no gust comes, while the children make something together. */
	private still = 0;

	constructor(
		private readonly host: Host,
		private readonly list: Happening[]
	) {
		this.schedule = startSchedule(list.map((happening) => happening.kind));
	}

	update(dt: number) {
		this.time += dt;
		for (const kind of due(this.schedule, this.time))
			// A gust would blow against a storm the children made, so none comes while it's on.
			if (kind !== 'gust' || this.time >= this.still) this.begin(kind);
		for (let i = this.acts.length - 1; i >= 0; i--)
			if (!this.acts[i].update(dt)) {
				if (this.acts[i].kind === 'eruption') this.rested = this.time + VOLCANO_REST;
				this.acts[i].dispose();
				this.acts.splice(i, 1);
			}
		this.smoulder(dt);
	}

	/** The volcano's smoke, rising all the time and leaning with the wind. */
	private smoulder(dt: number) {
		const volcano = this.host.props.volcano;
		if (!volcano) return;
		this.smoke -= dt;
		if (this.smoke > 0) return;
		this.smoke = 0.5;
		const { particles } = this.host;
		particles.add(Kind.Puff, volcano.crater, random() < 0.5 ? '#a39890' : '#8c827b', {
			velocity: new THREE.Vector3(
				0.25 + particles.wind.x * 0.3,
				between(0.6, 0.9),
				between(-0.1, 0.1)
			),
			size: between(0.9, 1.3) * (volcano.scale / 1.5),
			grow: 2.6,
			life: 6.5,
			gravity: -0.03,
			drag: 0.05
		});
	}

	/** Lets the volcano rest for `seconds` from now, before a touch can make it erupt again. */
	rest(seconds: number) {
		this.rested = Math.max(this.rested, this.time + seconds);
	}

	/**
	 * Keeps the big happenings away for `seconds` from now, and gusts too, while the children make something
	 * together.
	 */
	hush(seconds: number) {
		this.schedule.quiet = Math.max(this.schedule.quiet, this.time + seconds);
		this.still = Math.max(this.still, this.time + seconds);
	}

	/** Starts a happening now: its own kind, or, while developing, any kind (`window.sea.happen('comet')`). */
	start(kind: HappeningKind) {
		began(this.schedule, kind, this.time);
		this.begin(kind);
	}

	private begin(kind: HappeningKind) {
		const happening =
			this.list.find((h) => h.kind === kind) ??
			({ kind, bird: 'stork', species: this.host.world.species[0].id } as Happening);
		const act = make(happening, this.host);
		if (act) this.acts.push(act);
	}

	/**
	 * A touch on the screen: true when a happening took it (then no food falls there). Without `volcano`, only what's
	 * going by (the sleigh, a flock) may take it, and the volcano is left for later.
	 */
	touch(x: number, y: number, volcano = true) {
		for (let i = this.acts.length - 1; i >= 0; i--) {
			const act = this.acts[i];
			if (act.touch && act.hits?.(x, y)) {
				const next = act.touch(x, y);
				if (next) this.acts.push(next);
				return true;
			}
		}
		if (!volcano) return false;
		if (onVolcano(this.host, x, y) && !this.acts.some((act) => act.kind === 'eruption')) {
			if (this.time < this.rested) {
				// Still resting from its last eruption: a puff of smoke and a grumble, and no more.
				const volcano = this.host.props.volcano!;
				this.host.particles.burst(Kind.Puff, volcano.crater, ['#8c827b', '#a39890'], 6, {
					size: 1.4,
					speed: 1.2,
					gravity: -0.4,
					life: 2.5
				});
				this.host.tremble(0.25);
				this.host.hear(() => rumble(0.08));
				return true;
			}
			began(this.schedule, 'eruption', this.time);
			this.acts.push(new Eruption(this.host, true));
			return true;
		}
		return false;
	}

	/** Whether a touch is on the volcano's cone, between its foot and its crater. */

	dispose() {
		for (const act of this.acts) act.dispose();
		this.acts.length = 0;
	}
}
