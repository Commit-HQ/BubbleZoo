// What the dust storm leaves behind (dinosaurs-dust.ts): sand drifts into a heap in front of the creatures while
// the storm blows, and as it dies down the wind blows the heap away and uncovers a big speckled egg. The egg sits
// a moment, wobbles, cracks, and out pops a baby dinosaur in a cap of its shell. It squeaks, hops out, looks
// round, and waddles off the side of the screen, and the shells and the sand go. Paper cut-outs, as the sleigh in
// happenings.ts: scenery, not a child's creature, so it never stays. Touched, the egg wobbles and hatches sooner,
// and the baby squeaks and hops.

import * as THREE from 'three';
import type { Pt } from '#lib/paper/art.ts';
import {
	between,
	blobMesh,
	discMesh,
	flatten,
	free,
	near,
	painter,
	shapeMesh,
	smooth,
	strokeMesh,
	type Host
} from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { crack, hatch, squeak, tock } from './dinosaurs-sounds.ts';

/** When each thing happens, in seconds from the storm's start (its wind blows until about 16 s). */
const TIMES = {
	/** The sand drifts into a heap, hidden in the dust. */
	heap: [3, 8],
	/** The wind blows the heap away and the egg comes up out of the sand. */
	uncover: [11.5, 15.5],
	/** It starts to wobble, its shell cracks three times, and it hatches. */
	wobble: 16,
	cracks: [17.2, 18.2, 19],
	hatch: 19.6,
	/** The baby hops out of its shell, looks round, and sets off. */
	hop: [20.8, 21.4],
	look: [21.6, 22.8],
	waddle: 23,
	/** The shells and the sand shrink away as the baby waddles off. */
	tidy: [25, 27]
} as const;

/** The egg: half its width, half its height, and where its shell cracks, above its bottom. */
const EGG = { rx: 0.55, ry: 0.72, crack: 0.8 };
/** How fast the baby waddles, in the egg's units a second. */
const WADDLE = 0.95;
/** The egg's size, and the baby's, as drawn. */
const SIZE = 1.25;
const BABY = 0.85;
/** The middle of the shell's top, which it turns about as it flies off, and where it lands. */
const LID = 1.1;
const LANDED = 0.25;

/** A point on the egg's edge, `theta` round from its bottom (0) through its right side to its top (π). */
function rim(theta: number, grow = 0): Pt {
	const c = Math.cos(theta);
	return [
		(EGG.rx + grow) * Math.sin(theta) * (1 + 0.14 * c),
		(EGG.ry + grow / 2) * (1 - c) - grow / 2
	];
}

/** Where the edge crosses the crack. */
const CRACKED = Math.acos(1 - EGG.crack / EGG.ry);

/** The crack: a zigzag across the egg, from its right side to its left. */
function zigzag(): Pt[] {
	const right = rim(CRACKED)[0];
	const teeth = 8;
	return Array.from({ length: teeth + 1 }, (_, i): Pt => {
		const x = right - (2 * right * i) / teeth;
		const y = EGG.crack + (i === 0 || i === teeth ? 0 : i % 2 ? 0.08 : -0.06);
		return [x, y];
	});
}

/** The outline of the egg's bottom half, or its top half, along the crack. */
function half(top: boolean, grow = 0): Pt[] {
	const steps = 28;
	const out: Pt[] = [];
	const [from, to] = top ? [CRACKED, 2 * Math.PI - CRACKED] : [-CRACKED, CRACKED];
	for (let i = 0; i <= steps; i++) out.push(rim(from + ((to - from) * i) / steps, grow));
	const line = zigzag();
	return [...out, ...(top ? line : line.reverse())];
}

/** Speckles on the shell: where, how big, and which colour. */
const SPECKLES: [number, number, number, string][] = [
	[-0.25, 0.35, 0.075, '#9a6b3f'],
	[0.2, 0.2, 0.06, '#7aa04a'],
	[0.33, 0.55, 0.05, '#c98b4a'],
	[-0.36, 0.6, 0.045, '#7aa04a'],
	[0.04, 0.5, 0.04, '#9a6b3f'],
	[-0.08, 0.14, 0.045, '#c98b4a'],
	[-0.14, 1.15, 0.065, '#7aa04a'],
	[0.22, 1.0, 0.05, '#9a6b3f'],
	[0.03, 1.33, 0.04, '#c98b4a'],
	[-0.33, 0.98, 0.045, '#9a6b3f'],
	[0.3, 1.18, 0.035, '#7aa04a']
];

function shell(top: boolean, paint: (colour: string) => THREE.Material) {
	const group = new THREE.Group();
	group.add(shapeMesh(half(top, 0.04), paint('#b89466'), -0.01));
	group.add(shapeMesh(half(top), paint('#f7eed6'), 0));
	for (const [x, y, r, colour] of SPECKLES)
		if (top === y > EGG.crack) group.add(discMesh(x, y, r, paint(colour), 0.01));
	if (top)
		// A shine on the shell, up on the left.
		group.add(
			blobMesh(
				[
					[-0.36, 0.98],
					[-0.3, 1.18],
					[-0.2, 1.28],
					[-0.24, 1.12]
				],
				paint('#fffdf5'),
				0.01
			)
		);
	return group;
}

/** The baby, facing +x, its feet at its origin: the body in one piece, and its four legs, each from its hip. */
function baby(paint: (colour: string) => THREE.Material) {
	const group = new THREE.Group();
	const body = new THREE.Group();
	const skin = paint('#7cc35a');
	body.add(
		blobMesh(
			[
				[-0.34, 0.42],
				[-0.6, 0.36],
				[-0.84, 0.38],
				[-0.6, 0.24],
				[-0.34, 0.2]
			],
			skin
		),
		blobMesh(
			[
				[-0.45, 0.28],
				[-0.3, 0.56],
				[0.1, 0.62],
				[0.36, 0.5],
				[0.42, 0.26],
				[0.2, 0.13],
				[-0.25, 0.13]
			],
			skin
		),
		strokeMesh(
			[
				[0.24, 0.42],
				[0.38, 0.74],
				[0.44, 0.96]
			],
			0.22,
			skin
		),
		blobMesh(
			[
				[0.3, 0.98],
				[0.4, 1.16],
				[0.62, 1.2],
				[0.8, 1.06],
				[0.74, 0.92],
				[0.5, 0.87]
			],
			skin
		),
		blobMesh(
			[
				[-0.15, 0.2],
				[0.1, 0.17],
				[0.33, 0.28],
				[0.25, 0.4],
				[0, 0.38]
			],
			paint('#c9e89a'),
			0.01
		),
		discMesh(-0.18, 0.48, 0.05, paint('#5e9a3a'), 0.01),
		discMesh(0.04, 0.53, 0.04, paint('#5e9a3a'), 0.01),
		discMesh(-0.36, 0.38, 0.035, paint('#5e9a3a'), 0.01),
		discMesh(0.61, 1.07, 0.06, paint('#2b1c12'), 0.02),
		discMesh(0.625, 1.09, 0.02, paint('#ffffff'), 0.03),
		discMesh(0.64, 0.97, 0.045, paint('#ff9a8a'), 0.02),
		strokeMesh(
			[
				[0.68, 0.94],
				[0.76, 0.96]
			],
			0.02,
			paint('#2b1c12'),
			0.02
		),
		// A cap of its eggshell, still on its head.
		shapeMesh(
			[
				[0.36, 1.12],
				[0.44, 1.28],
				[0.6, 1.34],
				[0.74, 1.22],
				[0.7, 1.11],
				[0.65, 1.17],
				[0.59, 1.1],
				[0.53, 1.17],
				[0.47, 1.1],
				[0.42, 1.16]
			],
			paint('#f7eed6'),
			0.03
		),
		discMesh(0.56, 1.25, 0.03, paint('#9a6b3f'), 0.04)
	);
	group.add(body);
	const legs: THREE.Group[] = [];
	for (const [x, far] of [
		[-0.2, true],
		[0.2, true],
		[-0.26, false],
		[0.14, false]
	] as const) {
		const hip = new THREE.Group();
		hip.position.set(x, 0.22, far ? -0.02 : 0.02);
		hip.add(
			strokeMesh(
				[
					[0, 0],
					[0, -0.2]
				],
				0.13,
				paint(far ? '#5f9e42' : '#7cc35a')
			),
			discMesh(0.02, -0.2, 0.07, paint(far ? '#5f9e42' : '#7cc35a'))
		);
		legs.push(hip);
		group.add(hip);
	}
	return { group, body, legs };
}

/** A heap of drifted sand, in two shades. */
function heap(paint: (colour: string) => THREE.Material) {
	const group = new THREE.Group();
	group.add(
		blobMesh(
			[
				[-1.25, -0.2],
				[-0.8, 0.3],
				[-0.2, 0.72],
				[0.4, 0.62],
				[0.95, 0.3],
				[1.3, -0.2]
			],
			paint('#b59c60')
		),
		blobMesh(
			[
				[-1.0, -0.2],
				[-0.55, 0.3],
				[-0.1, 0.56],
				[0.4, 0.46],
				[0.9, 0.12],
				[1.0, -0.2]
			],
			paint('#cdb57d'),
			0.01
		)
	);
	return group;
}

/** A soft shadow on the ground. */
function shadow(material: THREE.Material, width: number) {
	const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), material);
	mesh.rotation.x = -Math.PI / 2;
	mesh.scale.set(width, width * 0.32, 1);
	return mesh;
}

export class Egg {
	private readonly root = new THREE.Group();
	private readonly egg = new THREE.Group();
	private readonly bottom: THREE.Group;
	private readonly top: THREE.Group;
	private readonly cracks: THREE.Mesh[] = [];
	private readonly heap: THREE.Group;
	private readonly baby: ReturnType<typeof baby>;
	private readonly shadows: THREE.Mesh[];
	private readonly shade = new THREE.MeshBasicMaterial({
		color: '#000000',
		transparent: true,
		opacity: 0.16,
		depthWrite: false
	});
	private time = 0;
	/** When it hatches: sooner if the children touch it. */
	private hatching: number = TIMES.hatch;
	private cracked = 0;
	private hatched = false;
	/** A touch's wobble, and the baby's hop, fading. */
	private jiggle = 0;
	private hop = 0;
	private fit = 0;
	/** How the shell's top flies off. */
	private readonly lid = { velocity: new THREE.Vector3(), spin: 0 };
	/** Where the baby is, from the egg, and its steps. */
	private walked = 0;
	private step = 0;
	private squeaked = 0;

	/**
	 * At `at` on the ground; `way` is where the wind blows to (1 to the right), and `side` the side the baby
	 * waddles off to.
	 */
	constructor(
		private readonly host: Host,
		at: THREE.Vector3,
		private readonly way: number,
		private readonly side: number
	) {
		const paint = painter();
		this.bottom = shell(false, paint);
		this.top = shell(true, paint);
		this.heap = heap(paint);
		this.baby = baby(paint);
		const zig = zigzag();
		for (const [from, to] of [
			[0, 3],
			[3, 6],
			[6, 8]
		]) {
			const piece = strokeMesh(zig.slice(from, to + 1), 0.04, paint('#6b4a2a'), 0.02);
			piece.visible = false;
			this.cracks.push(piece);
		}
		const flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
		for (const group of [this.bottom, this.top, this.heap, this.baby.body, ...this.baby.legs])
			flatten(group, flat);
		// The top of the shell turns about its middle as it flies off.
		this.top.children[0].position.y = -LID;
		this.top.position.y = LID;
		this.egg.add(this.bottom, this.top, ...this.cracks);
		this.heap.position.z = 0.25;
		this.heap.visible = false;
		this.baby.group.visible = false;
		this.baby.group.position.set(0, -0.6, -0.05);
		this.shadows = [shadow(this.shade, 1.1), shadow(this.shade, 1.2)];
		this.shadows[1].visible = false;
		this.root.add(this.egg, this.heap, this.baby.group, ...this.shadows);
		this.root.position.set(at.x, GROUND, at.z);
		this.root.scale.setScalar(SIZE);
		this.egg.position.y = -1.7;
		this.shadows[0].position.y = 0.015;
		this.shadows[0].visible = false;
		this.egg.visible = false;
		host.scene.add(this.root);
	}

	/** Moves it on, its clock the storm's; false once the baby has gone, and the shells and the sand with it. */
	update(dt: number) {
		this.time += dt;
		const t = this.time;
		// Touches that hatched it sooner bring on what comes after sooner, too.
		const shift = this.hatching - TIMES.hatch;
		const { particles } = this.host;
		this.jiggle = Math.max(0, this.jiggle - dt * 1.5);
		this.hop = Math.max(0, this.hop - dt);

		// The heap drifts up, then blows away.
		const [heapFrom, heapTo] = TIMES.heap;
		const [upFrom, upTo] = TIMES.uncover;
		const up = smooth((t - upFrom) / (upTo - upFrom));
		const tidy = smooth((t - shift - TIMES.tidy[0]) / (TIMES.tidy[1] - TIMES.tidy[0]));
		this.heap.scale.set(
			1 - 0.25 * up,
			smooth((t - heapFrom) / (heapTo - heapFrom)) * (1 - 0.75 * up),
			1
		);
		this.heap.scale.multiplyScalar(1 - tidy);
		this.heap.visible = this.heap.scale.y > 0.001;
		this.heap.position.x = this.way * 0.45 * up;
		if (up > 0 && up < 1 && Math.random() < dt * 14)
			particles.add(
				Kind.Puff,
				this.world(between(-0.8, 0.8), between(0.2, 0.6), 0.3),
				Math.random() < 0.5 ? '#cdb57d' : '#b59c60',
				{
					velocity: new THREE.Vector3(this.way * between(2, 3.5), between(0.2, 0.8), 0),
					size: between(0.5, 0.9),
					grow: 1,
					life: 1.6,
					drag: 0.8
				}
			);

		// The egg comes up out of the sand, a little sunk in it.
		this.egg.position.y = -1.7 + 1.62 * up;
		this.egg.visible = up > 0;
		this.shadows[0].scale.set(1.1, 1.1 * 0.32, 1).multiplyScalar(up * (1 - tidy));
		this.shadows[0].visible = up * (1 - tidy) > 0.001;

		// It wobbles in fits, more and more, and as a touch makes it.
		const fits = t > TIMES.wobble && !this.hatched ? Math.min(1, (t - TIMES.wobble) / 3.5) : 0;
		const fit = Math.max(0, Math.sin((t - TIMES.wobble) * 2.4)) ** 2 * fits;
		if (fit > 0.5 && this.fit <= 0.5) this.host.hear(() => tock(0.05));
		this.fit = fit;
		this.egg.rotation.z = this.hatched
			? 0
			: Math.sin(t * 15) * (0.03 + 0.1 * fit) * (fit > 0.02 ? 1 : 0) +
				Math.sin(t * 18) * 0.16 * this.jiggle;

		// Three cracks, then it hatches.
		const cracks = TIMES.cracks.map((at) => at + shift);
		while (this.cracked < cracks.length && t >= cracks[this.cracked]) {
			this.cracks[this.cracked].visible = true;
			this.cracked++;
			this.host.hear(() => crack(0.05));
		}
		if (!this.hatched && t >= this.hatching) this.open();

		// The top of the shell flies off and lands upside down beside it.
		if (this.hatched) {
			const lid = this.top;
			if (lid.position.y > LANDED || this.lid.velocity.y > 0) {
				this.lid.velocity.y -= 9 * dt;
				lid.position.addScaledVector(this.lid.velocity, dt);
				lid.rotation.z += this.lid.spin * dt;
			} else {
				lid.position.y = LANDED;
				lid.rotation.z = this.side * Math.PI;
			}
			this.bottom.scale.setScalar(Math.max(0.001, 1 - tidy));
			lid.scale.setScalar(Math.max(0.001, 1 - tidy));
		}
		return this.updateBaby(dt, t, shift);
	}

	/** Pops the top of the shell off, and the baby up out of it. */
	private open() {
		this.hatched = true;
		this.hatching = this.time;
		for (const piece of this.cracks) piece.visible = false;
		this.egg.rotation.z = 0;
		// Up and over, to land upside down, about a second later.
		this.lid.velocity.set(-this.side * 1.9, 3.4, 0);
		this.lid.spin = this.side * 3.3;
		this.baby.group.visible = true;
		const at = this.world(0, EGG.crack + 0.2, 0);
		const { particles } = this.host;
		particles.burst(Kind.Sparkle, at, ['#fff6b0', '#ffffff', '#ffd9a0'], 16, {
			size: 0.35,
			speed: 2.4
		});
		particles.burst(Kind.Puff, at, ['#f7eed6', '#e8dcc0'], 6, {
			size: 0.35,
			speed: 1.6,
			gravity: 1
		});
		this.host.hear(() => hatch(0.08));
		this.host.hear(() => squeak(0.06));
	}

	private updateBaby(dt: number, t: number, shift: number) {
		const baby = this.baby.group;
		if (!this.hatched) return true;
		const since = t - this.hatching;
		const [hopFrom, hopTo] = [TIMES.hop[0] + shift, TIMES.hop[1] + shift];
		const [lookFrom, lookTo] = [TIMES.look[0] + shift, TIMES.look[1] + shift];
		const waddling = t >= TIMES.waddle + shift;
		// Up out of the shell with a bounce, sitting in it a moment.
		const pop = Math.min(1, since / 0.5);
		const bounce = 1 + Math.sin(pop * Math.PI) * 0.18;
		let facing = this.side;
		let x = 0;
		let y = -0.55 + 0.75 * smooth(pop);
		let z = -0.05;
		let tilt = 0;
		if (t >= hopFrom) {
			// It hops out beside the shell, towards its side.
			const k = Math.min(1, (t - hopFrom) / (hopTo - hopFrom));
			x = this.side * 0.95 * k;
			y = (1 - k) * 0.2 + Math.sin(k * Math.PI) * 0.55;
			z = 0.12;
		}
		if (t >= lookFrom && t < lookTo) {
			// It looks back at the shell, and the other way, and squeaks.
			facing = (t - lookFrom) / (lookTo - lookFrom) < 0.5 ? -this.side : this.side;
			if (this.squeaked < 2) {
				this.squeaked = 2;
				this.host.hear(() => squeak(0.05));
			}
		}
		if (waddling) {
			this.walked += WADDLE * dt;
			x = this.side * (0.95 + this.walked);
			const phase = this.walked * 7;
			y = Math.abs(Math.sin(phase)) * 0.06;
			tilt = Math.sin(phase) * 0.09;
			for (const [i, leg] of this.baby.legs.entries())
				leg.rotation.z = Math.sin(phase + (i % 2 ? Math.PI : 0)) * 0.5;
			const stepped = Math.floor(phase / Math.PI);
			if (stepped > this.step) {
				this.step = stepped;
				if (stepped % 2 === 0)
					this.host.particles.add(Kind.Puff, this.world(x, 0.08, z), '#cdb57d', {
						velocity: new THREE.Vector3(-this.side * 0.3, 0.3, 0),
						size: 0.22,
						life: 0.8,
						grow: 1
					});
			}
		}
		// A touch makes it hop.
		y += Math.sin(Math.min(1, (0.6 - this.hop) / 0.6) * Math.PI) * (this.hop > 0 ? 0.45 : 0);
		baby.position.set(x, y, z);
		baby.scale.set(BABY * bounce * facing, BABY * bounce, BABY);
		baby.rotation.z = tilt;
		const ground = this.shadows[1];
		ground.visible = t >= hopFrom;
		ground.position.set(x, 0.02, z);
		// Gone off the side of the screen, and the shells gone too.
		const edge = this.host.halfWidth(this.root.position.z) + 1.5;
		return Math.abs(this.world(x, 0, 0).x) < edge || t < TIMES.tidy[1] + shift;
	}

	/** A point of the egg's, from where it lies, in the world. */
	private world(x: number, y: number, z: number) {
		return new THREE.Vector3(x, y, z).multiplyScalar(SIZE).add(this.root.position);
	}

	/** Where to touch: the egg until it hatches, the baby after. */
	private spot() {
		if (!this.hatched) return this.world(0, EGG.ry, 0);
		const { position } = this.baby.group;
		return this.world(position.x, position.y + 0.6 * BABY, position.z);
	}

	hits(x: number, y: number) {
		if (this.time < TIMES.uncover[0] + 1.5) return false;
		return near(this.host, this.spot(), 0.8, x, y);
	}

	touch() {
		if (!this.hatched) {
			// A wobble and a tock, and each touch brings its hatching nearer.
			this.jiggle = 1;
			this.host.hear(() => tock(0.07));
			if (this.time > TIMES.uncover[1])
				this.hatching = Math.max(this.time + 0.4, this.hatching - 1.4);
			return;
		}
		if (this.hop > 0) return;
		this.hop = 0.6;
		this.host.hear(() => squeak(0.07));
		this.host.particles.burst(Kind.Heart, this.spot(), ['#ff6fb1', '#ff8fa3'], 6, {
			size: 0.35,
			speed: 1.2
		});
	}

	dispose() {
		this.shade.dispose();
		free(this.root);
	}
}
