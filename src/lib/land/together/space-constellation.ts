// Space's wonder: a constellation of a child's creature. While the whole group taps, every counted tap lights a
// bright star where the finger landed, with a little bell, so each child sees their own; the stars twinkle and
// stay while the group keeps going, begin to reach for each other with faint lines as it nears, and go out, the
// last lit first, as it falls. When the group is enough, the stars (and more, lighting up across the sky) fly to
// the outline of one of the children's creatures, the newest child's if there is one, and become its
// constellation, drawn big across the sky: glowing lines join the stars one by one, each with a bell, rising,
// and when it closes, its eyes light up, the bells ring together and the creature shows its name, glowing.
// Touching the constellation plays its notes along it, a wave of light from the finger. Then the stars drift
// apart and fade, and space is as it was.

import * as THREE from 'three';
import type { Critter } from '../critter.ts';
import { between, onPlane, onScreen, ramp, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { Lights, view } from './space-light.ts';
import { outline, star } from './space-outline.ts';
import { chime, farewell, joined } from './space-sounds.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Pt } from '#lib/paper/art.ts';

const random = Math.random;

/** The stars the children light by tapping. */
const TAP = {
	/** How far back they shine, behind the creatures. */
	depth: -9,
	/** The most lit at once: tapping more puts out the oldest. */
	most: 48,
	/** How far the level may fall below the level a star was lit at before it goes out, and how fast it does. */
	margin: 0.12,
	fade: 0.8,
	size: [1.3, 1.6],
	colours: ['#fff6d0', '#ffffff', '#cfe8ff', '#ffd6f0', '#fff0a0'],
	/** The levels over which they begin to reach for each other with faint lines, and how far they reach. */
	reach: [0.55, 0.85],
	near: 6
} as const;

/** The constellation, about 25 s from the stars setting off to the last of them fading. */
const SKY = {
	length: 25,
	/** How far back it's drawn: behind the creatures, in front of the planets. */
	depth: -10,
	/** How much of the screen's width and height it may fill, and how far above the middle it is (a share of half
	 * the height). */
	wide: 0.78,
	tall: 0.68,
	lift: 0.08,
	/** When the stars set off for their places (the first, the last), and how long each flies. */
	fly: [0.2, 2.4],
	flight: 1.5,
	/** When the first line is drawn, the most seconds between lines, the most all lines take, and how long each
	 * takes to draw. */
	lines: 4.2,
	gap: 0.36,
	all: 6.5,
	grow: 0.3,
	/** When the stars begin to drift apart, and how long each takes to fade as it does. */
	part: 19.5,
	fade: 3,
	/** The stars' sizes on the outline, along a line, and for its eyes; the lines' width. */
	star: 1.75,
	dust: 0.7,
	eye: 1.3,
	width: 0.34,
	colour: '#fff1c4',
	line: '#9fd8ff',
	/** How near a touch must be to a star or a line to play it, in pixels. */
	touch: 55
} as const;

/** A wave of notes from a touch: one step along the constellation each way every so many seconds. */
const WAVE = { step: 0.085, most: 3 };

type Star = {
	at: THREE.Vector3;
	from: THREE.Vector3;
	to: THREE.Vector3;
	colour: THREE.Color;
	size: number;
	phase: number;
	/** How lit it is now, from 0 to 1. */
	alpha: number;
	/** The level it was lit at: it goes out once the level has fallen well below it. */
	level: number;
	age: number;
	/** A flash, as it's lit or a note plays at it, falling. */
	flare: number;
	/** Going out. */
	going: boolean;
	/** When, in the constellation, it lights, sets off for its place, and fades as the stars part. */
	light: number;
	leave: number;
	part: number;
	/** Which way it bends as it flies, and drifts as the stars part. */
	bend: number;
	drift: THREE.Vector3;
};

type Parts = { root: THREE.Group; stars: Lights; lines: Lights };

export class Constellation implements Gathering {
	private stars: Star[] = [];
	private parts: Parts | undefined;
	private time = 0;
	private level = 0;
	/** Seconds since the constellation began, or none while it isn't on. */
	private sky: number | undefined;
	/** Its stars on the outline, in order round it; its eyes; their places on the screen; and whose it is. */
	private points: Star[] = [];
	private eyes: Star[] = [];
	private spots: { x: number; y: number }[] = [];
	private critter: Critter | undefined;
	private centre = new THREE.Vector3();
	private gap: number = SKY.gap;
	private drawn = 0;
	private closed = false;
	private parted = false;
	private waves: { from: number; time: number; steps: number }[] = [];

	constructor(private readonly host: Host) {}

	// The build-up: stars where the children tap.

	gather(dt: number, level: number) {
		this.time += dt;
		this.level = level;
		if (!this.stars.length) {
			this.rest();
			return;
		}
		for (let i = this.stars.length - 1; i >= 0; i--) {
			const s = this.stars[i];
			s.age += dt;
			s.flare = Math.max(0, s.flare - dt * 2.5);
			if (level <= 0 || level < s.level - TAP.margin) s.going = true;
			s.alpha = s.going ? s.alpha - dt * TAP.fade : Math.min(1, s.alpha + dt * 4);
			if (s.going && s.alpha <= 0) this.stars.splice(i, 1);
		}
		this.draw();
	}

	/** A counted tap: a star lights where it landed, with a bell, higher the higher it is. */
	touched(x: number, y: number) {
		if (this.sky !== undefined) return;
		const lit = this.stars.filter((s) => !s.going);
		if (lit.length >= TAP.most) lit[0].going = true;
		const at = onPlane(this.host, x, y, TAP.depth);
		this.stars.push(this.newStar(at, TAP.colours[Math.floor(random() * TAP.colours.length)]));
		const { height } = this.host.screen();
		const step = 7 + Math.round((1 - y / Math.max(1, height)) * 7);
		this.host.hear(() => chime(step, 0.035));
		this.host.particles.burst(Kind.Sparkle, at, ['#ffffff', '#fff6b0'], 5, {
			size: 0.35,
			speed: 1.2,
			life: 0.7
		});
		this.made();
	}

	private newStar(at: THREE.Vector3, colour: string): Star {
		return {
			at: at.clone(),
			from: at.clone(),
			to: at.clone(),
			colour: new THREE.Color(colour),
			size: between(...TAP.size),
			phase: random() * 10,
			alpha: 0,
			level: this.level,
			age: 0,
			flare: 1,
			going: false,
			// Lit already, unless it's given a time to light.
			light: -1,
			leave: 0,
			part: 0,
			bend: random() < 0.5 ? -1 : 1,
			drift: new THREE.Vector3()
		};
	}

	// The constellation.

	burst() {
		this.sky = 0;
		this.closed = false;
		this.parted = false;
		this.drawn = 0;
		this.waves = [];
		const places = this.plan();
		const n = places.points.length;
		this.gap = Math.min(SKY.gap, SKY.all / n);
		// The stars lit, brightest first, each to the nearest place on the outline still free.
		const lit = this.stars
			.filter((s) => s.alpha > 0.05)
			.sort((a, b) => b.alpha - a.alpha)
			.slice(0, TAP.most);
		const free = [...lit];
		this.points = places.points.map((to, i) => {
			let best = -1;
			let nearest = Infinity;
			for (const [k, s] of free.entries()) {
				const d = s.at.distanceToSquared(to);
				if (d < nearest) {
					nearest = d;
					best = k;
				}
			}
			const s = best >= 0 ? free.splice(best, 1)[0] : this.newcomer();
			return this.place(s, to, SKY.star, SKY.fly[0] + (i / n) * (SKY.fly[1] - SKY.fly[0]));
		});
		// Stars left over sit along the lines, two at most on each.
		const dust = free.slice(0, n * 2).map((s, i) => {
			const k = i % n;
			const to = places.points[k].clone().lerp(places.points[(k + 1) % n], between(0.3, 0.7));
			return this.place(s, to, SKY.dust, between(...SKY.fly));
		});
		const done = this.done();
		this.eyes = places.eyes.map((to) => {
			const s = this.place(this.newStar(to, '#ffffff'), to, SKY.eye, done);
			s.light = done;
			return s;
		});
		this.stars = [...this.points, ...dust, ...this.eyes];
		this.spots = places.points.map((p) => onScreen(this.host, p));
		this.host.hear(() => chime(10, 0.05));
		this.made();
	}

	/** When the last line is drawn and the constellation is closed. */
	private done() {
		return SKY.lines + this.points.length * this.gap + SKY.grow;
	}

	/** A star lighting up somewhere in the sky, to make up the outline's stars. */
	private newcomer() {
		const { width, height } = view(this.host, SKY.depth);
		const s = this.newStar(
			new THREE.Vector3(between(-0.9, 0.9) * width, between(-0.8, 0.8) * height, SKY.depth),
			TAP.colours[Math.floor(random() * TAP.colours.length)]
		);
		s.light = between(0, SKY.fly[0] + 0.6);
		s.flare = 0;
		return s;
	}

	/** Sends a star to its place, setting off at `leave`. */
	private place(s: Star, to: THREE.Vector3, size: number, leave: number) {
		s.from.copy(s.at);
		s.to.copy(to);
		s.size = size;
		s.leave = leave;
		s.going = false;
		return s;
	}

	/**
	 * Whose constellation it is, and where its stars go: the newest child's creature, or a sample, or, with no
	 * creature, one of the world's species; its outline drawn big across the sky, facing the way it faces.
	 */
	private plan() {
		const { host } = this;
		const live = host.critters.filter((c) => c.mode === 'live' && !c.dead);
		const critter =
			live.filter((c) => !c.options.demo).at(-1) ?? live[Math.floor(random() * live.length)];
		const list = host.world.species;
		const species = critter?.species ?? list[Math.floor(random() * list.length)];
		const shape = host.shapeOf(species.id);
		let local: Pt[] = shape ? outline(shape) : [];
		let eyes: Pt[] = shape ? species.eyes.slice(0, 2).map((e) => shape.toLocal(e.x, e.y)) : [];
		if (local.length < 3) {
			local = star();
			eyes = [];
		}
		this.critter = critter;
		const mirror = critter && Math.cos(critter.heading) < 0 ? -1 : 1;
		const all = [...local, ...eyes];
		const xs = all.map(([x]) => x);
		const ys = all.map(([, y]) => y);
		const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
		const { width, height } = view(host, SKY.depth);
		const scale = Math.min(
			(2 * width * SKY.wide) / Math.max(0.2, x1 - x0),
			(2 * height * SKY.tall) / Math.max(0.2, y1 - y0)
		);
		this.centre.set(0, height * SKY.lift, SKY.depth);
		const world = ([x, y]: Pt) =>
			new THREE.Vector3((x - (x0 + x1) / 2) * mirror * scale, (y - (y0 + y1) / 2) * scale, 0).add(
				this.centre
			);
		return { points: local.map(world), eyes: eyes.map(world) };
	}

	update(dt: number) {
		this.time += dt;
		const t = (this.sky ?? 0) + dt;
		this.sky = t;
		const n = this.points.length;
		// The lines, one by one, each with a bell, rising; the star each reaches flashes.
		while (this.drawn < n && t >= SKY.lines + this.drawn * this.gap) {
			const i = this.drawn++;
			const step = 3 + Math.round((i / Math.max(1, n - 1)) * 11);
			this.host.hear(() => chime(step, 0.07));
			this.points[i].flare = 1;
		}
		const done = this.done();
		if (!this.closed && t >= done) {
			this.closed = true;
			this.close(done);
		}
		if (!this.parted && t >= SKY.part) {
			this.parted = true;
			this.part();
		}
		this.play(dt);
		for (const s of this.stars) this.fly(s, t, dt);
		this.draw();
		if (t < SKY.length) return true;
		this.end();
		return false;
	}

	/** Closed: its eyes open, the bells ring together, and its creature shows its name, glowing. */
	private close(done: number) {
		for (const s of this.points) s.flare = 1;
		this.host.hear(joined);
		const critter = this.critter;
		if (!critter || critter.mode !== 'live') return;
		critter.nameTime = Math.max(critter.nameTime, SKY.part - done + 1);
		this.host.particles.burst(
			Kind.Sparkle,
			critter.position,
			['#fff6b0', '#9fe8ff', '#ffffff'],
			18,
			{
				size: 0.4,
				speed: 1.8,
				life: 1.4
			}
		);
	}

	/** The stars drift apart, each its own way out from the middle, and fade, one after another. */
	private part() {
		this.host.hear(farewell);
		for (const s of this.stars) {
			s.drift
				.copy(s.at)
				.sub(this.centre)
				.setZ(0)
				.normalize()
				.multiplyScalar(between(0.3, 1))
				.add(new THREE.Vector3(between(-0.3, 0.3), between(-0.3, 0.3), 0));
			s.part = SKY.part + between(0, SKY.length - SKY.part - SKY.fade);
		}
	}

	/** Moves a star: lighting, flying to its place, twinkling there, and drifting away at the end. */
	private fly(s: Star, t: number, dt: number) {
		s.age += dt;
		s.flare = Math.max(0, s.flare - dt * 2);
		const lit = smooth((t - s.light) / 0.5);
		const fading = this.parted ? 1 - smooth((t - s.part) / SKY.fade) : 1;
		s.alpha = lit * fading;
		if (this.parted) {
			s.at.addScaledVector(s.drift, dt);
			return;
		}
		const k = smooth((t - s.leave) / SKY.flight);
		s.at.lerpVectors(s.from, s.to, k);
		// Along an arc, not straight.
		const dx = s.to.x - s.from.x;
		const dy = s.to.y - s.from.y;
		const arc = Math.sin(Math.PI * k) * 0.15 * s.bend;
		s.at.x -= dy * arc;
		s.at.y += dx * arc;
	}

	/** Waves of notes from touches, going round the constellation both ways. */
	private play(dt: number) {
		const n = this.points.length;
		for (let i = this.waves.length - 1; i >= 0; i--) {
			const wave = this.waves[i];
			wave.time += dt;
			while (wave.steps <= n / 2 && wave.steps * WAVE.step <= wave.time) {
				const s = wave.steps++;
				this.points[(wave.from + s) % n].flare = 1;
				this.points[(wave.from - s + n * 2) % n].flare = 1;
				this.host.hear(() => chime(5 + s, 0.05));
			}
			if (wave.steps > n / 2) this.waves.splice(i, 1);
		}
	}

	private end() {
		this.sky = undefined;
		this.stars = [];
		this.points = [];
		this.eyes = [];
		this.waves = [];
		this.critter = undefined;
		this.rest();
	}

	/** Shows the stars, and while the constellation is on, its lines and a glow round its creature. */
	private draw() {
		const { stars, lines } = this.made();
		stars.clear();
		lines.clear();
		const t = this.sky;
		const reach =
			t === undefined ? smooth((this.level - TAP.reach[0]) / (TAP.reach[1] - TAP.reach[0])) : 0;
		// As the group nears, the stars pulse together, quicker and quicker.
		const pulse =
			t === undefined
				? 1 + 0.25 * reach * (0.5 + 0.5 * Math.sin(this.time * (4 + 5 * this.level)))
				: 1;
		for (const s of this.stars) {
			const twinkle = 0.8 + 0.2 * Math.sin(this.time * 2.6 + s.phase);
			const grow = Math.min(1, s.age / 0.25) * (1 + 0.5 * s.flare) * pulse;
			stars.put(
				s.at,
				s.phase + this.time * 0.3,
				s.size * grow,
				s.size * grow,
				s.colour,
				s.alpha * twinkle,
				0.8
			);
		}
		if (t === undefined) {
			if (reach > 0) this.reaching(lines, reach);
		} else this.lines(lines, t);
		stars.show();
		lines.show();
	}

	/** Faint lines from each star to the nearest one lit before it, as the group nears. */
	private reaching(lines: Lights, reach: number) {
		const colour = new THREE.Color(SKY.line);
		for (let i = 1; i < this.stars.length; i++) {
			const a = this.stars[i];
			let nearest: Star | undefined;
			let distance: number = TAP.near;
			for (let k = 0; k < i; k++) {
				const d = a.at.distanceTo(this.stars[k].at);
				if (d < distance) {
					distance = d;
					nearest = this.stars[k];
				}
			}
			if (!nearest) continue;
			const angle = Math.atan2(nearest.at.y - a.at.y, nearest.at.x - a.at.x);
			lines.put(
				a.at,
				angle,
				distance,
				SKY.width * 0.6,
				colour,
				0.35 * reach * Math.min(a.alpha, nearest.alpha)
			);
		}
	}

	/** The constellation's lines as they're drawn, shimmering, brighter where a note plays, gone as it parts. */
	private lines(lines: Lights, t: number) {
		const n = this.points.length;
		const colour = new THREE.Color(SKY.line);
		const fading = 1 - smooth((t - SKY.part) / 1.3);
		const shimmer = ((t - this.done()) * 5) % n;
		for (let i = 0; i < this.drawn; i++) {
			const a = this.points[i];
			const b = this.points[(i + 1) % n];
			const grow = smooth((t - SKY.lines - i * this.gap) / SKY.grow);
			const round = Math.min(Math.abs(i - shimmer), n - Math.abs(i - shimmer));
			const glow =
				0.75 +
				(this.closed ? 0.35 * Math.exp(-(round * round) / 3) : 0) +
				0.5 * Math.max(a.flare, b.flare);
			const angle = Math.atan2(b.at.y - a.at.y, b.at.x - a.at.x);
			lines.put(a.at, angle, a.at.distanceTo(b.at) * grow, SKY.width, colour, glow * fading);
		}
		// A glow round its creature while its constellation shines.
		const critter = this.critter;
		const done = this.done();
		const halo = ramp(t, done, done + 0.6, SKY.part, SKY.part + 1.5);
		if (critter && critter.mode === 'live' && halo > 0) {
			const at = critter.position.clone().setZ(critter.position.z - 0.6);
			const size = critter.group.scale.x * 1.7;
			this.made().stars.put(at, 0, size, size, colour, halo * 0.5, 0);
		}
	}

	hits(x: number, y: number) {
		const t = this.sky;
		if (t === undefined || t < SKY.lines || this.parted) return false;
		// With every wave already running, a touch drops food as anywhere else.
		if (this.waves.length >= WAVE.most) return false;
		return this.nearest(x, y) !== undefined;
	}

	/** A touch on the constellation: its notes play along it from there, both ways, a wave of light. */
	touch(x: number, y: number) {
		const k = this.nearest(x, y);
		if (k === undefined || this.waves.length >= WAVE.most) return;
		this.waves.push({ from: k, time: 0, steps: 0 });
	}

	/** The star of the outline nearest a touch, if the touch is on a star or on a line drawn. */
	private nearest(x: number, y: number) {
		const n = this.spots.length;
		let found: number | undefined;
		let best: number = SKY.touch;
		for (let i = 0; i < n; i++) {
			const a = this.spots[i];
			const d = Math.hypot(a.x - x, a.y - y);
			if (d < best) {
				best = d;
				found = i;
			}
			if (i >= this.drawn) continue;
			const b = this.spots[(i + 1) % n];
			const along = segment(x, y, a, b);
			if (along.distance < best) {
				best = along.distance;
				found = along.t < 0.5 ? i : (i + 1) % n;
			}
		}
		return found;
	}

	/** The meshes, made the first time they're needed and kept while the world is open; in the scene while on. */
	private made() {
		if (!this.parts) {
			const root = new THREE.Group();
			const lines = new Lights(80, 'beam');
			const stars = new Lights(96, 'glow');
			root.add(lines.mesh, stars.mesh);
			this.parts = { root, stars, lines };
		}
		if (!this.parts.root.parent) this.host.scene.add(this.parts.root);
		return this.parts;
	}

	/** Nothing to show: out of the scene, so it costs nothing. */
	private rest() {
		this.parts?.root.removeFromParent();
	}

	dispose() {
		this.stars = [];
		this.points = [];
		this.eyes = [];
		this.critter = undefined;
		if (!this.parts) return;
		this.parts.stars.dispose();
		this.parts.lines.dispose();
		this.parts.root.removeFromParent();
		this.parts = undefined;
	}
}

/** How far a point is from a line between two others, and where along it the nearest point is (0 to 1). */
function segment(x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const length = dx * dx + dy * dy;
	const t = length ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / length)) : 0;
	return { distance: Math.hypot(a.x + dx * t - x, a.y + dy * t - y), t };
}
