// What every creature does alike, in the sea (src/lib/sea/creature.ts) and in a land world (src/lib/land/critter.ts):
// a new drawing flies in from the porthole, inflates mid-screen and goes off into the world; it goes where there's
// room on the screen, plays when it's touched, shows the child's name for a while, grows or shrinks to the size a
// grown-up chose, and goes home off the nearest side. How it's drawn, gets around, eats and plays is its engine's.

import * as THREE from 'three';
import { between, clamp, ease, wrap } from '#lib/maths.ts';
import { startPlays } from '#lib/worlds/plays.ts';
import type { Drawing, Resident } from '#lib/worlds/room.ts';
import type { Figure } from '#lib/worlds/types.ts';
import type { Shape } from './mesh.ts';
import { nameSprite } from './paint.ts';

/** What a creature came from: a child's drawing, or the seed the computer coloured a sample from. */
export type Origin = { drawing?: Drawing; demo?: boolean; seed?: number };

/** What any creature needs to know about the world around it. */
export interface Surroundings {
	/** The world's clock, in seconds. */
	readonly time: number;
	/** Half the width of the visible world at depth z. */
	halfWidth(z: number): number;
}

/**
 * What a touch set going: a play, how far along it is, and how long it lasts, in seconds. It began at `from`, and one
 * that moves the creature goes `ahead` on the screen (1 to the right, -1 to the left), or, a loop-the-loop, `up` (or
 * down, -1) round a circle of radius `r`. An everyday play is a little different each time: bigger or smaller by its
 * `amount`, and one way or the other by its `sign`.
 */
export type Action<Play extends string> = {
	kind: Play;
	time: number;
	length: number;
	from: THREE.Vector3;
	amount: number;
	sign: number;
	ahead: number;
	up: number;
	r: number;
};

const tmp = new THREE.Vector3();

export abstract class Inhabitant<
	World extends Surroundings = Surroundings,
	Species extends Figure = Figure,
	Play extends string = string
> implements Resident {
	readonly group = new THREE.Group();
	readonly mesh: THREE.Mesh;
	readonly position = new THREE.Vector3();
	readonly velocity = new THREE.Vector3();
	/** What a dragging finger, a wind or the water pushes it with, which soon dies down. */
	readonly push = new THREE.Vector3();
	/** Where it's going. */
	readonly target = new THREE.Vector3();
	mode: 'enter' | 'live' | 'leave' = 'live';
	/** Off the screen on its way home: the world lets it go. */
	dead = false;
	age = 0;
	/** When a child last touched it, in the world's seconds (src/lib/worlds/room.ts). */
	touched = -Infinity;
	/** Seconds left until the child's name above the creature disappears. */
	nameTime = 0;
	/** Its touches since its last surprise, and when the next one comes (src/lib/worlds/plays.ts). */
	protected readonly plays = startPlays();
	protected action: Action<Play> | undefined;
	/** How far it has turned in a loop-the-loop. */
	protected looped = 0;
	/** Its turn about the upright, 0 as drawn, facing right. */
	protected yaw = 0;
	/** Seconds until it goes somewhere else. */
	protected targetTime = 0;
	/** Seconds since it last ate. */
	protected eatTime = 9;
	/** Its own moment, so no two creatures bob, sway or shine in step. */
	readonly phase = Math.random() * 100;
	protected readonly cruise: number;
	/** Its size in the world now, which grows or shrinks to `sized` when a grown-up chooses another size. */
	protected scale: number;
	private sized: number;
	/** Its species' size, a little bigger or smaller than the others', before the size a grown-up chose. */
	private readonly natural: number;
	private readonly mouth: THREE.Vector3;
	private readonly name: THREE.Sprite | undefined;
	private readonly enterFrom = new THREE.Vector3();

	/** How high the middle of the screen is, where a new drawing shows itself. */
	protected abstract readonly stage: number;
	/** For how many seconds, from the first to the second, it keeps going to one place. */
	protected abstract readonly roam: [number, number];

	constructor(
		protected readonly world: World,
		readonly species: Species,
		shape: Shape,
		private readonly texture: THREE.Texture,
		readonly material: THREE.ShaderMaterial,
		readonly options: Origin
	) {
		this.mesh = new THREE.Mesh(shape.geometry, material);
		this.group.add(this.mesh);
		this.natural = species.size * (0.9 + Math.random() * 0.2);
		this.scale = this.sized = this.natural;
		this.cruise = species.speed * (0.85 + Math.random() * 0.3);
		this.mouth = new THREE.Vector3(...shape.toLocal(...species.mouth), 0);
		const { drawing } = options;
		this.name = drawing?.name && nameSprite(drawing.name);
		if (this.name) this.name.visible = false;
	}

	// What each engine's creatures do in their own way.

	/** A finger's touch: it plays. */
	abstract react(at: THREE.Vector3): void;
	/** A new drawing has grown to its full size mid-screen: the world shows it. */
	protected abstract grown(): void;
	/** One step of living in the world, or of leaving it: it plays, or gets around and eats. */
	protected abstract live(dt: number): void;
	/** A place it might go to, somewhere near, or, its `first`, anywhere. */
	protected abstract somewhere(first: boolean): THREE.Vector3;
	/** How crowded a place looks: the creatures near it on the screen, where they are and where they're going. */
	protected abstract crowdAt(place: THREE.Vector3): number;
	/** Bends its body as it moves and plays, and turns it. */
	protected abstract animate(dt: number): void;

	/** A side view goes head first and turns round; a front view always faces the children. */
	get side() {
		return this.species.view === 'side';
	}

	/** Which way it faces: its turn about the upright, 0 as drawn. */
	get heading() {
		return this.yaw;
	}

	/** Puts it in the scene, with the child's name; `dispose` takes them out again. */
	join(scene: THREE.Scene) {
		scene.add(this.group);
		if (this.name) scene.add(this.name);
	}

	/** Puts it at a spot in the world, facing the way given, or left or right at random. */
	place(position: THREE.Vector3, heading = Math.random() < 0.5 ? 0 : Math.PI) {
		this.position.copy(position);
		this.yaw = heading;
		this.targetTime = 0;
		this.group.scale.setScalar(this.scale);
		this.sync();
	}

	/** A new drawing: it flies out of the camera's porthole, inflates mid-screen and goes off into the world. */
	enter(from: THREE.Vector3) {
		this.mode = 'enter';
		this.enterFrom.copy(from);
		this.position.copy(from);
		this.material.uniforms.uInflate.value = 0;
		this.nameTime = 6;
	}

	/** Goes home off the nearest side of the screen; a child's creature says goodbye first, with its name showing. */
	leave() {
		this.mode = 'leave';
		this.targetTime = 0;
		if (!this.options.demo) this.nameTime = 5;
	}

	/** The size a grown-up chose for the creatures, 1 as drawn: at once, or growing or shrinking to it. */
	resize(size: number, now = false) {
		this.sized = this.natural * size;
		if (now) this.scale = this.sized;
	}

	/** The current, a wind or a finger pushes it. */
	nudge(x: number, y = 0, z = 0) {
		this.push.x += x;
		this.push.y += y;
		this.push.z += z;
	}

	/** Sets a play going. */
	protected begin(kind: Play, length: number, amount = 1, sign = 1) {
		const from = this.position.clone();
		this.action = { kind, time: 0, length, from, amount, sign, ahead: 1, up: 1, r: 1 };
		return this.action;
	}

	/** The way its nose points on the screen: 1 to the right, -1 to the left. */
	protected nose() {
		return Math.cos(this.yaw) >= 0 ? 1 : -1;
	}

	/** Turns round, a side view, to face `ahead` on the screen, at `rate` radians a second. */
	protected turnTo(dt: number, ahead: number, rate: number) {
		if (!this.side) return;
		const goal = ahead > 0 ? 0 : Math.PI;
		this.yaw += clamp(wrap(goal - this.yaw), -dt * rate, dt * rate);
	}

	/** Round a loop, `loops` times so far, nose first (`looped`), like a little plane, and back to where it began. */
	protected loopTheLoop({ from, ahead, up, r }: Action<Play>, loops: number) {
		const turn = loops * Math.PI * 2;
		this.position.set(
			from.x + ahead * r * Math.sin(turn),
			from.y + up * r * (1 - Math.cos(turn)),
			from.z
		);
		this.velocity.set(0, 0, 0);
		this.looped = up * turn;
	}

	/** Where the mouth is in the world (for eating). */
	protected mouthWorld(out: THREE.Vector3) {
		return this.group.localToWorld(out.copy(this.mouth));
	}

	update(dt: number) {
		this.age += dt;
		this.scale += (this.sized - this.scale) * Math.min(1, dt * 3);
		this.nameTime = Math.max(0, this.nameTime - dt);
		this.push.multiplyScalar(Math.exp(-dt * 1.8));
		this.eatTime += dt;
		if (this.action) {
			this.action.time += dt;
			if (this.action.time >= this.action.length) this.action = undefined;
		}
		if (this.mode === 'enter') this.arrive(dt);
		else this.live(dt);
		const { x, z } = this.position;
		this.dead = this.mode === 'leave' && Math.abs(x) > this.world.halfWidth(z) + this.scale + 1.5;
		this.animate(dt);
		this.sync();
	}

	/** Its entrance: from the porthole to the middle of the screen, where it inflates, and off into the world. */
	protected arrive(dt: number) {
		const t = this.age;
		const stage = tmp.set(0, this.stage, 5.2);
		let scale = 0.25 + 1.55 * ease(clamp(t / 0.7, 0, 1));
		if (t < 0.7) {
			const k = ease(t / 0.7);
			this.position.lerpVectors(this.enterFrom, stage, k);
			this.position.y += Math.sin(k * Math.PI) * 0.8;
		} else {
			this.position.copy(stage);
			const k = clamp((t - 0.7) / 0.8, 0, 1);
			this.material.uniforms.uInflate.value =
				k > 0.98 ? 1 : 1 - Math.cos(k * Math.PI * 2.5) * Math.exp(-k * 4) * (1 - k);
			if (t - dt < 0.7) this.grown();
		}
		if (t > 2.6) {
			if (t - dt <= 2.6) this.pickTarget(true);
			const k = ease(clamp((t - 2.6) / 1.1, 0, 1));
			scale = 1.8 - 0.8 * k;
			this.position.lerpVectors(stage, this.target, k);
			if (k >= 1) {
				this.mode = 'live';
				this.targetTime = 0;
			}
		}
		this.group.scale.setScalar(this.scale * scale);
	}

	/**
	 * Where it goes next: of a few places it might go, the one with the fewest creatures near it on the screen, so a
	 * full world spreads across the screen instead of heaping up in the middle. On its way out, off the nearest side.
	 */
	protected pickTarget(first = false) {
		if (this.mode === 'leave') {
			const { x, y, z } = this.position;
			this.target.set((x >= 0 ? 1 : -1) * (this.world.halfWidth(z) + this.scale * 2 + 2), y, z);
			this.targetTime = 99;
			return;
		}
		let least = Infinity;
		for (let i = 0; i < (first ? 8 : 4); i++) {
			const place = this.somewhere(first);
			const crowd = this.crowdAt(place);
			if (crowd >= least) continue;
			least = crowd;
			this.target.copy(place);
		}
		this.targetTime = between(...this.roam);
	}

	/** Its size as it's drawn: a little bigger as it eats, and `grow` times as big in some plays. */
	protected swell(grow = 1) {
		// Coming in, it has a size of its own (`arrive`).
		if (this.mode === 'enter') return;
		const chomp = this.eatTime < 0.35 ? Math.sin((this.eatTime / 0.35) * Math.PI) * 0.12 : 0;
		this.group.scale.setScalar(this.scale * (1 + chomp) * grow);
	}

	/** Puts its body where it is, `lift` above it, and the child's name over it while it shows. */
	protected sync(lift = 0) {
		this.group.position.copy(this.position);
		this.group.position.y += lift;
		this.group.updateMatrixWorld();
		const { name } = this;
		if (!name) return;
		name.visible = this.nameTime > 0;
		if (!name.visible) return;
		// As it enters, the body is big in the middle of the screen, so the name goes below; otherwise above.
		const above = this.group.scale.x * 0.55 + 0.35;
		name.position
			.copy(this.group.position)
			.add(tmp.set(0, this.mode === 'enter' ? -above * 0.9 : above, 0.4));
		name.material.opacity = Math.min(1, this.nameTime * 2);
	}

	dispose() {
		this.group.removeFromParent();
		this.material.dispose();
		this.texture.dispose();
		if (!this.name) return;
		this.name.removeFromParent();
		this.name.material.map?.dispose();
		this.name.material.dispose();
	}
}
