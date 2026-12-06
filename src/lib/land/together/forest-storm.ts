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
import { gust, rain } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Critter } from '../critter.ts';
import { bake, between, glow, onPlane, ramp, smooth, streak, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND, type Swaying } from '../scenery.ts';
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
	const parts: THREE.Mesh[] = [];
	const paint = (colour: string) => new THREE.MeshBasicMaterial({ color: colour });
	const disc = (x: number, y: number, r: number, colour: string, z: number) => {
		const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 18), paint(colour));
		mesh.position.set(x, y, z);
		parts.push(mesh);
	};
	for (const [x, y, r] of [
		[-0.86, 0.13, 0.15],
		[-0.68, 0.2, 0.26],
		[-0.32, 0.38, 0.4],
		[0.14, 0.46, 0.46],
		[0.56, 0.3, 0.32],
		[0.82, 0.16, 0.18]
	])
		disc(x, y, r, '#8a94a2', 0);
	for (const [x, y, r] of [
		[-0.66, 0.28, 0.16],
		[-0.34, 0.5, 0.27],
		[0.1, 0.6, 0.3],
		[0.54, 0.38, 0.19]
	])
		disc(x, y, r, '#a3acb8', 0.01);
	// A darker, lumpy underside, so a row of clouds ends in soft bumps rather than one straight line.
	for (const [x, y, r] of [
		[-0.8, 0.07, 0.1],
		[-0.56, 0.04, 0.14],
		[-0.24, 0.0, 0.17],
		[0.12, 0.01, 0.17],
		[0.46, 0.04, 0.14],
		[0.74, 0.08, 0.11]
	])
		disc(x, y, r, '#6c7684', -0.01);
	const paints = parts.map((p) => p.material as THREE.Material);
	const geometry = bake(parts);
	for (const p of paints) p.dispose();
	return geometry;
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
	/** The props that sway, and how much each leaned and swayed before the storm. */
	private readonly swaying: { entry: Swaying; lean: number; sway: number }[];
	private readonly group = new THREE.Group();
	private readonly clouds: Cloud[] = [];
	private readonly cloudGeometry = cloudShape();
	private readonly cloudPaint = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
	private readonly flash = glow('#f4f7ff', 1, 0);
	private readonly beams: THREE.Mesh[] = [];
	private readonly mushrooms: Mushrooms;
	private readonly leafColours: string[];
	/** What the storm shows now: how far the clouds have closed, how grey the world is, how bent the trees. */
	private cover = 0;
	private grey = 0;
	private bent = 0;
	/** Seconds into the burst, or -1 when it isn't bursting. */
	private time = -1;
	/** Where the burst began from: the clouds' cover and the world's grey. */
	private from = { cover: 0, grey: 0 };
	private way = 1;
	private leaves = 0;
	private drops = 0;
	/** How many thunders have glowed, and how many have rolled. */
	private thunders = 0;
	private rolled = 0;
	private flashAt = -9;
	private swings = 0;
	private sprouted = false;
	private heard = { rain: false, wind: 0 };
	private last = { x: 0, y: 0, time: -9 };
	private clock = 0;
	/** The creatures who'll hop at the thunder, and when. */
	private readonly startles: { at: number; critter: Critter }[] = [];

	constructor(private readonly host: Host) {
		this.trees = trees(host);
		this.swaying = host.props.swaying.map((entry) => ({
			entry,
			lean: entry.lean,
			sway: entry.sway
		}));
		this.leafColours = host.world.scene.drift?.colours ?? ['#e8a33d', '#d9552b', '#c9b03d'];
		for (let i = 0; i < CLOUDS; i++) {
			const side = i % 2 ? 1 : -1;
			const rank = Math.floor(i / 2);
			const width = between(13, 16);
			const mesh = new THREE.Mesh(this.cloudGeometry, this.cloudPaint);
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
		if (this.time >= 0) {
			// Something else ended the burst before it was over: it calms down from where it was.
			this.time = -1;
			this.startles.length = 0;
			this.showBeams(0);
		}
		if (level <= 0 && this.cover <= 0 && this.grey <= 0 && this.bent <= 0) return;
		this.clock += dt;
		const follow = Math.min(1, dt * 1.5);
		this.cover = settle(this.cover + (level - this.cover) * follow);
		this.grey = settle(this.grey + (level * GATHER_GREY - this.grey) * follow);
		this.bend(settle(this.bent + (level * 0.45 - this.bent) * follow));
		this.shade(this.grey);
		this.place(this.cover, this.grey);
		if (level <= 0) {
			this.heard.wind = 0;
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
		if (this.heard.wind < marks.length && level > marks[this.heard.wind]) {
			this.heard.wind++;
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
		this.time = 0;
		this.from = { cover: this.cover, grey: this.grey };
		this.way = Math.sign(this.host.particles.wind.x) || (Math.random() < 0.5 ? -1 : 1);
		this.thunders = this.rolled = 0;
		this.flashAt = -9;
		this.swings = 0;
		this.sprouted = false;
		this.heard.rain = false;
		this.startles.length = 0;
		this.host.hear(() => storm(LENGTH - 9, 0.045));
	}

	update(dt: number) {
		this.time += dt;
		this.clock += dt;
		const t = this.time;
		const { particles } = this.host;

		// The clouds close over the sky and the world goes grey, and later they part and the grey lifts.
		this.cover =
			(this.from.cover + (1 - this.from.cover) * smooth(t / 2)) *
			(1 - smooth((t - PARTING[0]) / (PARTING[1] - PARTING[0])));
		this.grey =
			(this.from.grey + (1 - this.from.grey) * smooth(t / 2.5)) *
			(1 - smooth((t - CLEARING[0]) / (CLEARING[1] - CLEARING[0])));
		this.shade(this.grey);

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
		this.place(this.cover, this.grey);
		this.blowLeaves(dt, LEAVES * blowing * (0.4 + (0.6 * Math.abs(particles.wind.x)) / WIND));

		// Rain, slanting with the wind.
		const raining = ramp(t, ...RAINING);
		if (!this.heard.rain && t > RAINING[0]) {
			this.heard.rain = true;
			this.host.hear(() => rain(RAINING[3] - RAINING[0], 0.04));
		}
		this.drops -= dt * DROPS * raining;
		while (this.drops < 0) {
			this.drops += 1;
			const z = between(-12, 3);
			const y = between(6, 9);
			particles.add(
				Kind.Rain,
				new THREE.Vector3(between(-1.1, 1.1) * this.host.halfWidth(z), y, z),
				'#d6ecff',
				{
					velocity: new THREE.Vector3(particles.wind.x * 0.6, -12, 0),
					size: 0.32,
					life: (y - GROUND) / 12,
					drag: 0
				}
			);
		}

		// Thunder far away: a soft glow inside a cloud, a low roll a moment later, and the creatures hop.
		if (this.thunders < THUNDER.length && t >= THUNDER[this.thunders]) {
			this.thunders++;
			this.flashAt = t;
			const cloud = this.clouds[Math.floor(Math.random() * 6)];
			this.flash.position.x = cloud.mesh.position.x + between(-0.2, 0.2) * cloud.width;
			this.flash.position.y = cloud.mesh.position.y + cloud.width * 0.3;
			this.flash.scale.setScalar(cloud.width * 1.5);
			for (const critter of this.host.critters)
				this.startles.push({ critter, at: t + HEARD_AFTER + 0.1 + Math.random() * 0.5 });
		}
		if (this.rolled < this.thunders && t >= this.flashAt + HEARD_AFTER) {
			this.rolled++;
			this.host.hear(() => thunder(0.07));
		}
		const lit = (t - this.flashAt) / FLASH;
		(this.flash.material as THREE.SpriteMaterial).opacity =
			lit >= 0 && lit < 1 ? 0.55 * Math.sin(Math.PI * lit) * (0.75 + 0.25 * Math.sin(t * 38)) : 0;
		for (let i = this.startles.length - 1; i >= 0; i--)
			if (this.startles[i].at <= t) {
				this.startles[i].critter.startle();
				this.startles.splice(i, 1);
			}

		this.huddle(dt, blowing);

		// Afterwards: mushrooms where the creatures walk, and a sunbeam through the parting clouds.
		if (!this.sprouted && t >= MUSHROOMS_AT) {
			this.sprouted = true;
			this.mushrooms.sprout();
		}
		this.mushrooms.update(dt);
		this.showBeams(ramp(t, ...SUNBEAM));

		if (t < LENGTH) return true;
		this.time = -1;
		this.cover = this.grey = 0;
		this.shade(0);
		this.place(0, 0);
		this.bend(0);
		this.showBeams(0);
		return false;
	}

	/** Greys the world, through its mood, and lets go of it when it's clear. */
	private shade(grey: number) {
		if (grey > 0) this.host.mood.set(MOOD, { dim: grey });
		else this.host.mood.clear(MOOD);
	}

	/** Bends the trees: they lean and sway more than in an ordinary wind, by `amount` (0 as they are, 1 most). */
	private bend(amount: number) {
		if (amount === this.bent) return;
		this.bent = amount;
		for (const { entry, lean, sway } of this.swaying) {
			entry.lean = lean * (1 + amount * LEAN_MORE);
			entry.sway = sway * (1 + amount * SWAY_MORE);
		}
	}

	/** Slides the storm clouds in from the sides as far as `cover`, darker as the world greys. */
	private place(cover: number, grey: number) {
		this.group.visible = cover > 0.001;
		if (!this.group.visible) return;
		this.cloudPaint.color.setScalar(Math.min(1, 1.05 - 0.3 * grey));
		const wind = this.host.particles.wind.x;
		for (const [i, cloud] of this.clouds.entries()) {
			const half = this.host.halfWidth(cloud.mesh.position.z);
			const out = cloud.side * (half + cloud.width + 1);
			const home = cloud.side * cloud.home * half;
			const come = smooth((cover - cloud.late) / 0.55);
			cloud.mesh.position.x =
				out + (home - out) * come + Math.sin(this.clock * 0.15 + i * 1.7) * 0.8 + wind * 0.3;
			cloud.mesh.position.y = cloud.y + Math.sin(this.clock * 0.2 + i) * 0.15;
		}
	}

	/** A leaf colour: a tree's own, or one of the forest's falling leaves'. */
	private pick(tree?: Tree) {
		if (tree && Math.random() < 0.6)
			return tree.leaves.clone().offsetHSL(between(-0.02, 0.02), 0, between(-0.06, 0.08));
		return this.leafColours[Math.floor(Math.random() * this.leafColours.length)];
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
				const tree = this.trees[Math.floor(Math.random() * this.trees.length)];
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
		const critters = this.host.critters.filter((c) => c.mode === 'live');
		const ground = critters.filter((c) => c.way !== 'fly' && c.way !== 'float');
		if (ground.length) {
			const middle = new THREE.Vector3();
			for (const c of ground) middle.add(c.position);
			middle.divideScalar(ground.length);
			const gust = strength * Math.min(1, Math.abs(this.host.particles.wind.x) / 3);
			for (const c of ground) {
				const toward = middle.clone().sub(c.position).setY(0);
				const far = toward.length();
				if (far > HUDDLE.gap)
					c.nudge(
						toward.multiplyScalar(
							(HUDDLE.pull * strength * dt * Math.min(1, far - HUDDLE.gap)) / far
						)
					);
				// The creature has just been drawn this frame; it crouches until it's drawn again.
				const squash = c.material.uniforms.uSquash;
				squash.value = Math.max(squash.value, HUNKER * gust);
			}
		}
		const wind = this.host.particles.wind.x;
		for (const c of critters)
			if (c.way === 'fly' || c.way === 'float')
				c.nudge(new THREE.Vector3(wind * 0.4 * strength * dt, -1.2 * strength * dt, 0));
	}

	/** The sunbeams slanting down from the sun through the parting clouds, `amount` bright. */
	private showBeams(amount: number) {
		const on = amount > 0.001 && this.host.sky.uniforms.uSunOn.value > 0;
		for (const beam of this.beams) beam.visible = on;
		if (!on) return;
		const { width, height } = this.host.screen();
		const sun = this.host.sky.uniforms.uSun.value;
		const z = -22;
		const from = onPlane(this.host, sun.x * width, (1 - sun.y) * height, z);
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
			(beam.material as THREE.ShaderMaterial).uniforms.uAlpha.value =
				amount * [0.22, 0.17, 0.13][i] * (0.9 + 0.1 * Math.sin(this.clock * 0.7 + i * 2));
		}
	}

	dispose() {
		// Gone in the middle of the storm: its wind goes with it.
		if (this.time >= 0) this.host.particles.wind.x = 0;
		this.host.mood.clear(MOOD);
		this.bend(0);
		this.mushrooms.dispose();
		this.cloudGeometry.dispose();
		this.cloudPaint.dispose();
		(this.flash.material as THREE.Material).dispose();
		this.group.removeFromParent();
		// The beams share their shape with every streak (happenings.ts): only their paints are theirs.
		for (const beam of this.beams) {
			(beam.material as THREE.Material).dispose();
			beam.removeFromParent();
		}
	}
}
