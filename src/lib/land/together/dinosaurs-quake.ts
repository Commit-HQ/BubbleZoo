// When the children all tap, they stomp like dinosaurs, and the volcano wakes. Every tap that counts is a stomp:
// a big three-toed footprint pressed into the sand where the finger landed, a ring of dust puffing out of it and
// a little tremble. As they gather, the volcano grumbles, smokes more, its lava glows brighter and it spits a few
// sparks. When they're enough, it has its biggest eruption of all, bigger than the one that comes by itself:
// fountains of lava, a column of smoke, and glowing stones arcing out over the valley to land in the sand, where
// they cool from orange to dark stones. The creatures skip off to the sides out of the way, happily, and come
// back after. A deep, soft rumble, never a bang. Then the stones sink into the sand and all is as it was.

import * as THREE from 'three';
import { rumble } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Critter } from '../critter.ts';
import {
	between,
	blobMesh,
	discMesh,
	flatten,
	glow,
	near,
	onScreen,
	painter,
	pixels,
	ramp,
	smooth,
	VOLCANO_REST,
	type Host
} from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { fountain, plop, skip, stomp } from './dinosaurs-sounds.ts';

/** The volcano's fire and lava as built (scenery.ts), as the world's own eruption leaves them too. */
const BUILT = { opacity: 0.55, size: 3.2, lava: 1 };

// The gathering.

/** The footprints: how many at most (the oldest goes), and how dark at their darkest. */
const PRINTS = 40;
const PRINT_ALPHA = 0.75;
/** How much a stomp shakes the world (stage.ts: `tremble`), and how soon another stomp may thud. */
/** A stomp's shake, and its thud's loudness, from a lone child's tap to the whole group's; and how often it thuds. */
const STOMP = { tremble: [0.08, 0.3], gain: [0.03, 0.08], every: 0.12 };
/** At which levels the volcano grumbles, each louder. */
const GRUMBLES = [0.35, 0.65, 0.9];

// The eruption, in seconds from its start.

/** How long it lasts, all told. */
const LENGTH = 20;
/** The fire's glow, the fountains of lava and the smoke: when each rises, and when it dies down. */
const FIRE = [0, 1.2, 12, 15] as const;
const SPOUT = [1.2, 2.2, 11, 13.5] as const;
const SMOKE = [0.5, 2, 12, 16] as const;
/** The volleys of glowing stones, and how many in each. */
const VOLLEYS = [2.4, 4.2, 6, 7.8, 9.6];
const VOLLEY = 3;
/** How long a stone takes to cool once it lands, and when the stones sink away into the sand. */
const COOL = 4.5;
const SINK = [16, 19] as const;
/** When the creatures skip off to the sides, how hard, and when they're let go, to wander back. */
const RUN = { from: 1.2, to: 8.5, push: 4, back: 11 };
/** Lava flying up, a second, at the fountains' height, and smoke. */
const LAVA = 60;
const PUFFS = 10;

const SAND = ['#c8a879', '#a88a5f', '#d9bf8f'];
const LAVA_COLOURS = ['#fff2a8', '#ffd04a', '#ff9a3c', '#ff5a2a'];
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/**
 * The volcano's glow and lava, brightened by this world's gatherings. The world's own eruption may be
 * brightening them too: then the brighter wins, and when this lets go it leaves them as it found them.
 */
class Glow {
	/** What this wrote last, to tell whether something else has written since. */
	private wrote: typeof BUILT | undefined;

	constructor(private readonly host: Host) {}

	set(opacity: number, size: number, lava: number) {
		const volcano = this.host.props.volcano;
		if (!volcano) return;
		const now = {
			opacity: volcano.fire.material.opacity,
			size: volcano.fire.scale.x,
			lava: volcano.lava.color.r
		};
		const mine =
			this.wrote !== undefined &&
			now.opacity === this.wrote.opacity &&
			now.size === this.wrote.size &&
			now.lava === this.wrote.lava;
		// As built, or as the world's own eruption has it this moment.
		const base = mine ? BUILT : now;
		const out = {
			opacity: Math.min(1, Math.max(base.opacity, opacity)),
			size: Math.max(base.size, size),
			lava: Math.max(base.lava, lava)
		};
		volcano.fire.material.opacity = out.opacity;
		volcano.fire.scale.setScalar(out.size);
		volcano.lava.color.setScalar(out.lava);
		this.wrote = out;
	}

	/** As built again, unless something else is brightening it now. */
	release() {
		const volcano = this.host.props.volcano;
		if (!volcano || !this.wrote) return;
		if (
			volcano.fire.material.opacity === this.wrote.opacity &&
			volcano.fire.scale.x === this.wrote.size &&
			volcano.lava.color.r === this.wrote.lava
		) {
			volcano.fire.material.opacity = BUILT.opacity;
			volcano.fire.scale.setScalar(BUILT.size);
			volcano.lava.color.setScalar(BUILT.lava);
		}
		this.wrote = undefined;
	}
}

/** A big three-toed footprint lying in the sand, toes away from the children, its rim pale and its hollow dark. */
function footprint() {
	const paint = painter();
	const group = new THREE.Group();
	const toe = (angle: number, length: number, colour: string, grow: number, z: number) => {
		const mesh = blobMesh(
			[
				[-0.09 - grow, 0],
				[-0.07 - grow, length * 0.6],
				[0, length + grow],
				[0.07 + grow, length * 0.6],
				[0.09 + grow, 0]
			],
			paint(colour),
			z
		);
		mesh.position.y = 0.06;
		mesh.rotation.z = angle;
		return mesh;
	};
	for (const [colour, grow, z] of [
		['#d8c08a', 0.05, 0],
		['#8a7040', 0, 0.001]
	] as const) {
		group.add(
			blobMesh(
				[
					[-0.17 - grow, -0.02],
					[0, -0.24 - grow],
					[0.17 + grow, -0.02],
					[0.11 + grow, 0.13 + grow],
					[-0.11 - grow, 0.13 + grow]
				],
				paint(colour),
				z
			),
			toe(0.55, 0.36, colour, grow, z),
			toe(0, 0.46, colour, grow, z),
			toe(-0.55, 0.36, colour, grow, z)
		);
	}
	const material = new THREE.MeshBasicMaterial();
	flatten(group, material);
	material.dispose();
	const geometry = (group.children[0] as THREE.Mesh).geometry;
	// Lying flat on the sand, toes pointing away.
	geometry.rotateX(-Math.PI / 2);
	return geometry;
}

/** A low-poly stone, its faces shaded as by the sun, so it reads as round with an unlit paint. */
function stoneShape() {
	const geometry = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
	geometry.scale(1, 0.8, 1);
	geometry.computeVertexNormals();
	const normal = geometry.getAttribute('normal');
	const light = new THREE.Vector3(-0.4, 0.8, 0.5).normalize();
	const face = new THREE.Vector3();
	const colours: number[] = [];
	for (let i = 0; i < normal.count; i++) {
		face.fromBufferAttribute(normal, i);
		const shade = 0.55 + 0.45 * Math.max(0, face.dot(light));
		colours.push(shade, shade, shade);
	}
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	return geometry;
}

/** A fountain of lava, a paper cut-out a unit tall: orange outside, yellow inside, white-hot in its throat. */
function plumeShape() {
	const paint = painter();
	const group = new THREE.Group();
	for (const [colour, width, height, z] of [
		['#f2471c', 1, 1, 0],
		['#ff8a1f', 0.68, 0.82, 0.01],
		['#ffd24a', 0.34, 0.55, 0.02]
	] as const)
		group.add(
			blobMesh(
				[
					[-0.42 * width, -0.1],
					[-0.4 * width, 0.3 * height],
					[-0.24 * width, 0.68 * height],
					[0, height],
					[0.24 * width, 0.68 * height],
					[0.4 * width, 0.3 * height],
					[0.42 * width, -0.1]
				],
				paint(colour),
				z
			)
		);
	// Drops of lava flying off its top.
	for (const [x, y, r] of [
		[-0.32, 0.95, 0.07],
		[0.3, 1.02, 0.06],
		[0.05, 1.14, 0.05]
	])
		group.add(discMesh(x, y, r, paint('#ff8a1f'), 0.01));
	const material = new THREE.MeshBasicMaterial();
	flatten(group, material);
	material.dispose();
	return (group.children[0] as THREE.Mesh).geometry;
}

type Stone = {
	from: THREE.Vector3;
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	size: number;
	/** When it's thrown, and when it came to rest, in the eruption's seconds. */
	at: number;
	rest: number;
	bounced: boolean;
	spin: THREE.Vector3;
	turn: THREE.Euler;
	glow: number;
};

const HOT = new THREE.Color('#ffd04a');
const WARM = new THREE.Color('#e0562a');
const COLD = new THREE.Color('#66574a');

/** The big eruption, once the group made it. */
class Blast {
	private readonly group = new THREE.Group();
	private readonly plumes: { mesh: THREE.Mesh; height: number; lean: number; phase: number }[] = [];
	private readonly plumePaint = new THREE.MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
		fog: false
	});
	private readonly halo = glow('#ff6a1a', 12, 0);
	private readonly stones: Stone[] = [];
	/** Where the stones will land, so they land apart. */
	private readonly spots: THREE.Vector3[] = [];
	private readonly rocks: THREE.InstancedMesh;
	private readonly rockPaint = new THREE.MeshBasicMaterial({ vertexColors: true });
	private time = 0;
	private lava = 0;
	private smoke = 0;
	private shake = 0;
	private plopped = 0;
	private volley = 0;
	private flash = 0;
	private readonly hops = new Map<Critter, number>();
	private back = false;
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();
	private readonly scale = new THREE.Vector3();
	private readonly colour = new THREE.Color();

	constructor(
		private readonly host: Host,
		private readonly glowing: Glow
	) {
		const volcano = host.props.volcano!;
		const s = volcano.scale;
		const shape = plumeShape();
		for (const [height, lean, phase] of [
			[5.6, 0, 0],
			[3.6, 0.42, 1.7],
			[3.6, -0.42, 3.1]
		]) {
			const mesh = new THREE.Mesh(shape, this.plumePaint);
			// Over the smoke and the sparks, which fly out from behind it.
			mesh.renderOrder = 3;
			this.plumes.push({ mesh, height: height * (s / 1.5), lean, phase });
			this.group.add(mesh);
		}
		this.halo.position.y = 1.2 * s;
		this.group.add(this.halo);
		// Standing in the crater, facing the children.
		this.group.position.copy(volcano.crater).add(new THREE.Vector3(0, -0.35 * s, 0));
		this.group.rotation.y = Math.atan2(
			host.camera.position.x - volcano.crater.x,
			host.camera.position.z - volcano.crater.z
		);
		host.scene.add(this.group);
		this.rocks = new THREE.InstancedMesh(stoneShape(), this.rockPaint, VOLLEYS.length * VOLLEY);
		for (let i = 0; i < this.rocks.count; i++) this.rocks.setColorAt(i, HOT);
		this.rocks.count = 0;
		this.rocks.frustumCulled = false;
		host.scene.add(this.rocks);
		host.hear(() => rumble(0.16));
		host.hear(() => fountain(13, 0.06));
		host.tremble(1);
	}

	update(dt: number) {
		const volcano = this.host.props.volcano;
		if (!volcano) return false;
		this.time += dt;
		const t = this.time;
		this.flash = Math.max(0, this.flash - dt);
		const fire = ramp(t, ...FIRE);
		const spout = ramp(t, ...SPOUT);
		const flicker = Math.sin(t * 23) * 0.5 + Math.sin(t * 37) * 0.5;
		this.glowing.set(
			0.55 + 0.45 * fire,
			3.2 + 5 * fire + flicker * 0.5 * fire + this.flash * 3,
			1 + 1.1 * fire
		);
		this.halo.material.opacity = 0.4 * fire + this.flash * 0.3;
		this.halo.scale.setScalar((9 + 3 * spout + flicker * 0.6) * (volcano.scale / 1.5));
		for (const plume of this.plumes) {
			const pulse = 0.78 + 0.22 * Math.sin(t * 6.5 + plume.phase) + this.flash * 0.25;
			plume.mesh.scale.set(plume.height * 0.62, plume.height * pulse * spout + 0.001, 1);
			plume.mesh.rotation.z = plume.lean + Math.sin(t * 3 + plume.phase) * 0.05;
		}
		this.plumePaint.opacity = Math.min(1, spout * 1.5);
		this.group.visible = fire > 0.001;
		this.erupt(dt, volcano.crater, volcano.scale, spout, ramp(t, ...SMOKE));
		// A gentle shaking all the while the fountains play.
		this.shake -= dt;
		if (spout > 0.3 && this.shake <= 0) {
			this.shake = 0.6;
			this.host.tremble(0.45);
		}
		this.throw(volcano.crater);
		this.fly(dt);
		this.run(dt);
		return t < LENGTH;
	}

	/** Lava flying up out of the crater and falling back down its sides, and a column of smoke. */
	private erupt(dt: number, crater: THREE.Vector3, s: number, spout: number, smoke: number) {
		const { particles } = this.host;
		this.lava -= dt * LAVA * spout;
		while (this.lava < 0) {
			this.lava += 1;
			particles.add(
				Kind.Ember,
				crater.clone().add(new THREE.Vector3(between(-0.6, 0.6) * s, 0.3, between(-0.3, 0.3))),
				pick(LAVA_COLOURS),
				{
					velocity: new THREE.Vector3(
						between(-3.5, 3.5),
						between(11, 17),
						between(-1, 1)
					).multiplyScalar(s / 1.5),
					gravity: 9,
					size: between(0.6, 1.2),
					life: between(2.2, 3),
					drag: 0.1
				}
			);
		}
		this.smoke -= dt * PUFFS * smoke;
		while (this.smoke < 0) {
			this.smoke += 1;
			particles.add(Kind.Puff, crater, Math.random() < 0.5 ? '#4f4744' : '#6f6560', {
				velocity: new THREE.Vector3(
					between(-0.8, 0.8) + particles.wind.x * 0.3,
					between(3, 4.5),
					0
				),
				size: between(1.8, 2.8),
				grow: 2.4,
				life: 6,
				gravity: -0.1,
				drag: 0.4
			});
		}
	}

	/** Throws a volley of glowing stones when its time comes, each to a free spot on the sand. */
	private throw(crater: THREE.Vector3) {
		if (this.volley >= VOLLEYS.length || this.time < VOLLEYS[this.volley]) return;
		this.volley++;
		for (let i = 0; i < VOLLEY; i++) {
			const flight = between(1.7, 2.4);
			const size = between(0.22, 0.42);
			const to = this.landing(crater, size);
			const from = crater.clone().add(new THREE.Vector3(between(-0.5, 0.5), 0.4, 0));
			const velocity = new THREE.Vector3(
				(to.x - from.x) / flight,
				(to.y - from.y + 4.5 * flight * flight) / flight,
				(to.z - from.z) / flight
			);
			this.stones.push({
				from,
				position: from.clone(),
				velocity,
				size,
				at: this.time + i * 0.25,
				rest: Infinity,
				bounced: false,
				spin: new THREE.Vector3(between(-6, 6), between(-6, 6), between(-6, 6)),
				turn: new THREE.Euler(),
				glow: 0
			});
		}
		this.rocks.count = this.stones.length;
	}

	/** Where a stone lands: of a few spots, the one farthest from the creatures; most in front, some far off. */
	private landing(crater: THREE.Vector3, size: number) {
		let best = new THREE.Vector3();
		let room = -Infinity;
		const far = Math.random() < 0.35;
		for (let i = 0; i < 5; i++) {
			const z = far ? between(-12, -7.5) : between(-5, 1.2);
			const x = far
				? crater.x - Math.sign(crater.x || 1) * between(3, 10)
				: between(-0.55, 0.55) * this.host.halfWidth(z);
			const spot = new THREE.Vector3(x, GROUND + size * 0.6, z);
			let nearest = Infinity;
			for (const critter of this.host.critters)
				nearest = Math.min(nearest, Math.hypot(critter.position.x - x, critter.position.z - z));
			for (const other of this.spots)
				nearest = Math.min(nearest, Math.hypot(other.x - x, other.z - z) * 1.5);
			if (nearest > room) {
				room = nearest;
				best = spot;
			}
		}
		this.spots.push(best);
		return best;
	}

	/** The stones fly, bounce once, cool, and at the end sink away into the sand. */
	private fly(dt: number) {
		const t = this.time;
		const { particles } = this.host;
		const sink = smooth((t - SINK[0]) / (SINK[1] - SINK[0]));
		for (const [i, stone] of this.stones.entries()) {
			const flying = t >= stone.at && stone.rest === Infinity;
			if (flying) {
				stone.velocity.y -= 9 * dt;
				stone.position.addScaledVector(stone.velocity, dt);
				stone.turn.x += stone.spin.x * dt;
				stone.turn.y += stone.spin.y * dt;
				stone.turn.z += stone.spin.z * dt;
				const floor = GROUND + stone.size * 0.6;
				if (stone.position.y <= floor && stone.velocity.y < 0) {
					stone.position.y = floor;
					if (stone.bounced) {
						stone.rest = t;
						stone.velocity.set(0, 0, 0);
					} else {
						// One little bounce, a puff of sand and a few sparks.
						stone.bounced = true;
						stone.velocity.set(
							stone.velocity.x * 0.3,
							-stone.velocity.y * 0.25,
							stone.velocity.z * 0.3
						);
						stone.spin.multiplyScalar(0.3);
						particles.burst(Kind.Puff, stone.position, SAND, 6, {
							size: 0.5,
							speed: 1.4,
							gravity: 0.4
						});
						particles.burst(Kind.Ember, stone.position, LAVA_COLOURS, 6, {
							size: 0.3,
							speed: 2.2,
							gravity: 4,
							life: 0.7
						});
						if (t - this.plopped > 0.2) {
							this.plopped = t;
							this.host.hear(() => plop(0.05));
						}
					}
				}
			}
			const heat = t < stone.at ? 1 : 1 - Math.max(0, t - stone.rest) / COOL;
			// A glow round it while it's hot, and a trail of sparks as it flies.
			stone.glow -= dt;
			if (t >= stone.at && heat > 0.25 && stone.glow <= 0 && sink === 0) {
				stone.glow = flying ? 0.04 : 0.12;
				particles.add(Kind.Ember, stone.position, heat > 0.6 ? '#ffb347' : '#ff7a2f', {
					size: stone.size * (flying ? 2.2 : 3.2) * Math.max(0.4, heat),
					life: flying ? 0.5 : 0.35,
					drag: 0,
					velocity: flying
						? stone.velocity.clone().multiplyScalar(-0.1)
						: new THREE.Vector3(0, 0.3, 0)
				});
			}
			if (!flying && stone.rest < Infinity && heat > 0 && Math.random() < dt * 1.5 * heat)
				particles.add(Kind.Puff, stone.position, '#8c827b', {
					velocity: new THREE.Vector3(particles.wind.x * 0.2, between(0.5, 0.9), 0),
					size: 0.35,
					grow: 1.5,
					life: 1.8,
					drag: 0.4
				});
			this.colour
				.copy(COLD)
				.lerp(WARM, smooth(heat * 2))
				.lerp(HOT, smooth(heat * 2 - 1));
			this.rocks.setColorAt(i, this.colour);
			const shown = t >= stone.at ? stone.size * (1 - sink) : 0;
			this.turn.setFromEuler(stone.turn);
			this.scale.setScalar(Math.max(0.0001, shown));
			const at = stone.position.clone();
			at.y -= stone.size * sink;
			this.rocks.setMatrixAt(i, this.matrix.compose(at, this.turn, this.scale));
		}
		this.rocks.instanceMatrix.needsUpdate = true;
		if (this.rocks.instanceColor) this.rocks.instanceColor.needsUpdate = true;
	}

	/** The creatures skip off to the sides, out of the stones' way, with happy hops, and wander back after. */
	private run(dt: number) {
		const t = this.time;
		if (t >= RUN.from && t < RUN.to) {
			const start = t - dt < RUN.from;
			if (start) this.host.hear(() => skip(0.05));
			for (const critter of this.host.critters) {
				if (critter.mode !== 'live') continue;
				const side = Math.sign(critter.position.x) || 1;
				const half = this.host.halfWidth(critter.position.z);
				// Hardest in the middle, and easing off as they near the side.
				const push = RUN.push * (1 - smooth(Math.abs(critter.position.x) / (half * 0.85))) + 0.4;
				critter.nudge(new THREE.Vector3(side * push * dt, 0, 0));
				const next = this.hops.get(critter) ?? t + between(0, 0.5);
				if (t >= next) {
					critter.startle();
					this.hops.set(critter, t + between(1.4, 2.6));
				} else this.hops.set(critter, next);
			}
		}
		if (!this.back && t >= RUN.back) {
			this.back = true;
			this.host.hear(() => skip(0.04));
		}
	}

	/** Whether a touch is on the volcano's cone, between its foot and its crater, or on a stone. */
	hits(x: number, y: number) {
		return this.onVolcano(x, y) || this.stoneAt(x, y) !== undefined;
	}

	touch(x: number, y: number) {
		const stone = this.stoneAt(x, y);
		const { particles } = this.host;
		if (stone) {
			// A hot stone spits sparks; a cool one gives a little puff of sand.
			const hot = this.time - stone.rest < COOL * 0.6;
			particles.burst(hot ? Kind.Ember : Kind.Puff, stone.position, hot ? LAVA_COLOURS : SAND, 10, {
				size: hot ? 0.35 : 0.45,
				speed: 2,
				gravity: hot ? 3 : 0.5
			});
			this.host.hear(() => plop(0.06));
			return;
		}
		// The volcano: a spurt of lava higher still.
		const volcano = this.host.props.volcano!;
		this.flash = 0.8;
		particles.burst(Kind.Ember, volcano.crater, LAVA_COLOURS, 24, {
			size: 0.9,
			speed: 7,
			gravity: 5,
			life: 1.8
		});
		this.host.tremble(0.4);
	}

	private stoneAt(x: number, y: number) {
		return this.stones.find(
			(stone) =>
				stone.rest < Infinity &&
				this.time < SINK[0] &&
				near(this.host, stone.position, stone.size * 2, x, y)
		);
	}

	private onVolcano(x: number, y: number) {
		const volcano = this.host.props.volcano;
		if (!volcano) return false;
		const top = onScreen(this.host, volcano.crater);
		const foot = volcano.crater.clone().setY(GROUND);
		const bottom = onScreen(this.host, foot);
		const t = (y - top.y) / (bottom.y - top.y);
		if (t < -0.3 || t > 1) return false;
		const half = (0.9 + 3.3 * Math.max(0, t)) * volcano.scale * pixels(this.host, foot);
		return Math.abs(x - (top.x + (bottom.x - top.x) * t)) < half;
	}

	dispose() {
		this.glowing.release();
		this.group.removeFromParent();
		this.plumes[0].mesh.geometry.dispose();
		this.plumePaint.dispose();
		this.halo.material.dispose();
		this.rocks.removeFromParent();
		this.rocks.geometry.dispose();
		this.rocks.dispose();
		this.rockPaint.dispose();
	}
}

export class Quake implements Gathering {
	private readonly glowing: Glow;
	private prints: THREE.InstancedMesh | undefined;
	/** One footprint's shape, made once and shared by every print. */
	private readonly printShape = footprint();
	private readonly printPaint = new THREE.MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		polygonOffset: true,
		polygonOffsetFactor: -2,
		polygonOffsetUnits: -2
	});
	private next = 0;
	/** How long since the eruption began, as the footprints fade away. */
	private fading = 0;
	private level = 0;
	private time = 0;
	private smoke = 0;
	private spit = 0;
	private thudded = -Infinity;
	private readonly grumbled = GRUMBLES.map(() => false);
	private blast: Blast | undefined;
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();

	constructor(private readonly host: Host) {
		this.glowing = new Glow(host);
	}

	gather(dt: number, level: number) {
		const was = this.level;
		this.level = level;
		// Nothing at all until the group starts, and once it has all died away.
		if (level <= 0) {
			if (was > 0 || this.prints) this.calm();
			return;
		}
		this.time += dt;
		const volcano = this.host.props.volcano;
		if (volcano) this.wake(dt, level, volcano.crater, volcano.scale);
		this.printPaint.opacity = PRINT_ALPHA * smooth(level * 4);
	}

	/** The volcano wakes as the group gathers: it glows, smokes, spits sparks, and grumbles now and then. */
	private wake(dt: number, level: number, crater: THREE.Vector3, s: number) {
		const flicker = Math.sin(this.time * 11) * 0.3 + Math.sin(this.time * 17) * 0.2;
		this.glowing.set(0.55 + 0.4 * level, 3.2 + 2.4 * level + flicker * level, 1 + 0.9 * level);
		const { particles } = this.host;
		this.smoke -= dt * (1 + 5 * level);
		while (this.smoke < 0) {
			this.smoke += 1;
			const grey = new THREE.Color('#a39890').lerp(new THREE.Color('#5a524e'), level);
			particles.add(Kind.Puff, crater, grey, {
				velocity: new THREE.Vector3(0.25 + particles.wind.x * 0.3, between(1, 1.6) + level, 0),
				size: between(1, 1.5) * (s / 1.5) * (1 + level * 0.4),
				grow: 2.4,
				life: 5.5,
				gravity: -0.05,
				drag: 0.1
			});
		}
		this.spit -= dt * Math.max(0, level - 0.5) * 24;
		while (this.spit < 0) {
			this.spit += 1;
			particles.add(Kind.Ember, crater, pick(LAVA_COLOURS), {
				velocity: new THREE.Vector3(
					between(-1.5, 1.5),
					between(5, 9),
					between(-0.5, 0.5)
				).multiplyScalar(s / 1.5),
				gravity: 9,
				size: between(0.4, 0.7),
				life: 1.6,
				drag: 0.1
			});
		}
		for (const [i, at] of GRUMBLES.entries()) {
			if (level < at - 0.15) this.grumbled[i] = false;
			if (level < at || this.grumbled[i]) continue;
			this.grumbled[i] = true;
			this.host.hear(() => rumble(0.05 + 0.04 * i));
			this.host.tremble(0.3 + 0.2 * i);
			particles.burst(Kind.Puff, crater, ['#6f6560', '#8c827b'], 6 + 3 * i, {
				size: 1.4,
				speed: 1.4,
				gravity: -0.4,
				life: 2.5
			});
		}
	}

	touched(x: number, y: number) {
		const at = this.host.worldAt(x, y);
		const { particles } = this.host;
		const onGround = Math.abs(at.y - (GROUND + 0.1)) < 0.01;
		if (onGround) this.print(at);
		// A ring of dust puffing out along the ground, or a puff in the air.
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
			particles.add(Kind.Puff, at, pick(SAND), {
				velocity: onGround
					? new THREE.Vector3(Math.cos(a) * 1.8, between(0.15, 0.4), Math.sin(a) * 0.9)
					: new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(1.2),
				size: between(0.32, 0.45),
				grow: 1.2,
				life: 0.9,
				drag: 3
			});
		}
		// A lone child feeding the dinosaurs stomps softly; the whole group shakes the ground.
		const { tremble, gain } = STOMP;
		this.host.tremble(tremble[0] + (tremble[1] - tremble[0]) * this.level);
		if (this.host.time - this.thudded > STOMP.every) {
			this.thudded = this.host.time;
			const loud = gain[0] + (gain[1] - gain[0]) * this.level;
			this.host.hear(() => stomp(loud));
		}
	}

	/** A footprint pressed into the sand at `at`; the oldest goes when there are too many. */
	private print(at: THREE.Vector3) {
		if (!this.prints) {
			this.prints = new THREE.InstancedMesh(this.printShape, this.printPaint, PRINTS);
			this.prints.count = 0;
			this.prints.frustumCulled = false;
			this.prints.renderOrder = 1;
			this.host.scene.add(this.prints);
		}
		const prints = this.prints;
		const i = this.next;
		this.next = (this.next + 1) % PRINTS;
		prints.count = Math.max(prints.count, i + 1);
		this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, between(-0.35, 0.35));
		const size = between(1.15, 1.35);
		prints.setMatrixAt(
			i,
			this.matrix.compose(
				new THREE.Vector3(at.x, GROUND + 0.012, at.z),
				this.turn,
				new THREE.Vector3(size * (Math.random() < 0.5 ? -1 : 1), 1, size)
			)
		);
		prints.instanceMatrix.needsUpdate = true;
		this.printPaint.opacity = PRINT_ALPHA * smooth(this.level * 4);
	}

	/** Lets go of the gathering's own things once it's died away. */
	private calm() {
		this.glowing.release();
		this.grumbled.fill(false);
		this.forget();
	}

	/** The footprints go. */
	private forget() {
		if (this.prints) {
			this.prints.removeFromParent();
			this.prints.dispose();
			this.prints = undefined;
			this.next = 0;
		}
	}

	burst() {
		this.blast?.dispose();
		this.grumbled.fill(false);
		this.fading = 0;
		this.blast = this.host.props.volcano ? new Blast(this.host, this.glowing) : undefined;
	}

	update(dt: number) {
		// The children's footprints fade as the eruption begins.
		this.fading += dt;
		if (this.prints) {
			this.printPaint.opacity = PRINT_ALPHA * (1 - smooth(this.fading / 2));
			if (this.fading > 2) this.forget();
		}
		if (this.blast?.update(dt)) return true;
		// Like after any eruption, the volcano rests before a touch can make it erupt again.
		if (this.blast) this.host.rest(VOLCANO_REST);
		this.blast?.dispose();
		this.blast = undefined;
		this.level = 0;
		this.forget();
		return false;
	}

	hits(x: number, y: number) {
		return this.blast?.hits(x, y) ?? false;
	}

	touch(x: number, y: number) {
		this.blast?.touch(x, y);
	}

	dispose() {
		this.blast?.dispose();
		this.blast = undefined;
		this.calm();
		this.printShape.dispose();
		this.printPaint.dispose();
	}
}
