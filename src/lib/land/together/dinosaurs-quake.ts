// When the children all tap, they stomp like dinosaurs, and the volcano wakes. Every tap that counts is a stomp:
// a big three-toed footprint pressed into the sand where the finger landed, a ring of dust puffing out of it and
// a little tremble. As they gather, the volcano grumbles, smokes more, its lava glows brighter and it spits a few
// sparks. When they're enough, it has its biggest eruption of all, bigger than the one that comes by itself:
// fountains of lava, a column of smoke, and glowing stones arcing out over the valley to land in the sand, where
// they cool from orange to dark stones. The creatures skip off to the sides out of the way, happily, and come
// back after. A deep, soft rumble, never a bang. Then the stones sink into the sand and all is as it was.

import * as THREE from 'three';
import { bake, blobMesh, discMesh, free, painter } from '#lib/engine/cutouts.ts';
import { near } from '#lib/engine/view.ts';
import { between, pick, ramp, rise, smooth } from '#lib/maths.ts';
import { rumble } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Critter } from '../critter.ts';
import { glow, LAVA_COLOURS, onVolcano, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND, type Volcano } from '../scenery.ts';
import { fountain, plop, skip, stomp } from './dinosaurs-sounds.ts';

/** The quake's name for how hot it has the volcano (scenery.ts). */
const HEAT = 'quake';

// The gathering.

/** The footprints: how many at most (the oldest goes), and how dark at their darkest. */
const PRINTS = 40;
const PRINT_ALPHA = 0.75;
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
	// Lying flat on the sand, toes pointing away.
	return bake(group.children as THREE.Mesh[]).rotateX(-Math.PI / 2);
}

/** A low-poly stone, its faces shaded as by the sun, so it reads as round with an unlit paint. */
function stoneShape() {
	const geometry = new THREE.IcosahedronGeometry(1, 0);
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
	return bake(group.children as THREE.Mesh[]);
}

type Stone = {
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
	private readonly rocks = new THREE.InstancedMesh(
		stoneShape(),
		new THREE.MeshBasicMaterial({ vertexColors: true }),
		VOLLEYS.length * VOLLEY
	);
	private time = 0;
	private lava = 0;
	private smoke = 0;
	private shake = 0;
	private plopped = 0;
	private flash = 0;
	private readonly hops = new Map<Critter, number>();
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();
	private readonly scale = new THREE.Vector3();
	private readonly colour = new THREE.Color();

	constructor(
		private readonly host: Host,
		private readonly volcano: Volcano
	) {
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
		for (let i = 0; i < this.rocks.count; i++) this.rocks.setColorAt(i, HOT);
		this.rocks.count = 0;
		this.rocks.frustumCulled = false;
		host.scene.add(this.rocks);
		host.hear(() => rumble(0.16));
		host.hear(() => fountain(13, 0.06));
		host.tremble(1);
		for (const at of VOLLEYS) host.later(at, () => this.throw());
		host.later(RUN.from, () => host.hear(() => skip(0.05)));
		host.later(RUN.back, () => host.hear(() => skip(0.04)));
	}

	update(dt: number) {
		const { volcano } = this;
		this.time += dt;
		const t = this.time;
		this.flash = Math.max(0, this.flash - dt);
		const fire = ramp(t, ...FIRE);
		const spout = ramp(t, ...SPOUT);
		const flicker = Math.sin(t * 23) * 0.5 + Math.sin(t * 37) * 0.5;
		volcano.heat(HEAT, {
			opacity: 0.55 + 0.45 * fire,
			size: 3.2 + 5 * fire + flicker * 0.5 * fire + this.flash * 3,
			lava: 1 + 1.1 * fire
		});
		this.halo.material.opacity = 0.4 * fire + this.flash * 0.3;
		this.halo.scale.setScalar((9 + 3 * spout + flicker * 0.6) * (volcano.scale / 1.5));
		for (const plume of this.plumes) {
			const pulse = 0.78 + 0.22 * Math.sin(t * 6.5 + plume.phase) + this.flash * 0.25;
			plume.mesh.scale.set(plume.height * 0.62, plume.height * pulse * spout + 0.001, 1);
			plume.mesh.rotation.z = plume.lean + Math.sin(t * 3 + plume.phase) * 0.05;
		}
		this.plumePaint.opacity = Math.min(1, spout * 1.5);
		this.group.visible = fire > 0.001;
		this.erupt(dt, spout, ramp(t, ...SMOKE));
		// A gentle shaking all the while the fountains play.
		this.shake -= dt;
		if (spout > 0.3 && this.shake <= 0) {
			this.shake = 0.6;
			this.host.tremble(0.45);
		}
		this.fly(dt);
		this.run(dt);
		return t < LENGTH;
	}

	/** Lava flying up out of the crater and falling back down its sides, and a column of smoke. */
	private erupt(dt: number, spout: number, smoke: number) {
		const { particles } = this.host;
		const { crater, scale: s } = this.volcano;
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

	/** Throws a volley of glowing stones, each to a free spot on the sand. */
	private throw() {
		const { crater } = this.volcano;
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
				position: from,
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
			for (const critter of this.host.creatures)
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
		const sink = rise(t, SINK[0], SINK[1]);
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
		if (t < RUN.from || t >= RUN.to) return;
		for (const critter of this.host.creatures) {
			if (critter.mode !== 'live') continue;
			const side = Math.sign(critter.position.x) || 1;
			const half = this.host.halfWidth(critter.position.z);
			// Hardest in the middle, and easing off as they near the side.
			const push = RUN.push * (1 - smooth(Math.abs(critter.position.x) / (half * 0.85))) + 0.4;
			critter.nudge(side * push * dt);
			const next = this.hops.get(critter) ?? t + between(0, 0.5);
			if (t >= next) {
				critter.startle();
				this.hops.set(critter, t + between(1.4, 2.6));
			} else this.hops.set(critter, next);
		}
	}

	/** A touch: true when it's on a stone that landed, or on the volcano, from its foot to over its crater. */
	touch(x: number, y: number) {
		const { host, volcano } = this;
		const { particles } = host;
		const stone = this.stones.find(
			({ rest, position, size }) =>
				rest < Infinity && this.time < SINK[0] && near(host, position, size * 2, x, y)
		);
		if (stone) {
			// A hot stone spits sparks; a cool one gives a little puff of sand.
			const hot = this.time - stone.rest < COOL * 0.6;
			particles.burst(hot ? Kind.Ember : Kind.Puff, stone.position, hot ? LAVA_COLOURS : SAND, 10, {
				size: hot ? 0.35 : 0.45,
				speed: 2,
				gravity: hot ? 3 : 0.5
			});
			host.hear(() => plop(0.06));
			return true;
		}
		if (!onVolcano(host, volcano, x, y, 0.3)) return false;
		// The volcano: a spurt of lava higher still.
		this.flash = 0.8;
		particles.burst(Kind.Ember, volcano.crater, LAVA_COLOURS, 24, {
			size: 0.9,
			speed: 7,
			gravity: 5,
			life: 1.8
		});
		host.tremble(0.4);
		return true;
	}

	dispose() {
		this.volcano.heat(HEAT);
		free(this.group);
		free(this.rocks);
	}
}

export class Quake implements Gathering {
	/** The valley always has its volcano (src/lib/worlds/dinosaurs/index.ts). */
	private readonly volcano: Volcano;
	private readonly prints = new THREE.InstancedMesh(
		footprint(),
		new THREE.MeshBasicMaterial({
			vertexColors: true,
			transparent: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -2,
			polygonOffsetUnits: -2
		}),
		PRINTS
	);
	private next = 0;
	/** How long since the eruption began, as the footprints fade away. */
	private fading = 0;
	private level = 0;
	private smoke = 0;
	private spit = 0;
	private thudded = -Infinity;
	private readonly grumbled = GRUMBLES.map(() => false);
	private blast: Blast | undefined;
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();

	constructor(private readonly host: Host) {
		this.volcano = host.props.volcano!;
		this.prints.frustumCulled = false;
		this.prints.renderOrder = 1;
		this.fade(0);
		host.scene.add(this.prints);
	}

	gather(dt: number, level: number) {
		this.level = level;
		this.fade(smooth(level * 4));
		if (level > 0) return this.wake(dt, level);
		// Nothing at all until the group starts, and once it has all died away.
		this.volcano.heat(HEAT);
		this.grumbled.fill(false);
	}

	/** The volcano wakes as the group gathers: it glows, smokes, spits sparks, and grumbles now and then. */
	private wake(dt: number, level: number) {
		const { crater, scale: s } = this.volcano;
		const flicker = Math.sin(this.host.time * 11) * 0.3 + Math.sin(this.host.time * 17) * 0.2;
		this.volcano.heat(HEAT, {
			opacity: 0.55 + 0.4 * level,
			size: 3.2 + 2.4 * level + flicker * level,
			lava: 1 + 0.9 * level
		});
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
		const ground = this.host.groundAt(x, y);
		const at = ground ?? this.host.worldAt(x, y);
		const { particles } = this.host;
		if (ground) this.print(ground);
		// A ring of dust puffing out along the ground, or a puff in the air.
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
			particles.add(Kind.Puff, at, pick(SAND), {
				velocity: ground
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
		const { prints } = this;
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
	}

	/** Shows the footprints, from 0 to 1; once they've faded away, they're forgotten. */
	private fade(shown: number) {
		this.prints.material.opacity = PRINT_ALPHA * shown;
		this.prints.visible = shown > 0;
		if (!this.prints.visible) this.prints.count = this.next = 0;
	}

	rehearse(host: Host) {
		new Blast(host, this.volcano);
	}

	burst() {
		this.fading = 0;
		this.blast = new Blast(this.host, this.volcano);
	}

	update(dt: number) {
		// The children's footprints fade as the eruption begins.
		this.fading += dt;
		this.fade(1 - smooth(this.fading / 2));
		if (this.blast!.update(dt)) return true;
		this.blast!.dispose();
		this.blast = undefined;
		// Like after any eruption, the volcano rests before a touch can make it erupt again.
		this.volcano.rest(this.host.time);
		return false;
	}

	touch(x: number, y: number) {
		return this.blast!.touch(x, y);
	}

	dispose() {
		this.blast?.dispose();
		free(this.prints);
	}
}
