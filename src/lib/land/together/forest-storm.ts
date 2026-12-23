// The forest's storm, which comes when the whole group drags across the board (forest.ts).
//
// As the children gather it, heavy grey clouds slide in over the sky from both sides, the world turns grey,
// the wind rises so the trees bend harder, and leaves start to blow off them; every child's drag sends a little
// whirl of leaves along their finger. When they're enough, the storm bursts for about twenty seconds: the
// clouds close over the whole sky, gusts swing one way and then the other, the trees bend hard, leaves are
// torn off them by the hundred and blown across the screen, it rains, and thunder rolls softly far away with
// no more than a glow inside a cloud. The creatures crouch low and huddle together, and give a little hop at
// the thunder. Then the rain stops, the clouds part, a sunbeam slants down, and mushrooms pop up all over the
// ground where the creatures walk, which stay a while and then shrink away. Children's taps still drop food
// all along.
//
// Everything is a few flat cut-outs (the clouds, the glow, the sunbeams), the shared particles for the leaves
// and the rain, and two drawings for all the mushrooms.

import * as THREE from 'three';
import { bake, free, part } from '#lib/engine/cutouts.ts';
import { onPlane } from '#lib/engine/view.ts';
import { between, pick, ramp, rise, smooth } from '#lib/maths.ts';
import { gust, rain } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import { glow, raindrop, streak, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { Mushrooms } from './forest-mushrooms.ts';
import { storm, thunder } from './forest-sounds.ts';
import { trees, type Tree } from './forest-trees.ts';

/** The storm's name for the world's mood (mood.ts). */
const MOOD = 'forest-storm';

/** How grey the world gets while the children gather the storm, at its fullest. */
const GATHER_GREY = 0.7;
/** The least wind there is while they gather it, at its fullest (the trees lean fully at 3). */
const GATHER_WIND = 2.6;
/** Leaves a second blown off the trees while they gather it, at its fullest. */
const GATHER_LEAVES = 26;

/** The burst's length, in seconds; the mushrooms stay on after it. */
const LENGTH = 25;
/** The wind at its strongest, and how long a gust takes to swing there and back. */
const WIND = 4;
const SWING = 7;
/** When the wind blows: up to its strongest, and down to calm. */
const BLOWING = [0, 2, 12, 15] as const;
/** When it rains, and how many drops a second. */
const RAINING = [1.5, 3.5, 12.5, 14.5] as const;
const DROPS = 140;
/** Leaves a second torn off the trees in the storm. */
const LEAVES = 55;
/** When the thunder rolls, far off: a glow in a cloud, and its sound a moment after. */
const THUNDER = [3.5, 7.8, 11.2];
const FLASH = 0.9;
const HEARD_AFTER = 0.9;
/** When the clouds part again, the grey lifts, the mushrooms come and the sunbeam shines. */
const PARTING = [13.5, 19] as const;
const CLEARING = [14, 19] as const;
const MUSHROOMS_AT = 15;
const SUNBEAM = [15, 17.5, 21, 25] as const;

/** How much more the trees lean and sway in the storm than in an ordinary wind. */
const LEAN_MORE = 1.6;
const SWAY_MORE = 1.5;
/** The creatures on the ground crouch this much in the strongest gusts (0 as they are). */
const HUNKER = 0.14;
/** How hard they're drawn together, and how close they come. */
const HUDDLE = { pull: 1.6, gap: 2.2 };

/** The storm clouds: how many, at what depth, and how big. */
const CLOUDS = 10;
const CLOUD_Z = -44;

/** A value that has come close enough to 0 is 0, so the storm stops costing anything when it's gone. */
const settle = (value: number) => (value < 0.002 ? 0 : value);

/** A storm cloud cut out of paper, two units wide: a grey body, lighter tops, and a darker underside behind. */
function cloudShape() {
	const lumps = (discs: [number, number, number][], colour: string, z: number) =>
		discs.map(([x, y, r]) => part(new THREE.CircleGeometry(r, 18), colour, x, y, z));
	return bake([
		...lumps(
			[
				[-0.86, 0.13, 0.15],
				[-0.68, 0.2, 0.26],
				[-0.32, 0.38, 0.4],
				[0.14, 0.46, 0.46],
				[0.56, 0.3, 0.32],
				[0.82, 0.16, 0.18]
			],
			'#8a94a2',
			0
		),
		...lumps(
			[
				[-0.66, 0.28, 0.16],
				[-0.34, 0.5, 0.27],
				[0.1, 0.6, 0.3],
				[0.54, 0.38, 0.19]
			],
			'#a3acb8',
			0.01
		),
		// A darker, lumpy underside, so a row of clouds ends in soft bumps rather than one straight line.
		...lumps(
			[
				[-0.8, 0.07, 0.1],
				[-0.56, 0.04, 0.14],
				[-0.24, 0.0, 0.17],
				[0.12, 0.01, 0.17],
				[0.46, 0.04, 0.14],
				[0.74, 0.08, 0.11]
			],
			'#6c7684',
			-0.01
		)
	]);
}

type Cloud = {
	mesh: THREE.Mesh;
	side: number;
	/** Where it settles, as a share of the half-width from the middle, and how high. */
	home: number;
	y: number;
	/** How far the gathering must have got before it starts coming in, 0 to 1. */
	late: number;
	width: number;
};

export class Storm implements Gathering {
	private readonly trees: Tree[];
	private readonly group = new THREE.Group();
	private readonly clouds: Cloud[] = [];
	private readonly cloudPaint = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
	private readonly flash = glow('#f4f7ff', 1, 0);
	private readonly beams: ReturnType<typeof streak>[] = [];
	private readonly mushrooms: Mushrooms;
	private readonly leafColours: string[];
	/** What the storm shows now: how far the clouds have closed, how grey the world is, how bent the trees. */
	private cover = 0;
	private grey = 0;
	private bent = 0;
	/** Seconds into the burst. */
	private time = 0;
	/** Where the burst began from: the clouds' cover and the world's grey. */
	private from = { cover: 0, grey: 0 };
	private way = 1;
	private leaves = 0;
	private drops = 0;
	/** When it last thundered. */
	private flashAt = -9;
	private swings = 0;
	/** How many sighs of wind have been heard as it gathers. */
	private sighs = 0;
	private last = { x: 0, y: 0, time: -9 };
	private clock = 0;

	constructor(private readonly host: Host) {
		this.trees = trees(host);
		this.leafColours = host.world.scene.drift?.colours ?? ['#e8a33d', '#d9552b', '#c9b03d'];
		const shape = cloudShape();
		for (let i = 0; i < CLOUDS; i++) {
			const side = i % 2 ? 1 : -1;
			const rank = Math.floor(i / 2);
			const width = between(13, 16);
			const mesh = new THREE.Mesh(shape, this.cloudPaint);
			mesh.scale.set(width * (Math.random() < 0.5 ? -1 : 1), width, 1);
			mesh.position.z = CLOUD_Z + i * 0.25;
			mesh.renderOrder = -0.4;
			this.group.add(mesh);
			this.clouds.push({
				mesh,
				side,
				home: 0.08 + rank * 0.23 + between(-0.03, 0.03),
				y: 1.5 + (rank % 2) * 2.2 + between(0, 0.8),
				// The outer ones come first, then those nearer the middle.
				late: (4 - rank) * 0.09 + between(0, 0.04),
				width
			});
		}
		this.flash.position.z = CLOUD_Z + CLOUDS * 0.25 + 0.5;
		this.group.add(this.flash);
		this.group.visible = false;
		host.scene.add(this.group);
		for (let i = 0; i < 3; i++) {
			const beam = streak('#fff1c2', { soft: 0, width: [1, 0.15], fade: 1.1 });
			beam.visible = false;
			host.scene.add(beam);
			this.beams.push(beam);
		}
		this.mushrooms = new Mushrooms(host);
	}

	gather(dt: number, level: number) {
		this.mushrooms.update(dt);
		if (level <= 0 && this.cover <= 0 && this.grey <= 0 && this.bent <= 0) return;
		this.clock += dt;
		const follow = Math.min(1, dt * 1.5);
		this.cover = settle(this.cover + (level - this.cover) * follow);
		this.grey = settle(this.grey + (level * GATHER_GREY - this.grey) * follow);
		this.bend(settle(this.bent + (level * 0.45 - this.bent) * follow));
		this.host.mood.set(MOOD, { dim: this.grey });
		this.place();
		if (level <= 0) {
			this.sighs = 0;
			return;
		}
		// The wind rises with them, the way they blow it, or keeps on the way it was.
		const { wind } = this.host.particles;
		if (Math.abs(wind.x) > 0.5) this.way = Math.sign(wind.x);
		const least = level * GATHER_WIND;
		if (Math.abs(wind.x) < least) wind.x += (this.way * least - wind.x) * Math.min(1, dt * 2);
		this.blowLeaves(dt, GATHER_LEAVES * level * level);
		// A sigh of wind as it gathers, and another as it's nearly there.
		const marks = [0.45, 0.8];
		if (this.sighs < marks.length && level > marks[this.sighs]) {
			this.sighs++;
			this.host.hear(() => gust(4, 0.03));
		}
	}

	/** A drag that counted: a little whirl of leaves blown along the finger. */
	touched(x: number, y: number) {
		let ahead = new THREE.Vector2(this.way, 0);
		const { width } = this.host.screen();
		if (
			this.clock - this.last.time < 0.4 &&
			Math.hypot(x - this.last.x, y - this.last.y) < width * 0.12
		)
			ahead = new THREE.Vector2(x - this.last.x, this.last.y - y).normalize();
		this.last = { x, y, time: this.clock };
		const at = this.host.worldAt(x, y);
		at.y = Math.max(at.y, GROUND + 0.5);
		for (let i = 0; i < 3; i++)
			this.host.particles.add(Kind.Leaf, at, this.pick(), {
				velocity: new THREE.Vector3(
					ahead.x * between(2.5, 4.5) + between(-0.6, 0.6),
					ahead.y * between(2, 3.5) + between(0.4, 1.4),
					between(-0.3, 0.3)
				),
				size: between(0.3, 0.4),
				life: between(1.8, 2.6),
				drag: 0.8,
				gravity: 0.8,
				sway: 0.8
			});
	}

	burst() {
		const { host } = this;
		this.time = 0;
		this.from = { cover: this.cover, grey: this.grey };
		this.way = Math.sign(host.particles.wind.x) || (Math.random() < 0.5 ? -1 : 1);
		this.flashAt = -9;
		this.swings = 0;
		host.hear(() => storm(LENGTH - 9, 0.045));
		host.later(RAINING[0], () => host.hear(() => rain(RAINING[3] - RAINING[0], 0.04)));
		for (const at of THUNDER) host.later(at, () => this.thunder());
		// Afterwards, mushrooms come where the creatures walk.
		host.later(MUSHROOMS_AT, () => this.mushrooms.sprout());
	}

	/** Thunder far away: a soft glow inside a cloud, a low roll a moment later, and the creatures hop. */
	private thunder() {
		const { host, flash } = this;
		this.flashAt = this.time;
		const { mesh, width } = this.clouds[Math.floor(Math.random() * 6)];
		flash.position.x = mesh.position.x + between(-0.2, 0.2) * width;
		flash.position.y = mesh.position.y + width * 0.3;
		flash.scale.setScalar(width * 1.5);
		host.later(HEARD_AFTER, () => host.hear(() => thunder(0.07)));
		for (const critter of host.creatures)
			host.later(HEARD_AFTER + between(0.1, 0.6), () => critter.startle());
	}

	update(dt: number) {
		this.time += dt;
		this.clock += dt;
		const t = this.time;
		const { particles } = this.host;

		// The clouds close over the sky and the world goes grey, and later they part and the grey lifts.
		this.cover =
			(this.from.cover + (1 - this.from.cover) * smooth(t / 2)) *
			(1 - rise(t, PARTING[0], PARTING[1]));
		this.grey =
			(this.from.grey + (1 - this.from.grey) * smooth(t / 2.5)) *
			(1 - rise(t, CLEARING[0], CLEARING[1]));
		this.host.mood.set(MOOD, { dim: this.grey });

		// Gusts swing one way and then the other, and the trees bend hard with them.
		const blowing = ramp(t, ...BLOWING);
		const swing = Math.cos((2 * Math.PI * (t + 0.5 * Math.sin(t * 0.8))) / SWING);
		const target = this.way * WIND * blowing * Math.sign(swing) * Math.sqrt(Math.abs(swing));
		particles.wind.x += (target - particles.wind.x) * Math.min(1, dt * 2.5);
		this.bend(blowing);
		if (blowing > 0.3 && t >= this.swings * (SWING / 2)) {
			this.swings++;
			this.host.hear(() => gust(3.2, 0.045));
		}
		this.place();
		this.blowLeaves(dt, LEAVES * blowing * (0.4 + (0.6 * Math.abs(particles.wind.x)) / WIND));

		// Rain, slanting with the wind.
		const raining = ramp(t, ...RAINING);
		this.drops -= dt * DROPS * raining;
		while (this.drops < 0) {
			this.drops += 1;
			raindrop(this.host, { slant: 0.6, across: 1.1 });
		}

		const lit = (t - this.flashAt) / FLASH;
		this.flash.material.opacity =
			lit >= 0 && lit < 1 ? 0.55 * Math.sin(Math.PI * lit) * (0.75 + 0.25 * Math.sin(t * 38)) : 0;
		this.huddle(dt, blowing);
		this.mushrooms.update(dt);
		// A sunbeam through the parting clouds.
		this.showBeams(ramp(t, ...SUNBEAM));
		return t < LENGTH;
	}

	/** Bends the trees: they lean and sway more than in an ordinary wind, by `amount` (0 as they are, 1 most). */
	private bend(amount: number) {
		this.bent = amount;
		const { gale } = this.host.props;
		gale.lean = 1 + amount * LEAN_MORE;
		gale.sway = 1 + amount * SWAY_MORE;
	}

	/** Slides the storm clouds in from the sides as far as they cover the sky, darker as the world greys. */
	private place() {
		this.group.visible = this.cover > 0.001;
		if (!this.group.visible) return;
		this.cloudPaint.color.setScalar(Math.min(1, 1.05 - 0.3 * this.grey));
		const wind = this.host.particles.wind.x;
		for (const [i, cloud] of this.clouds.entries()) {
			const half = this.host.halfWidth(cloud.mesh.position.z);
			const out = cloud.side * (half + cloud.width + 1);
			const home = cloud.side * cloud.home * half;
			const come = smooth((this.cover - cloud.late) / 0.55);
			cloud.mesh.position.x =
				out + (home - out) * come + Math.sin(this.clock * 0.15 + i * 1.7) * 0.8 + wind * 0.3;
			cloud.mesh.position.y = cloud.y + Math.sin(this.clock * 0.2 + i) * 0.15;
		}
	}

	/** A leaf colour: a tree's own, or one of the forest's falling leaves'. */
	private pick(tree?: Tree) {
		if (tree && Math.random() < 0.6)
			return tree.leaves.clone().offsetHSL(between(-0.02, 0.02), 0, between(-0.06, 0.08));
		return pick(this.leafColours);
	}

	/** Leaves blown off the trees' crowns, and in from beyond the screen upwind, `rate` a second. */
	private blowLeaves(dt: number, rate: number) {
		const { particles } = this.host;
		const wind = particles.wind.x;
		this.leaves -= dt * rate;
		while (this.leaves < 0) {
			this.leaves += 1;
			let at: THREE.Vector3;
			let colour: THREE.ColorRepresentation;
			if (this.trees.length && Math.random() < 0.65) {
				const tree = pick(this.trees);
				at = tree.object.localToWorld(
					new THREE.Vector3(between(-0.6, 0.6), between(1.4, 2.3), between(-0.4, 0.4))
				);
				colour = this.pick(tree);
			} else {
				const z = between(-10, 3);
				at = new THREE.Vector3(
					-(Math.sign(wind) || this.way) * (this.host.halfWidth(z) + 0.5),
					between(GROUND + 0.4, 6),
					z
				);
				colour = this.pick();
			}
			particles.add(Kind.Leaf, at, colour, {
				velocity: new THREE.Vector3(
					wind * between(1.3, 2) + between(-0.5, 0.5),
					between(-0.6, 1.4),
					between(-0.3, 0.3)
				),
				size: between(0.3, 0.42),
				life: between(3.5, 4.5),
				drag: 0.12,
				gravity: 0.4,
				sway: 0.7
			});
		}
	}

	/**
	 * The creatures in the storm: those on the ground crouch low in the gusts and draw together, and those in the
	 * air are blown a little and keep lower.
	 */
	private huddle(dt: number, strength: number) {
		if (strength <= 0) return;
		const live = this.host.creatures.filter((c) => c.mode === 'live');
		const ground = live.filter((c) => !c.airborne);
		if (ground.length) {
			const middle = new THREE.Vector3();
			for (const c of ground) middle.add(c.position);
			middle.divideScalar(ground.length);
			const gust = strength * Math.min(1, Math.abs(this.host.particles.wind.x) / 3);
			for (const c of ground) {
				const x = middle.x - c.position.x;
				const z = middle.z - c.position.z;
				const far = Math.hypot(x, z);
				const pull = (HUDDLE.pull * strength * dt * Math.min(1, far - HUDDLE.gap)) / far;
				if (far > HUDDLE.gap) c.nudge(x * pull, 0, z * pull);
				// The creature has just been drawn this frame; it crouches until it's drawn again.
				const squash = c.material.uniforms.uSquash;
				squash.value = Math.max(squash.value, HUNKER * gust);
			}
		}
		const wind = this.host.particles.wind.x;
		for (const c of live) if (c.airborne) c.nudge(wind * 0.4 * strength * dt, -1.2 * strength * dt);
	}

	/** The sunbeams slanting down from the sun through the parting clouds, `amount` bright. */
	private showBeams(amount: number) {
		const { sun } = this.host.world.scene.sky;
		for (const beam of this.beams) beam.visible = amount > 0.001;
		if (amount <= 0.001) return;
		const { width, height } = this.host.screen();
		const z = -22;
		const from = onPlane(this.host, sun.x * width, sun.y * height, z);
		for (const [i, beam] of this.beams.entries()) {
			const to = onPlane(
				this.host,
				sun.x * width - width * [0.1, 0.3, 0.52][i],
				height * [1.05, 1.0, 0.92][i],
				z
			);
			beam.position.copy(from);
			beam.rotation.z = Math.atan2(from.y - to.y, from.x - to.x);
			beam.scale.set(from.distanceTo(to), [5, 7, 4][i], 1);
			beam.material.uniforms.uAlpha.value =
				amount * [0.22, 0.17, 0.13][i] * (0.9 + 0.1 * Math.sin(this.clock * 0.7 + i * 2));
		}
	}

	dispose() {
		this.mushrooms.dispose();
		free(this.group);
		for (const beam of this.beams) free(beam);
	}
}
