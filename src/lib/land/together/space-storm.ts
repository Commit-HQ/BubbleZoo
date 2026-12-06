// Space's weather: a storm of meteors the children steer. While the whole group drags across the board, shooting
// stars come, more and more, flying the way the children drag, and a colourful glow gathers at the edge of the
// sky they come from; each child's drag leaves a few sparkles at their finger. When the group is enough, a big,
// colourful meteor storm streaks across the sky the way they dragged, dozens of meteors, some bursting into
// sparkles, with an airy rush and bells like sparks, and the planets wobble as it passes. As it calms, the last
// meteors come slowly, golden, and leave stardust behind them: food the creatures float to and eat. A child who
// catches a meteor with a finger bursts it into sparkles. Then space is as it was, and the stardust is the treat.

import * as THREE from 'three';
import type { Gathering } from '#lib/worlds/together.ts';
import { between, glow, onScreen, ramp, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { Lights, toEdge, view } from './space-light.ts';
import { rush, sparkle, stardust, streakBy } from './space-sounds.ts';

const random = Math.random;

/** The build-up: shooting stars far off, more with the level, flying the way the children drag. */
const GATHER = {
	/** Shooting stars a second at level 1; fewer below, by the level to the power of `curve`. */
	rate: 5,
	curve: 1.3,
	depth: [-30, -20],
	speed: [24, 32],
	length: [8, 13],
	width: 0.36,
	/** How far a shooting star may stray from the dragged way, in radians either side. */
	spread: 0.14,
	/** The least seconds between two whooshes. */
	hush: 0.25
} as const;

/** How the dragged way is found from the touches the group's measure counts (every ~60 px of all drags). */
const TRACK = {
	/** How far a finger's next counted point may be from its last, in pixels. */
	reach: 420,
	/** How long a finger's last point is remembered, in seconds. */
	memory: 1.2,
	/** How long the steps so far count towards the way: they lose about two thirds in this many seconds. */
	forget: 3,
	/** How many steps' worth it takes before the way follows them. */
	sure: 1.5,
	/** How quickly the way turns to follow, a share a second. */
	turn: 2.5
} as const;

/** The glow gathering at the edge the meteors come from: far off, big and soft, never a flash. */
const EDGE = {
	depth: -32,
	/** Its size at level 0, how much it grows by level 1, and its size in the storm, in the world's units. */
	size: 18,
	grow: 14,
	storm: 40,
	/** How bright it is at level 1, and at the storm's height. */
	opacity: 0.7,
	flare: 0.9,
	colours: ['#ff7ac8', '#7ad8ff', '#b48cff']
} as const;

/** The storm itself, about 18 s from its first meteors to the last of the stardust. */
const STORM = {
	length: 18,
	/** Meteors a second at its height, and when it rises, is at its height, and calms (seconds). */
	rate: 14,
	rise: [0.3, 2.5],
	calm: [8.5, 12],
	/** When the planets wobble most. */
	wobble: [1, 3, 9.5, 13.5],
	depth: [-22, -7],
	speed: [20, 30],
	/** Its meteors' tails. */
	tail: [7, 14],
	width: [0.5, 0.85],
	/** How big a meteor's glowing head is, for its width. */
	head: 2.4,
	/** The share of the meteors that burst into sparkles on the way. */
	pops: 0.3,
	colours: ['#ff7eb6', '#ffd166', '#7ee8fa', '#b69cff', '#9effa1', '#ffa96b', '#ff9df0']
} as const;

/** The slow golden meteors at the end, which leave stardust for the creatures. */
const DUST = {
	count: 6,
	/** When the first comes, and the seconds between them. */
	start: 9.5,
	every: 0.7,
	depth: -6.5,
	speed: 7,
	length: 5,
	width: 0.7,
	/** How much of the screen's height their paths keep to, around the middle, where the creatures are. */
	middle: 0.55,
	/** Seconds between drops of stardust, and how many pieces of food in each. */
	drop: 0.75,
	food: 2,
	/** The creatures' heights, which the stardust keeps to. */
	band: 3.2,
	colours: ['#ffe066', '#fff3a0', '#ffd166']
} as const;

/** How near a finger has to be to a meteor's head to catch it, in pixels. */
const CATCH = 70;

type Meteor = {
	/** Where its head is. */
	at: THREE.Vector3;
	velocity: THREE.Vector3;
	angle: number;
	colour: THREE.Color;
	length: number;
	width: number;
	head: number;
	age: number;
	/** Until its tail has left the screen. */
	life: number;
	/** When, in its life, it bursts into sparkles, if it does. */
	pop: number;
	/** A golden one, leaving stardust. */
	dust: boolean;
	shed: number;
	drop: number;
};

type Parts = { root: THREE.Group; streaks: Lights; heads: Lights; edge: THREE.Sprite[] };

export class MeteorStorm implements Gathering {
	private readonly meteors: Meteor[] = [];
	/** The way the meteors fly, in the world: the way the children drag, as it was found. */
	private readonly way = new THREE.Vector2(random() < 0.5 ? -1 : 1, -0.45).normalize();
	/** The steps the fingers took lately, on the screen (y down), which the way follows. */
	private readonly pull = new THREE.Vector2();
	/** Each finger's last counted point, as far as the counted points tell them apart. */
	private readonly trail: { x: number; y: number; time: number }[] = [];
	private parts: Parts | undefined;
	private time = 0;
	/** Seconds since the storm began, or none while it isn't on. */
	private storm: number | undefined;
	/** Where the edge glow is and how bright, as it shows now. */
	private edge = 0;
	private edgeSize: number = EDGE.size;
	private next = 0;
	private dusted = 0;
	private heard = -Infinity;
	private tinkled = -Infinity;
	/** The planets as they were before the storm wobbled them. */
	private planets: { object: THREE.Object3D; x: number; rx: number; rz: number }[] = [];

	constructor(private readonly host: Host) {}

	gather(dt: number, level: number) {
		this.time += dt;
		this.follow(dt);
		if (level <= 0 && !this.meteors.length && this.edge <= 0) {
			this.rest();
			return;
		}
		this.next -= dt * GATHER.rate * level ** GATHER.curve;
		while (this.next < 0) {
			this.next += between(0.5, 1.5);
			this.shootingStar(level);
		}
		this.move(dt);
		this.edge = level > 0 ? EDGE.opacity * level ** 0.8 : Math.max(0, this.edge - dt);
		this.edgeSize = EDGE.size + EDGE.grow * level;
		this.draw();
	}

	/** A child's drag, now and then: a step to find the way from, and a few sparkles at their finger. */
	touched(x: number, y: number) {
		let last: (typeof this.trail)[number] | undefined;
		let distance: number = TRACK.reach;
		for (const point of this.trail) {
			const d = Math.hypot(x - point.x, y - point.y);
			if (this.time - point.time < TRACK.memory && d > 1 && d < distance) {
				distance = d;
				last = point;
			}
		}
		if (last) {
			this.pull.x += (x - last.x) / distance;
			this.pull.y += (y - last.y) / distance;
			Object.assign(last, { x, y, time: this.time });
		} else this.trail.push({ x, y, time: this.time });
		for (let i = this.trail.length - 1; i >= 0; i--)
			if (this.time - this.trail[i].time > TRACK.memory) this.trail.splice(i, 1);
		if (this.trail.length > 16) this.trail.shift();
		const colour = STORM.colours[Math.floor(random() * STORM.colours.length)];
		this.host.particles.burst(Kind.Sparkle, this.host.worldAt(x, y, -3), ['#ffffff', colour], 3, {
			size: 0.3,
			speed: 0.9,
			life: 0.8
		});
	}

	/** Turns the way towards the way the fingers went lately, and forgets steps long ago. */
	private follow(dt: number) {
		this.pull.multiplyScalar(Math.exp(-dt / TRACK.forget));
		if (this.storm !== undefined || this.pull.length() < TRACK.sure) return;
		// The screen's y goes down, the world's up.
		const target = new THREE.Vector2(this.pull.x, -this.pull.y).normalize();
		const turned = this.way.clone().lerp(target, 1 - Math.exp(-dt * TRACK.turn));
		if (turned.lengthSq() > 1e-4) this.way.copy(turned.normalize());
	}

	burst() {
		this.storm = 0;
		this.next = 0;
		this.dusted = 0;
		this.planets = this.host.props.floating.map(({ object }) => ({
			object,
			x: object.position.x,
			rx: object.rotation.x,
			rz: object.rotation.z
		}));
		this.host.hear(() => rush(STORM.length - 2));
		this.made();
	}

	update(dt: number) {
		this.time += dt;
		const t = (this.storm ?? 0) + dt;
		this.storm = t;
		this.next -= dt * STORM.rate * ramp(t, ...STORM.rise, ...STORM.calm);
		while (this.next < 0) {
			this.next += between(0.6, 1.4);
			this.meteor();
		}
		while (this.dusted < DUST.count && t >= DUST.start + this.dusted * DUST.every) {
			this.dusted++;
			this.goldenMeteor();
		}
		if (this.dusted === 1 && t - dt < DUST.start) this.host.hear(stardust);
		this.move(dt);
		this.wobble(t);
		this.edge =
			(EDGE.opacity + (EDGE.flare - EDGE.opacity) * smooth(t / 1.5)) * (1 - smooth((t - 9) / 5));
		this.edgeSize = EDGE.size + EDGE.grow + (EDGE.storm - EDGE.size - EDGE.grow) * smooth(t / 1.5);
		this.draw();
		if (t < STORM.length || this.meteors.length) return true;
		this.end();
		return false;
	}

	/** The planets wobble as the storm passes, each its own way, and are as they were once it has. */
	private wobble(t: number) {
		const amount = ramp(t, ...STORM.wobble);
		for (const [i, planet] of this.planets.entries()) {
			const { object } = planet;
			object.position.x = planet.x + Math.sin(t * 4.3 + i * 1.7) * 0.2 * amount * object.scale.x;
			object.rotation.z = planet.rz + Math.sin(t * 6.1 + i * 2.3) * 0.14 * amount;
			object.rotation.x = planet.rx + Math.sin(t * 5.2 + i * 0.9) * 0.07 * amount;
		}
	}

	private still() {
		for (const { object, x, rx, rz } of this.planets) {
			object.position.x = x;
			object.rotation.x = rx;
			object.rotation.z = rz;
		}
		this.planets = [];
	}

	private end() {
		this.storm = undefined;
		this.still();
		this.pull.set(0, 0);
		this.trail.length = 0;
		this.edge = 0;
		this.rest();
	}

	/** A meteor crossing the screen at depth `z` the way the children dragged, from beyond one edge to the other. */
	private launch(
		z: number,
		speed: number,
		length: number,
		width: number,
		colour: string,
		{ spread = 0.1, middle = 1, pop = false, dust = false } = {}
	) {
		const { width: w, height: h } = view(this.host, z);
		const angle = Math.atan2(this.way.y, this.way.x) + between(-spread, spread);
		const dx = Math.cos(angle);
		const dy = Math.sin(angle);
		const head = width * STORM.head;
		// A spot on the screen it passes, and how far back and ahead of it the edges are along its way.
		const x = between(-w, w);
		const y = between(-h, h) * middle;
		const back = toEdge(x, y, -dx, -dy, w, h) + head;
		const ahead = toEdge(x, y, dx, dy, w, h);
		this.meteors.push({
			at: new THREE.Vector3(x - dx * back, y - dy * back, z),
			velocity: new THREE.Vector3(dx * speed, dy * speed, 0),
			angle,
			colour: new THREE.Color(colour),
			length,
			width,
			head,
			age: 0,
			life: (back + ahead + length + head) / speed,
			pop: pop ? (back + between(0.25, 0.85) * ahead) / speed : Infinity,
			dust,
			shed: 0,
			drop: DUST.drop * 0.5
		});
	}

	/** A shooting star of the build-up: pale at first, more and more colourful as the level rises. */
	private shootingStar(level: number) {
		this.made();
		const colour =
			random() < level * 0.8
				? STORM.colours[Math.floor(random() * STORM.colours.length)]
				: random() < 0.5
					? '#cfe8ff'
					: '#ffffff';
		this.launch(
			between(...GATHER.depth),
			between(...GATHER.speed),
			between(...GATHER.length),
			GATHER.width,
			colour,
			{ spread: GATHER.spread }
		);
		if (this.time - this.heard > GATHER.hush && random() < 0.35 + 0.4 * level) {
			this.heard = this.time;
			this.host.hear(() => streakBy(0.012 + 0.012 * level));
		}
	}

	/** One of the storm's meteors: big, colourful, some bursting into sparkles on the way. */
	private meteor() {
		const z = between(...STORM.depth);
		// The nearer, the bigger and the quicker across.
		const near = (z - STORM.depth[0]) / (STORM.depth[1] - STORM.depth[0]);
		this.launch(
			z,
			between(...STORM.speed) * (0.85 + 0.3 * near),
			between(...STORM.tail),
			between(...STORM.width),
			STORM.colours[Math.floor(random() * STORM.colours.length)],
			{ pop: random() < STORM.pops }
		);
		if (this.time - this.heard > 0.45 && random() < 0.5) {
			this.heard = this.time;
			this.host.hear(() => streakBy(0.02));
		}
	}

	/** A slow golden meteor through the middle of the sky, leaving stardust for the creatures. */
	private goldenMeteor() {
		this.launch(
			DUST.depth,
			DUST.speed,
			DUST.length,
			DUST.width,
			DUST.colours[this.dusted % DUST.colours.length],
			{ spread: 0.05, middle: DUST.middle, dust: true }
		);
	}

	private move(dt: number) {
		const { particles } = this.host;
		for (let i = this.meteors.length - 1; i >= 0; i--) {
			const m = this.meteors[i];
			m.age += dt;
			m.at.addScaledVector(m.velocity, dt);
			if (m.age >= m.pop) {
				this.pop(m);
				this.meteors.splice(i, 1);
				continue;
			}
			if (m.age >= m.life) {
				this.meteors.splice(i, 1);
				continue;
			}
			if (!m.dust) continue;
			m.shed -= dt;
			if (m.shed <= 0) {
				m.shed = 0.07;
				particles.add(Kind.Sparkle, m.at, random() < 0.5 ? '#ffe066' : '#fff6d0', {
					velocity: new THREE.Vector3(
						-m.velocity.x * 0.08 + (random() - 0.5) * 0.6,
						-m.velocity.y * 0.08 + (random() - 0.5) * 0.6,
						0
					),
					size: between(0.3, 0.45),
					life: 1.6,
					drag: 0.6
				});
			}
			m.drop -= dt;
			if (m.drop <= 0) {
				m.drop = DUST.drop;
				this.dust(m.at, DUST.food);
			}
		}
	}

	/** Stardust where a golden meteor is on the screen, brought forward to where the creatures are. */
	private dust(at: THREE.Vector3, count: number) {
		const spot = onScreen(this.host, at);
		const { width, height } = this.host.screen();
		if (spot.x < 0 || spot.y < 0 || spot.x > width || spot.y > height) return;
		const food = this.host.worldAt(spot.x, spot.y);
		food.y = THREE.MathUtils.clamp(food.y, -DUST.band, DUST.band);
		this.host.dropFood(food, count);
	}

	/** A meteor bursts into sparkles of its colour. */
	private pop(m: Meteor) {
		this.host.particles.burst(Kind.Sparkle, m.at, [m.colour, '#ffffff', '#fff6b0'], 12, {
			size: 0.55,
			speed: 2.6,
			life: 1.3
		});
		if (this.time - this.tinkled > 0.2) {
			this.tinkled = this.time;
			this.host.hear(sparkle);
		}
	}

	/** Shows the meteors, and the glow at the edge they come from. */
	private draw() {
		const parts = this.made();
		const { streaks, heads, edge } = parts;
		streaks.clear();
		heads.clear();
		for (const m of this.meteors) {
			const alpha = Math.min(1, m.age / 0.15);
			streaks.put(m.at, m.angle, m.length * Math.min(1, m.age * 4), m.width, m.colour, alpha);
			heads.put(m.at, 0, m.head, m.head, m.colour, alpha * 0.9);
		}
		streaks.show();
		heads.show();
		const { width: w, height: h } = view(this.host, EDGE.depth);
		const back = toEdge(0, 0, -this.way.x, -this.way.y, w, h) * 0.94;
		const along = Math.abs(this.way.x) * h + Math.abs(this.way.y) * w;
		for (const [i, sprite] of edge.entries()) {
			const opacity = this.edge * (0.85 + 0.15 * Math.sin(this.time * 1.7 + i * 2.1));
			sprite.visible = opacity > 0.005;
			if (!sprite.visible) continue;
			const shift = (i - 1) * 0.45 * along + Math.sin(this.time * 0.6 + i) * 0.08 * along;
			sprite.position.set(
				-this.way.x * back - this.way.y * shift,
				-this.way.y * back + this.way.x * shift,
				EDGE.depth
			);
			sprite.scale.setScalar(this.edgeSize * (i === 1 ? 1 : 0.8));
			sprite.material.opacity = opacity;
		}
	}

	/** The meshes, made the first time they're needed and kept while the world is open; in the scene while on. */
	private made() {
		if (!this.parts) {
			const root = new THREE.Group();
			const streaks = new Lights(160, 'streak');
			const heads = new Lights(160, 'glow');
			const edge = EDGE.colours.map((colour) => glow(colour, EDGE.size, 0));
			root.add(...edge, streaks.mesh, heads.mesh);
			this.parts = { root, streaks, heads, edge };
		}
		if (!this.parts.root.parent) this.host.scene.add(this.parts.root);
		return this.parts;
	}

	/** Nothing to show: out of the scene, so it costs nothing. */
	private rest() {
		this.parts?.root.removeFromParent();
	}

	hits(x: number, y: number) {
		return this.catching(x, y) !== undefined;
	}

	/** A child caught a meteor: it bursts into sparkles, and a golden one leaves more stardust. */
	touch(x: number, y: number) {
		const m = this.catching(x, y);
		if (!m) return;
		this.meteors.splice(this.meteors.indexOf(m), 1);
		this.pop(m);
		if (m.dust) this.dust(m.at, 4);
	}

	/** The meteor whose head is nearest a touch, if one is near enough to catch. */
	private catching(x: number, y: number) {
		let found: Meteor | undefined;
		let nearest: number = CATCH;
		for (const m of this.meteors) {
			const spot = onScreen(this.host, m.at);
			const d = Math.hypot(spot.x - x, spot.y - y);
			if (d < nearest) {
				nearest = d;
				found = m;
			}
		}
		return found;
	}

	dispose() {
		this.still();
		this.meteors.length = 0;
		if (!this.parts) return;
		const { streaks, heads, edge, root } = this.parts;
		streaks.dispose();
		heads.dispose();
		// The glow's picture is shared with the rest of the world, so only its paint goes.
		for (const sprite of edge) sprite.material.dispose();
		root.removeFromParent();
		this.parts = undefined;
	}
}
