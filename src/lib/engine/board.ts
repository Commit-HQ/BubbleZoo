// What every world on the board does alike, whichever engine draws it (the sea's Aquarium, a land world's Stage):
// the picture on the screen, as sharp as the board can keep up with; the camera in front of the glass; many fingers
// at once; the creatures that come in, stay and go home; the food a touch drops; and what's to come in a while.
// An engine builds its own scenery, makes its own creatures, and answers a touch in its own way.

import * as THREE from 'three';
import type { Settings } from '#lib/app/settings.ts';
import { mulberry } from '#lib/maths.ts';
import { arrival, goodbye, play, pop, silence, wake } from '#lib/media/sound.ts';
import type { HappeningKind, Happenings } from '#lib/worlds/happenings.ts';
import {
	goingHome,
	makingWay,
	ROOM,
	SIZES,
	type Drawing,
	type Keepsake
} from '#lib/worlds/room.ts';
import type { Together } from '#lib/worlds/together.ts';
import type { Figure } from '#lib/worlds/types.ts';
import { free } from './cutouts.ts';
import type { Inhabitant, Origin } from './inhabitant.ts';
import { shapeOf, type Shape } from './mesh.ts';
import { fakeColouring, finish, toTexture } from './paint.ts';
import { aim, onPlane, type View } from './view.ts';

const FOV = 40;
const CAMERA_Z = 14;
/** Half the height of what the camera sees, a unit in front of it. */
export const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

/** How deep in the world a touch drops its food. */
const FOOD_Z = 0.5;
/** How far a finger may move, in pixels, and still be a tap; further, it's a drag. */
const TAP_MOVE = 24;

type Finger = {
	/** Dropping food where it is, dragging, or on something that has taken it: then it does nothing more. */
	mode: 'tap' | 'drag' | 'taken';
	x: number;
	y: number;
	startX: number;
	startY: number;
	world: THREE.Vector3;
	time: number;
	dropped: number;
	nextDrop: number;
};

export type Food = {
	position: THREE.Vector3;
	/** How long it has been there, in seconds. */
	age: number;
	eaten: boolean;
};

/** What an engine says of its world: who lives there and where, how it's seen, and its food. */
type Plan<Species> = {
	species: Species[];
	/** The species of the sample creatures it opens with. */
	samples: string[];
	/** The depths creatures keep to, and how far above and below the middle one may appear. */
	depth: [number, number];
	height: number;
	/** How high the camera is, how high it looks, and how far it sees. */
	eye: number;
	looks: number;
	far: number;
	/** How much food there can be, and how long it lies there, in seconds. */
	food: { most: number; life: number };
};

export abstract class Board<
	Species extends Figure,
	Creature extends Inhabitant,
	Morsel extends Food = Food
> implements View {
	readonly renderer = new THREE.WebGLRenderer({
		antialias: true,
		powerPreference: 'high-performance'
	});
	readonly scene = new THREE.Scene();
	readonly camera: THREE.PerspectiveCamera;
	readonly creatures: Creature[] = [];
	readonly food: Morsel[] = [];
	/** The world's clock, in seconds. */
	time = 0;
	/** What happens now and then, far off. */
	protected abstract readonly happenings: Happenings;
	/** What the children make together: weather when they all drag, the world's wonder when they all tap. */
	abstract readonly together: Together;
	/** Every finger on the screen, by its number, and where it is in the world. */
	readonly fingers = new Map<number, Finger>();
	/** Every species' body, by its id. */
	protected readonly shapes = new Map<string, Shape>();
	protected disposed = false;
	/** Whether the children can touch it yet. */
	private ready = false;
	// What a grown-up chose: whether it sounds, how many of the children's creatures it holds, and how big they are.
	private sounds = true;
	private room: number = ROOM;
	private size = 1;
	/** Seconds until it next sees whether it holds more creatures than its room. */
	private roomClock = 0;
	/** What's to come in a while, and when. */
	private readonly due: { at: number; run: () => void }[] = [];
	private frame = 0;
	private last = 0;
	private readonly maxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
	private pixelRatio = Math.min(this.maxPixelRatio, 1.5);
	private slow = { time: 0, frames: 0 };
	private readonly resizeObserver = new ResizeObserver(() => this.resize());

	constructor(
		private readonly host: HTMLElement,
		private readonly plan: Plan<Species>
	) {
		const canvas = this.renderer.domElement;
		canvas.style.touchAction = 'none';
		canvas.style.display = 'block';
		canvas.style.width = '100%';
		canvas.style.height = '100%';
		host.appendChild(canvas);
		canvas.addEventListener('pointerdown', this.down);
		canvas.addEventListener('pointermove', this.move);
		canvas.addEventListener('pointerup', this.up);
		canvas.addEventListener('pointercancel', this.up);
		canvas.addEventListener('contextmenu', (event) => event.preventDefault());
		this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, plan.far);
		this.camera.position.set(0, plan.eye, CAMERA_Z);
		this.camera.lookAt(0, plan.looks, 0);
		// The scenery is laid out for the screen's shape.
		this.fit();
	}

	// What each engine does in its own way.

	protected abstract make(
		species: Species,
		shape: Shape,
		texture: THREE.Texture,
		origin: Origin
	): Creature;
	/** The `i`th of the food dropped at a spot. */
	protected abstract morsel(at: THREE.Vector3, i: number): Morsel;
	/** Moves food on by `dt` seconds, until it lies still. */
	protected abstract fall(food: Morsel, dt: number): void;
	/** What shows where a touch drops food. */
	protected abstract splash(at: THREE.Vector3): void;
	/** Hearts rise from a child's creature as it says goodbye. */
	protected abstract hearts(at: THREE.Vector3): void;
	/** A finger dragged to `at`, `by` so far since it last moved: the current or the wind it makes. */
	protected abstract dragged(at: THREE.Vector3, by: THREE.Vector3): void;
	/** The picture is `height` pixels high now, and a unit of the world, a unit from the camera, is `unit` of them. */
	protected abstract resized(height: number, unit: number): void;
	/** What's left to make once every species has its body, before the children can touch the world. */
	protected async prepare() {}

	/**
	 * Opens the world: makes every species' body and lets the creatures in, those `kept` from the last time it was
	 * open, each back where it was, or, the first time, samples.
	 */
	async init(kept?: Promise<Keepsake[] | undefined>) {
		this.resizeObserver.observe(this.host);
		this.resize();
		this.frame = requestAnimationFrame(this.loop);
		for (const species of this.plan.species) {
			this.shapes.set(species.id, await shapeOf(species));
			if (this.disposed) return;
		}
		await this.prepare();
		if (this.disposed) return;
		await this.rehearse();
		if (this.disposed) return;
		this.ready = true;
		const samples: Keepsake[] = this.plan.samples.map((species) => ({ species }));
		const random = mulberry(Date.now() % 1000);
		for (const keepsake of (await kept) ?? samples) {
			await this.bringBack(keepsake, random);
			if (this.disposed) return;
		}
	}

	/**
	 * Makes one of everything that comes and goes, in the wings: hidden, silent, and kept while the world is open. The
	 * graphics hold on to how a thing is drawn only as long as something is drawn that way, and working it out again
	 * each time a whale or a storm comes would hold up the picture.
	 */
	private async rehearse() {
		const wings = new THREE.Group();
		wings.visible = false;
		this.scene.add(wings);
		// This world, but for its scene, its sounds and what's to come in a while.
		const nothing = { value() {} };
		const host = Object.create(this, {
			scene: { value: wings },
			hear: nothing,
			later: nothing,
			tremble: nothing
		});
		this.happenings.rehearse(host);
		this.together.rehearse(host);
		await this.renderer.compileAsync(this.scene, this.camera);
	}

	/** Takes on what a grown-up chose for the screen. */
	apply({ sounds, room, together, size }: Pick<Settings, 'sounds' | 'room' | 'together' | 'size'>) {
		// Turned off, the sounds already playing stop too, a storm's wind with the rest.
		if (!sounds) silence();
		this.sounds = sounds;
		this.room = room;
		this.together.sensitivity = together;
		this.size = SIZES[size];
		for (const creature of this.creatures) creature.resize(this.size);
	}

	/** Makes one of the world's happenings happen now, for trying it out (`window.sea.happen('comet')`). */
	happen(kind: HappeningKind) {
		this.happenings.start(kind);
	}

	// What the creatures, the happenings, and what the children make together ask of any world.

	screen() {
		const { width, height } = this.renderer.domElement.getBoundingClientRect();
		return { width, height };
	}

	/** Half the height of the visible world at depth z, and half its width. */
	halfHeight(z: number) {
		return (CAMERA_Z - z) * HALF_VIEW;
	}

	halfWidth(z: number) {
		return this.halfHeight(z) * this.camera.aspect;
	}

	/** The point under a spot of the screen, at depth z. */
	worldAt(x: number, y: number, z = FOOD_Z) {
		return onPlane(this, x, y, z);
	}

	/** Does something in a while, in the world's seconds: a show's moments, and creatures startled one by one. */
	later(seconds: number, run: () => void) {
		this.due.push({ at: this.time + seconds, run });
	}

	/** Plays a sound, if a grown-up left the sounds on. */
	hear(sound: () => void) {
		if (this.sounds) play(sound);
	}

	/** Drops food around a spot; when there's more than the world holds, the oldest is gone. */
	dropFood(at: THREE.Vector3, count = 3) {
		for (let i = 0; i < count; i++) this.food.push(this.morsel(at, i));
		const { most } = this.plan.food;
		if (this.food.length > most) this.food.splice(0, this.food.length - most);
	}

	// The creatures: coming in, staying, and going home.

	/** A new drawing from the paper: it flies out of a spot on the screen, the camera's porthole, and plays. */
	add(drawing: Drawing, from: { x: number; y: number }) {
		const creature = this.create(drawing.species, drawing.picture, { drawing });
		creature.enter(this.worldAt(from.x, from.y, 4));
		this.adopt(creature);
		// It sends a sample creature away, if one is left, and the world makes room for it.
		makingWay(this.creatures)?.leave();
		this.keepRoom();
		this.hear(arrival);
	}

	/**
	 * A creature in the world at once: where it was when the world was last open, facing the same way, or, a new
	 * sample or one that was still coming in, somewhere in it.
	 */
	private async bringBack(keepsake: Keepsake, random: () => number) {
		const { species, at, heading, drawing, seed = Math.floor(random() * 1e6) } = keepsake;
		const picture = drawing?.picture ?? (await this.coloured(species, seed));
		if (this.disposed) return;
		const creature = this.create(species, picture, drawing ? { drawing } : { demo: true, seed });
		creature.place(at ? new THREE.Vector3(...at) : this.somewhere(random), heading);
		this.adopt(creature);
	}

	/** A sample's drawing, coloured by the computer from a seed: the same seed, the same colours. */
	private coloured(species: string, seed: number) {
		return fakeColouring(this.speciesOf(species), this.shapes.get(species)!, seed);
	}

	private speciesOf(id: string) {
		return this.plan.species.find((species) => species.id === id)!;
	}

	private create(id: string, picture: HTMLCanvasElement, origin: Origin) {
		const shape = this.shapes.get(id)!;
		const texture = toTexture(finish(picture, shape), 4);
		const creature = this.make(this.speciesOf(id), shape, texture, origin);
		creature.resize(this.size, true);
		return creature;
	}

	/** A spot in the world, not too near its edges. */
	private somewhere(random: () => number) {
		const { depth, height } = this.plan;
		const z = depth[0] + random() * (depth[1] - depth[0] - 1);
		const x = (random() * 2 - 1) * this.halfWidth(z) * 0.7;
		return new THREE.Vector3(x, (random() * 2 - 1) * height, z);
	}

	private adopt(creature: Creature) {
		this.creatures.push(creature);
		creature.join(this.scene);
	}

	/** Every creature in the world as it is, in the order they came, to bring the world back as it was later. */
	keepsakes(): Keepsake[] {
		return this.creatures
			.filter((creature) => creature.mode !== 'leave')
			.map(({ species, mode, position, heading, options: { drawing, seed } }) => ({
				species: species.id,
				at: mode === 'enter' ? undefined : position.toArray(),
				heading,
				drawing,
				seed
			}));
	}

	/**
	 * While the world holds more creatures than its room, the one that has been there longest goes home
	 * (src/lib/worlds/room.ts), one at a time. A child's creature says goodbye: hearts, and two falling notes.
	 */
	private keepRoom() {
		const leaving = goingHome(this.creatures, this.time, this.room);
		if (!leaving) return;
		leaving.leave();
		if (leaving.options.demo) return;
		this.hearts(leaving.position);
		this.hear(goodbye);
	}

	// The fingers.

	/** Where a finger is, in the screen's pixels from its top left corner. */
	private local(event: PointerEvent) {
		const rect = this.renderer.domElement.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	/**
	 * A finger went down: a creature under it plays, or what happens takes it, or what the children made together.
	 * True when something did.
	 */
	protected touch(x: number, y: number) {
		const live = this.creatures.filter((creature) => creature.mode === 'live');
		const bodies = live.map((creature) => creature.mesh);
		const [hit] = aim(this, x, y).intersectObjects(bodies, false);
		if (!hit) return this.happenings.touch(x, y) || this.together.touch(x, y);
		live.find((creature) => creature.mesh === hit.object)!.react(hit.point);
		return true;
	}

	private down = (event: PointerEvent) => {
		if (!this.ready) return;
		wake();
		this.renderer.domElement.setPointerCapture?.(event.pointerId);
		const { x, y } = this.local(event);
		const world = this.worldAt(x, y);
		const taken = this.touch(x, y);
		if (!taken) {
			this.dropFood(world);
			this.splash(world);
			this.hear(pop);
		}
		this.fingers.set(event.pointerId, {
			mode: taken ? 'taken' : 'tap',
			x,
			y,
			startX: x,
			startY: y,
			world,
			time: 0,
			dropped: 1,
			nextDrop: 0.35
		});
	};

	private move = (event: PointerEvent) => {
		const finger = this.fingers.get(event.pointerId);
		if (!finger || finger.mode === 'taken') return;
		const { x, y } = this.local(event);
		const world = this.worldAt(x, y);
		if (Math.hypot(x - finger.startX, y - finger.startY) > TAP_MOVE) finger.mode = 'drag';
		if (finger.mode === 'drag') {
			const by = world.clone().sub(finger.world);
			const force = by.clone().multiplyScalar(6).clampLength(0, 4);
			for (const creature of this.creatures) {
				const near = 1 - creature.position.distanceTo(world) / 2.6;
				if (near > 0 && creature.mode === 'live')
					creature.nudge(force.x * near, force.y * near, force.z * near);
			}
			this.dragged(world, by);
			const { width, height } = this.screen();
			this.together.drag(finger.x, finger.y, x, y, width, height, finger.startX);
		}
		finger.x = x;
		finger.y = y;
		finger.world = world;
	};

	private up = (event: PointerEvent) => {
		// A touch that lifts where it went down was a tap, for what the children make together: a drag starts with
		// a finger going down too, even one that starts on a creature, and a group dragging mustn't count as tapping.
		const finger = this.fingers.get(event.pointerId);
		if (finger && finger.mode !== 'drag') {
			const { x, y } = this.local(event);
			if (Math.hypot(x - finger.startX, y - finger.startY) <= TAP_MOVE)
				this.together.tap(finger.startX, finger.startY, this.screen().width);
		}
		this.fingers.delete(event.pointerId);
	};

	// The picture.

	/** Gives the camera the screen's shape, and says how big the screen is. */
	private fit() {
		const width = Math.max(1, this.host.clientWidth);
		const height = Math.max(1, this.host.clientHeight);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		return { width, height };
	}

	private resize() {
		const { width, height } = this.fit();
		// A big (4K) board needs no more than about 2560 pixels across: no one can see the difference, and weaker
		// graphics couldn't keep up.
		const ratio = Math.min(this.pixelRatio, 2560 / width);
		this.renderer.setDrawingBufferSize(width, height, ratio);
		this.resized(height * ratio, (height * ratio) / (2 * HALF_VIEW));
	}

	/** Lowers the resolution when the board can't keep up, and raises it again when it can. */
	private adapt(dt: number) {
		this.slow.time += dt;
		this.slow.frames++;
		if (this.slow.time < 2.5) return;
		const average = this.slow.time / this.slow.frames;
		let next = this.pixelRatio;
		if (average > 1 / 40 && this.pixelRatio > 0.5) next = this.pixelRatio - 0.25;
		else if (average < 1 / 58) next = Math.min(this.maxPixelRatio, this.pixelRatio + 0.25);
		if (next !== this.pixelRatio) {
			this.pixelRatio = next;
			this.resize();
		}
		this.slow = { time: 0, frames: 0 };
	}

	private loop = (now: number) => {
		this.frame = requestAnimationFrame(this.loop);
		const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
		this.last = now;
		this.step(dt);
		this.renderer.render(this.scene, this.camera);
		this.adapt(dt);
	};

	/** One step of the world (also for checks without drawing). An engine moves its own things on after it. */
	step(dt: number) {
		this.time += dt;
		for (const finger of this.fingers.values()) {
			finger.time += dt;
			if (finger.mode === 'tap' && finger.time > finger.nextDrop && finger.dropped < 8) {
				finger.nextDrop += 0.3;
				finger.dropped++;
				this.dropFood(finger.world, 1);
			}
		}
		for (const food of this.food) {
			food.age += dt;
			this.fall(food, dt);
		}
		for (let i = this.food.length - 1; i >= 0; i--)
			if (this.food[i].eaten || this.food[i].age > this.plan.food.life) this.food.splice(i, 1);
		for (const creature of this.creatures) creature.update(dt);
		this.roomClock -= dt;
		if (this.roomClock <= 0) {
			this.roomClock = 0.5;
			this.keepRoom();
		}
		for (let i = this.creatures.length - 1; i >= 0; i--)
			if (this.creatures[i].dead) this.creatures.splice(i, 1)[0].dispose();
		for (let i = 0; i < this.due.length;)
			if (this.due[i].at <= this.time) this.due.splice(i, 1)[0].run();
			else i++;
		this.happenings.update(dt);
		this.together.update(dt);
	}

	/** Lets everything go, and the renderer last. */
	dispose() {
		this.disposed = true;
		cancelAnimationFrame(this.frame);
		this.resizeObserver.disconnect();
		// A storm's wind or a choir still sounding ends with its world.
		silence();
		this.happenings.dispose();
		this.together.dispose();
		for (const creature of this.creatures) creature.dispose();
		for (const shape of this.shapes.values()) shape.geometry.dispose();
		free(this.scene);
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
