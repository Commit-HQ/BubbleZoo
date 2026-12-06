// The owl of the forest's night (forest-night.ts): a flat paper cut-out, perched, seen from the front, with ear
// tufts, folded wings, big round yellow eyes and pink cheeks, so it's clearly the forest's own and not one of
// the children's tawny owls (which fly with their wings spread and have no tufts). It flies in from the side of
// the screen as night falls, lands on a branch that has grown out of one of the trees for it, blinks, looks
// about and hoots softly now and then, and flies off again at dawn. Touched, it hoots, flaps its wings and turns
// its head, with a few hearts.

import * as THREE from 'three';
import { spline, type Pt } from '#lib/paper/art.ts';
import {
	bake,
	between,
	glow,
	near,
	onPlane,
	onScreen,
	pixels,
	smooth,
	type Host
} from '../happenings.ts';
import { Kind } from '../particles.ts';
import { hoot } from './forest-sounds.ts';
import { trees } from './forest-trees.ts';

/** Seconds between hoots a touch can bring, so they never pile up when many children touch the owl. */
const OWL_TOUCH = 1.3;
/** How tall the owl is in its own units, from its feet to the tips of its tufts. */
const TALL = 1.32;
/** How tall it is on the screen, as a share of the screen's height, and at most of its tree's. */
const ON_SCREEN = 0.16;
const OF_TREE = 0.5;
/** Seconds its flight in, and out, takes. */
export const FLIGHT = 3;
/** Seconds between the hoots it makes by itself, at least and at most. */
const HOOTS: [number, number] = [4.5, 7];
/** How its feathers are lit by the moon at full night: a little blue, and lighter than the trees. */
const MOONLIT = new THREE.Color(0.68, 0.72, 0.92);

const v2 = ([x, y]: Pt) => new THREE.Vector2(x, y);

/** A flat part of the cut-out: a shape of a colour, placed, ready to be baked with the others. */
function part(geometry: THREE.BufferGeometry, colour: string, x = 0, y = 0, z = 0) {
	const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour }));
	mesh.position.set(x, y, z);
	return mesh;
}

const blob = (points: Pt[], colour: string, z = 0) =>
	part(new THREE.ShapeGeometry(new THREE.Shape(spline(points, true, 6).map(v2))), colour, 0, 0, z);
const polygon = (points: Pt[], colour: string, z = 0) =>
	part(new THREE.ShapeGeometry(new THREE.Shape(points.map(v2))), colour, 0, 0, z);
const disc = (x: number, y: number, r: number, colour: string, z = 0) =>
	part(new THREE.CircleGeometry(r, 20), colour, x, y, z);

/** A line of a width through the points, with square ends. */
function stroke(points: Pt[], width: number, colour: string, z = 0) {
	const left: Pt[] = [];
	const right: Pt[] = [];
	for (let i = 0; i < points.length; i++) {
		const a = points[Math.max(0, i - 1)];
		const b = points[Math.min(points.length - 1, i + 1)];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const [nx, ny] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
		left.push([points[i][0] + (nx * width) / 2, points[i][1] + (ny * width) / 2]);
		right.push([points[i][0] - (nx * width) / 2, points[i][1] - (ny * width) / 2]);
	}
	return polygon([...left, ...right.reverse()], colour, z);
}

/** Bakes the parts into one shape with their colours in its corners, and lets go of their paints. */
function baked(parts: THREE.Mesh[]) {
	const paints = parts.map((p) => p.material as THREE.Material);
	const geometry = bake(parts);
	for (const paint of paints) paint.dispose();
	return geometry;
}

const FEATHER = '#8b5e3c';
const DARK = '#6e4630';
const LIGHT = '#e6c99a';
const MARK = '#a47a4e';

/** Its body, from its feet up to its neck: the tail hanging down behind, the pale belly with its marks, and feet. */
function bodyShape() {
	const parts = [
		polygon(
			[
				[-0.1, 0.08],
				[0.1, 0.08],
				[0.07, -0.24],
				[-0.07, -0.24]
			],
			DARK,
			-0.02
		),
		blob(
			[
				[0, 0.02],
				[0.24, 0.06],
				[0.36, 0.25],
				[0.38, 0.5],
				[0.32, 0.72],
				[0, 0.8],
				[-0.32, 0.72],
				[-0.38, 0.5],
				[-0.36, 0.25],
				[-0.24, 0.06]
			],
			FEATHER
		),
		blob(
			[
				[0, 0.08],
				[0.2, 0.14],
				[0.27, 0.35],
				[0.22, 0.58],
				[0, 0.64],
				[-0.22, 0.58],
				[-0.27, 0.35],
				[-0.2, 0.14]
			],
			LIGHT,
			0.01
		)
	];
	for (const [x, y] of [
		[-0.09, 0.48],
		[0.09, 0.48],
		[-0.15, 0.34],
		[0, 0.36],
		[0.15, 0.34],
		[-0.08, 0.22],
		[0.08, 0.22]
	])
		parts.push(
			stroke(
				[
					[x - 0.045, y + 0.035],
					[x, y],
					[x + 0.045, y + 0.035]
				],
				0.024,
				MARK,
				0.02
			)
		);
	for (const x of [-0.1, 0.1])
		for (const dx of [-0.045, 0, 0.045]) parts.push(disc(x + dx, -0.005, 0.032, '#f0a13a', 0.06));
	return baked(parts);
}

/** A folded wing, hanging down from its shoulder at the origin, on the left; the right one is its mirror. */
function wingShape() {
	return baked([
		blob(
			[
				[0.03, 0.03],
				[0.08, -0.15],
				[0.07, -0.4],
				[0, -0.62],
				[-0.08, -0.55],
				[-0.13, -0.32],
				[-0.1, -0.08],
				[-0.05, 0.03]
			],
			DARK
		),
		stroke(
			[
				[-0.11, -0.36],
				[0.06, -0.31]
			],
			0.028,
			MARK,
			0.005
		),
		stroke(
			[
				[-0.09, -0.48],
				[0.04, -0.45]
			],
			0.028,
			MARK,
			0.005
		)
	]);
}

/** The head's outline, from the neck: round, with two ear tufts. */
function headShape() {
	const tuft = (side: number) =>
		polygon(
			[
				[side * 0.16, 0.32],
				[side * 0.42, 0.6],
				[side * 0.36, 0.22]
			].map(([x, y]) => [x, y] as Pt),
			DARK,
			-0.005
		);
	return baked([
		tuft(-1),
		tuft(1),
		blob(
			[
				[0, -0.06],
				[0.26, -0.02],
				[0.38, 0.14],
				[0.36, 0.32],
				[0.2, 0.42],
				[0, 0.44],
				[-0.2, 0.42],
				[-0.36, 0.32],
				[-0.38, 0.14],
				[-0.26, -0.02]
			],
			FEATHER
		)
	]);
}

/** Its face, on the head: the pale disc round the eyes, pink cheeks, and the beak. */
function faceShape() {
	return baked([
		disc(-0.14, 0.2, 0.17, '#d9b98c'),
		disc(0.14, 0.2, 0.17, '#d9b98c'),
		disc(-0.29, 0.07, 0.045, '#f2a0a0', 0.005),
		disc(0.29, 0.07, 0.045, '#f2a0a0', 0.005),
		polygon(
			[
				[-0.045, 0.12],
				[0.045, 0.12],
				[0, 0.02]
			],
			'#e8a13a',
			0.03
		)
	]);
}

const EYE = { x: 0.14, y: 0.21, r: 0.105 };

/** The eyes, which shine even at night: yellow, with big round pupils and a glint each. */
function eyeShape() {
	const parts: THREE.Mesh[] = [];
	for (const side of [-1, 1]) {
		parts.push(disc(side * EYE.x, EYE.y, EYE.r, '#ffd23f', 0.02));
		parts.push(disc(side * EYE.x + 0.005, EYE.y - 0.01, 0.068, '#2b1d14', 0.03));
		parts.push(disc(side * EYE.x + 0.03, EYE.y + 0.025, 0.024, '#ffffff', 0.04));
	}
	return baked(parts);
}

/**
 * A branch that grows out of a trunk for the owl, from its root at the origin along +x, tapering, `reach` out to
 * where the owl sits and a little beyond, with a twig and two leaves past the owl.
 */
function branchShape(reach: number) {
	const end = reach + 0.68;
	const outline: Pt[] = [
		[0, -0.13],
		[end * 0.45, -0.07],
		[end, -0.025],
		[end + 0.04, 0.01],
		[end, 0.035],
		[reach + 0.5, 0.05],
		// The twig, leaning out and up.
		[reach + 0.66, 0.26],
		[reach + 0.6, 0.285],
		[reach + 0.44, 0.065],
		[end * 0.4, 0.09],
		[0, 0.15]
	];
	const bark = new THREE.ShapeGeometry(new THREE.Shape(outline.map(v2)));
	const leaf = (x: number, y: number, turn: number, colour: string) => {
		const mesh = blob(
			[
				[0, 0],
				[0.07, 0.045],
				[0.15, 0],
				[0.07, -0.045]
			],
			colour,
			0.005
		);
		mesh.position.x = x;
		mesh.position.y = y;
		mesh.rotation.z = turn;
		return mesh;
	};
	return {
		bark,
		leaves: baked([
			leaf(reach + 0.63, 0.27, 0.5, '#d98a3a'),
			leaf(reach + 0.62, 0.27, 2.3, '#c75a34')
		])
	};
}

/** Where the owl sits: on a branch out of a tree, towards the middle of the screen, in front of its leaves. */
export type Perch = {
	/** The tree, whose sway the owl and its branch follow. */
	tree: THREE.Object3D;
	/** Its feet on the branch, and the branch's root at the trunk, on the upright plane in front of the tree. */
	at: THREE.Vector3;
	root: THREE.Vector3;
	/** Which way the branch grows from the trunk: 1 to the right. */
	side: number;
	/** How big the owl is in the world. */
	size: number;
	trunk: THREE.Color;
};

const raycaster = new THREE.Raycaster();
const foot = new THREE.Vector3();
const UPRIGHT = new THREE.Vector3(0, 0, 1);

/**
 * Finds the best tree for the owl: one whose branch would be well on the screen, in its upper middle, with
 * nothing in front of the owl, and the nearest of those, so the owl is big.
 */
export function findPerch(host: Host): Perch | undefined {
	const { width, height } = host.screen();
	let best: (Perch & { score: number }) | undefined;
	for (const { object, trunk } of trees(host)) {
		const k = object.scale.x;
		const base = object.getWorldPosition(new THREE.Vector3());
		const z = base.z + 1.35 * k;
		if (z > 6) continue;
		const stem = onScreen(host, base.clone().setY(base.y + 1.15 * k));
		const side = stem.x < width / 2 ? 1 : -1;
		const root = onPlane(host, stem.x, stem.y, z);
		const at = root.clone().add(new THREE.Vector3(side * 0.95 * k, 0, 0));
		const crownTop = onScreen(host, base.clone().setY(base.y + 3 * k));
		const treeTall = onScreen(host, base).y - crownTop.y;
		const perUnit = pixels(host, at);
		const owlPixels = Math.min(ON_SCREEN * height, OF_TREE * treeTall);
		const size = owlPixels / (perUnit * TALL);
		const feet = onScreen(host, at);
		const top = feet.y - owlPixels;
		const reach = 0.45 * size * perUnit;
		const fits =
			feet.x - reach > width * 0.1 &&
			feet.x + reach < width * 0.9 &&
			feet.y < height * 0.62 &&
			top > height * 0.08;
		if (!fits) continue;
		// Something in front of it (a tree or a bush nearer the children) would hide it.
		let hidden = 0;
		for (const up of [0.3, 0.75, 1.1]) {
			const spot = at.clone().setY(at.y + up * size);
			const from = host.camera.position;
			raycaster.set(from, spot.clone().sub(from).normalize());
			raycaster.far = from.distanceTo(spot) - 0.05;
			if (
				raycaster
					.intersectObject(host.props.group, true)
					.some((hit) => hit.object.parent !== object)
			)
				hidden++;
		}
		raycaster.far = Infinity;
		const score = owlPixels - hidden * 60;
		if (!best || score > best.score)
			best = {
				tree: object,
				at,
				root,
				side,
				size,
				trunk,
				score
			};
	}
	return best;
}

type Phase = 'away' | 'in' | 'perched' | 'out' | 'gone';

/** The owl, on its branch, as it flies in, sits, and flies off. */
export class Owl {
	private readonly root = new THREE.Group();
	/** Where the owl is, before its tree's sway. */
	private readonly owl = new THREE.Group();
	private readonly body: THREE.Mesh;
	private readonly wings: THREE.Group[] = [];
	private readonly head = new THREE.Group();
	private readonly face = new THREE.Group();
	private readonly lids: THREE.Mesh[] = [];
	private readonly moonlight: THREE.Sprite;
	private readonly branch = new THREE.Group();
	private readonly feathers: THREE.MeshBasicMaterial;
	private readonly eyes: THREE.MeshBasicMaterial;
	private readonly bark: THREE.MeshLambertMaterial;
	private readonly leaves: THREE.MeshLambertMaterial;
	private readonly geometries: THREE.BufferGeometry[] = [];
	private readonly from = new THREE.Vector3();
	private readonly to = new THREE.Vector3();
	private phase: Phase = 'away';
	private time = 0;
	/** How far the branch has grown, 0 to 1. */
	private grown = 0;
	private growing = 0;
	private blink = between(1.5, 3);
	private blinking = 0;
	private look = 0;
	private looking = 0;
	private nextLook = between(2, 4);
	private nextHoot = 0;
	/** Seconds left of hooting, flapping on the branch, and turning its head after a touch. */
	private hooting = 0;
	private flapping = 0;
	private turning = 0;
	private turn = 0;
	/** Seconds since it last answered a touch, so a flurry of touches doesn't make a flurry of hoots. */
	private touched = 9;

	constructor(
		private readonly host: Host,
		private readonly perch: Perch
	) {
		this.feathers = new THREE.MeshBasicMaterial({
			vertexColors: true,
			side: THREE.DoubleSide,
			fog: false
		});
		this.eyes = new THREE.MeshBasicMaterial({
			vertexColors: true,
			side: THREE.DoubleSide,
			fog: false
		});
		this.bark = new THREE.MeshLambertMaterial({ color: perch.trunk, side: THREE.DoubleSide });
		this.leaves = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
		const keep = <T extends THREE.BufferGeometry>(geometry: T) => {
			this.geometries.push(geometry);
			return geometry;
		};

		// The branch, from the trunk out under where the owl sits.
		const branch = branchShape(perch.at.distanceTo(perch.root) / perch.size);
		this.branch.add(
			new THREE.Mesh(keep(branch.bark), this.bark),
			new THREE.Mesh(keep(branch.leaves), this.leaves)
		);
		this.branch.scale.set(perch.side * perch.size, perch.size, perch.size);
		this.branch.position.copy(perch.root).setY(perch.root.y - 0.06 * perch.size);
		this.branch.position.z -= 0.02;
		this.root.add(this.branch);

		this.body = new THREE.Mesh(keep(bodyShape()), this.feathers);
		this.owl.add(this.body);
		const wing = keep(wingShape());
		for (const side of [-1, 1]) {
			const pivot = new THREE.Group();
			pivot.position.set(side * 0.3, 0.62, 0.04);
			pivot.scale.x = -side;
			pivot.add(new THREE.Mesh(wing, this.feathers));
			this.wings.push(pivot);
			this.owl.add(pivot);
		}
		this.head.position.set(0, 0.72, 0.05);
		this.head.add(new THREE.Mesh(keep(headShape()), this.feathers));
		this.face.add(new THREE.Mesh(keep(faceShape()), this.feathers));
		this.face.add(new THREE.Mesh(keep(eyeShape()), this.eyes));
		// An eyelid: a disc of its feathers over each eye, which closes from the top down.
		const lid = keep(baked([disc(0, 0, EYE.r * 1.1, FEATHER)]));
		for (const side of [-1, 1]) {
			const mesh = new THREE.Mesh(lid, this.feathers);
			mesh.position.set(side * EYE.x, EYE.y, 0.05);
			this.lids.push(mesh);
			this.face.add(mesh);
		}
		this.face.position.z = 0.01;
		this.head.add(this.face);
		this.owl.add(this.head);
		// A soft moonlit glow behind it, so it stands out against the dark leaves.
		this.moonlight = glow('#c8d6ff', 2.2, 0);
		this.moonlight.position.set(0, 0.62, -0.1);
		this.owl.add(this.moonlight);
		this.owl.scale.setScalar(perch.size);
		this.owl.visible = false;
		this.root.add(this.owl);
		this.root.visible = false;
		host.scene.add(this.root);
	}

	/** Grows its branch, ready for it. */
	grow() {
		this.root.visible = true;
		this.growing = 1;
	}

	/** Flies in from the nearer side of the screen to its branch. */
	arrive() {
		const { width, height } = this.host.screen();
		const feet = onScreen(this.host, this.perch.at);
		const edge = feet.x < width / 2 ? -0.12 * width : 1.12 * width;
		this.from.copy(onPlane(this.host, edge, height * 0.08, this.perch.at.z));
		this.to.copy(this.perch.at);
		this.phase = 'in';
		this.time = 0;
		this.owl.visible = true;
	}

	/** Flies off, up and away to the other side, and the branch goes back into its tree. */
	leave() {
		if (this.phase !== 'perched' && this.phase !== 'in') return;
		const { width, height } = this.host.screen();
		const feet = onScreen(this.host, this.perch.at);
		const edge = feet.x < width / 2 ? 1.15 * width : -0.15 * width;
		this.from.copy(this.owl.position);
		this.to.copy(onPlane(this.host, edge, -0.05 * height, this.perch.at.z));
		this.phase = 'out';
		this.time = 0;
	}

	get perched() {
		return this.phase === 'perched';
	}

	/** Moves it on; `night` lights its feathers by the moon, and its glow. False once it's gone, branch and all. */
	update(dt: number, night: number) {
		this.time += dt;
		this.touched += dt;
		const { size } = this.perch;
		let wing = 0;
		let tilt = 0;
		let bob = 0;
		if (this.phase === 'in' || this.phase === 'out') {
			const k = Math.min(1, this.time / FLIGHT);
			const t = this.phase === 'in' ? 1 - (1 - k) * (1 - k) : k * k;
			const lift = this.phase === 'in' ? 1.6 : 0.5;
			const p = this.owl.position.lerpVectors(this.from, this.to, t);
			p.y += Math.sin(Math.PI * t) * lift * size;
			// Wings beating as it flies, folding as it lands.
			const fold = this.phase === 'in' ? smooth((k - 0.82) / 0.18) : 1 - smooth(k / 0.1);
			wing = (1.3 + 0.85 * Math.sin(this.time * 13)) * (1 - fold);
			tilt = Math.sign(this.to.x - this.from.x) * -0.18 * (1 - fold);
			if (k >= 1) {
				if (this.phase === 'in') {
					this.phase = 'perched';
					this.time = 0;
					this.nextHoot = 0.7;
					this.bounce();
				} else {
					this.phase = 'gone';
					this.owl.visible = false;
					this.growing = -1;
				}
			}
		} else if (this.phase === 'perched') {
			this.owl.position.copy(this.perch.at);
			this.nextHoot -= dt;
			if (this.nextHoot <= 0) {
				this.nextHoot = between(...HOOTS);
				this.call(0.06);
			}
			// Flapping on its branch after a touch.
			if (this.flapping > 0) {
				this.flapping = Math.max(0, this.flapping - dt);
				wing = Math.max(0, Math.sin(this.flapping * 11)) * 1.5 * Math.min(1, this.flapping * 2);
			}
			// Breathing.
			bob = Math.sin(this.time * 2.2) * 0.015;
		}

		// The branch grows out of its trunk before the owl comes, and goes back in after it's gone.
		this.grown = Math.min(1, Math.max(0, this.grown + this.growing * dt * 0.8));
		this.branch.scale.x = this.perch.side * this.perch.size * smooth(this.grown);
		this.branch.visible = this.grown > 0.01;

		// Blinking, looking about, and a little bob as it hoots.
		this.blink -= dt;
		if (this.blink <= 0) {
			this.blink = between(2, 5);
			this.blinking = 0.2;
		}
		this.blinking = Math.max(0, this.blinking - dt);
		const shut = this.blinking > 0 ? Math.sin((this.blinking / 0.2) * Math.PI) : 0;
		for (const lid of this.lids) {
			lid.scale.y = Math.max(0.001, shut);
			lid.position.y = EYE.y + EYE.r * (1 - shut);
		}
		this.nextLook -= dt;
		if (this.nextLook <= 0) {
			this.nextLook = between(2.5, 5);
			this.looking = [-1, 0, 1, 0][Math.floor(Math.random() * 4)];
		}
		this.turning = Math.max(0, this.turning - dt);
		const aim = this.turning > 0 ? this.turn : this.looking;
		this.look += (aim - this.look) * Math.min(1, dt * (this.turning > 0 ? 9 : 4));
		this.hooting = Math.max(0, this.hooting - dt);
		const hooting = this.hooting > 0 ? Math.sin((1 - this.hooting / 1.6) * Math.PI) : 0;
		this.face.position.x = this.look * 0.07;
		this.face.scale.x = 1 - Math.abs(this.look) * 0.12;
		this.head.rotation.z = -this.look * 0.12 + hooting * 0.05;
		this.head.scale.y = 1 - hooting * 0.06;
		this.head.position.y = 0.72 + bob;
		this.body.scale.set(1 + hooting * 0.04, 1 + bob + hooting * 0.03, 1);
		this.wings[0].rotation.z = -wing;
		this.wings[1].rotation.z = wing;

		// It sways with its tree, about the tree's foot.
		const lean = this.perch.tree.rotation.z;
		foot.set(this.perch.tree.position.x, this.perch.tree.position.y, 0);
		this.root.position.copy(foot).sub(foot.applyAxisAngle(UPRIGHT, lean));
		this.root.rotation.z = lean;
		this.owl.rotation.z = tilt;

		// Lit by the moon at night; its eyes shine anyway.
		this.feathers.color.setRGB(1, 1, 1).lerp(MOONLIT, night);
		(this.moonlight.material as THREE.SpriteMaterial).opacity =
			0.3 * night * (this.phase === 'perched' ? 1 : 0.6);

		return this.phase !== 'gone' || this.grown > 0;
	}

	/** A soft hoot, with a bob of its head. */
	private call(gain: number) {
		this.hooting = 1.6;
		this.host.hear(() => hoot(gain));
	}

	private bounce() {
		this.host.particles.burst(Kind.Sparkle, this.perch.at, ['#fff6b0', '#ffe27a'], 6, {
			size: 0.25,
			speed: 1
		});
	}

	/** Its middle in the world, where it is now. */
	private middle() {
		return this.owl
			.getWorldPosition(new THREE.Vector3())
			.add(new THREE.Vector3(0, 0.6 * this.perch.size, 0));
	}

	hits(x: number, y: number) {
		if (this.phase === 'away' || this.phase === 'gone') return false;
		return near(this.host, this.middle(), 0.55 * this.perch.size, x, y);
	}

	/** A child touched it: it hoots, flaps its wings and turns its head to look, with a few hearts. */
	touch() {
		// A hoot at a time, however many children touch it.
		if (this.touched < OWL_TOUCH) return;
		this.touched = 0;
		this.call(0.11);
		this.flapping = 1.4;
		this.turning = 1.3;
		this.turn = this.look > 0 ? -1 : 1;
		this.blinking = 0.2;
		const head = this.middle().add(new THREE.Vector3(0, 0.45 * this.perch.size, 0));
		this.host.particles.burst(Kind.Heart, head, ['#ff6fb1', '#ff8fa3'], 7, {
			size: 0.4,
			speed: 1.3
		});
		this.host.particles.burst(Kind.Sparkle, head, ['#fff6b0', '#ffe27a'], 8, {
			size: 0.3,
			speed: 1.6
		});
	}

	dispose() {
		for (const geometry of this.geometries) geometry.dispose();
		for (const material of [this.feathers, this.eyes, this.bark, this.leaves]) material.dispose();
		(this.moonlight.material as THREE.Material).dispose();
		this.root.removeFromParent();
	}
}
