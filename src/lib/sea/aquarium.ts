// The sea, BubbleZoo's first world, filling the smart board's screen: the Three.js scene, the creatures, food,
// what happens now and then (a whale, a school of fish), and touches from several fingers at once. Touching the
// water drops food (holding drops more), dragging makes a current, and touching a creature, the whale or the
// school makes it react. When the whole group drags, or taps, the sea makes its weather or its wonder
// (together.ts).

import * as THREE from 'three';
import {
	audio,
	jig,
	magic,
	pentatonic,
	pop,
	silence,
	swoop,
	tone,
	twinkle,
	wake
} from '#lib/media/sound.ts';
import type { HappeningKind } from '#lib/worlds/happenings.ts';
import { goingHome, makingWay, ROOM, type Keepsake } from '#lib/worlds/room.ts';
import { Together } from '#lib/worlds/together.ts';
import { Creature, DEPTH, type Food, type Tank } from './creature.ts';
import { Effects } from './fx.ts';
import { Happenings, type Host } from './happenings.ts';
import { buildShape, type Shape } from './mesh.ts';
import { Ocean } from './ocean.ts';
import { fakeColouring, finish, mulberry, nameSprite, toTexture } from './paint.ts';
import { species as allSpecies, speciesById, type Species, type SpeciesId } from './species.ts';
import { gatherings } from './together.ts';
import { SURFACE, water } from './water.ts';

const FOV = 40;
const CAMERA_Z = 14;
const FOOD_Z = 0.5;
/** How far a finger may move, in pixels, and still be a tap; further, it's a drag. */
const TAP_MOVE = 24;

/** The sound of each surprise a sea creature can play (creature.ts). */
const SURPRISE_SOUNDS: Record<string, () => void> = {
	loop: swoop,
	leap: magic,
	rainbow: twinkle,
	disco: () => jig(),
	dance: () => jig()
};

/** A drawing that came from the camera (or was fake-coloured). */
export type Drawing = {
	species: SpeciesId;
	/** The 1000 × 560 drawing area, in the colours from the paper. */
	picture: HTMLCanvasElement;
	/** The name as the child wrote it, if there is one. */
	name?: HTMLCanvasElement;
};

type Finger = {
	id: number;
	mode: 'water' | 'creature' | 'drag';
	x: number;
	y: number;
	startX: number;
	startY: number;
	world: THREE.Vector3;
	time: number;
	dropped: number;
	nextDrop: number;
};

export class Aquarium implements Tank, Host {
	readonly renderer: THREE.WebGLRenderer;
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
	readonly creatures: Creature[] = [];
	readonly food: Food[] = [];
	time = 0;
	sound = true;
	/** How many of the children's creatures it holds, as a grown-up chose (src/lib/worlds/room.ts). */
	room: number = ROOM;
	/** How big the creatures are, as a grown-up chose: 1 as drawn. */
	private size = 1;
	/** Seconds until it next sees whether it holds more creatures than its room. */
	private roomClock = 0;
	/** The drawing each child's creature came from, to bring it back when the sea opens again. */
	private readonly drawings = new Map<Creature, Drawing>();
	readonly ocean = new Ocean();
	readonly effects = new Effects(water);
	private readonly happenings: Happenings;
	/** What the children make together: the sea's weather when they all drag, its wonder when they all tap. */
	readonly together: Together;
	private readonly shapes = new Map<SpeciesId, Shape>();
	private readonly fingers = new Map<number, Finger>();
	private readonly raycaster = new THREE.Raycaster();
	private frame = 0;
	private last = 0;
	private ready = false;
	private disposed = false;
	private pixelRatio: number;
	private readonly maxPixelRatio: number;
	private slow = { time: 0, frames: 0 };
	private resizeObserver: ResizeObserver;

	constructor(private readonly host: HTMLElement) {
		this.renderer = new THREE.WebGLRenderer({
			antialias: true,
			powerPreference: 'high-performance'
		});
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
		this.pixelRatio = Math.min(this.maxPixelRatio, 1.5);
		this.renderer.setPixelRatio(this.pixelRatio);
		const canvas = this.renderer.domElement;
		canvas.style.touchAction = 'none';
		canvas.style.display = 'block';
		canvas.style.width = '100%';
		canvas.style.height = '100%';
		host.appendChild(canvas);
		this.camera.position.set(0, 0.4, CAMERA_Z);
		this.camera.lookAt(0, 0, 0);
		this.scene.add(this.ocean.group, this.effects.points);
		this.happenings = new Happenings(this);
		this.together = new Together(gatherings(this), (seconds) => this.happenings.hush(seconds));
		canvas.addEventListener('pointerdown', this.down);
		canvas.addEventListener('pointermove', this.move);
		canvas.addEventListener('pointerup', this.up);
		canvas.addEventListener('pointercancel', this.up);
		canvas.addEventListener('contextmenu', (event) => event.preventDefault());
		this.resizeObserver = new ResizeObserver(() => this.resize());
		this.resizeObserver.observe(host);
		this.resize();
		this.frame = requestAnimationFrame(this.loop);
	}

	/**
	 * Builds the 3D bodies of every species and lets the creatures in: those `kept` from the last time the sea was
	 * open, each back where it was, or, the first time, the sample creatures.
	 */
	async init(kept?: Keepsake<Drawing>[], samples = 7) {
		for (const species of allSpecies) {
			this.shapes.set(species.id, await buildShape(species));
			if (this.disposed) return;
		}
		this.ready = true;
		const order: SpeciesId[] = [
			'fish',
			'turtle',
			'jellyfish',
			'fish',
			'dolphin',
			'octopus',
			'seahorse',
			'fish',
			'jellyfish'
		];
		const random = mulberry(Date.now() % 1000);
		if (kept) {
			for (const keepsake of kept) {
				await this.bringBack(keepsake, random);
				if (this.disposed) return;
			}
			return;
		}
		for (let i = 0; i < samples; i++) {
			const creature = await this.sample(
				speciesById[order[i % order.length]],
				Math.floor(random() * 1e6)
			);
			if (!creature) return;
			const z = DEPTH[0] + random() * (DEPTH[1] - DEPTH[0] - 1);
			creature.place(
				new THREE.Vector3((random() * 2 - 1) * this.halfWidth(z) * 0.7, -2.5 + random() * 5, z)
			);
			this.adopt(creature);
		}
	}

	/** A sample creature, coloured by the computer from a seed: the same seed, the same colours. */
	private async sample(species: Species, seed: number) {
		const shape = this.shapes.get(species.id)!;
		const picture = await fakeColouring(species, shape, seed);
		if (this.disposed) return undefined;
		const creature = new Creature(species, shape, toTexture(finish(picture, shape)), {
			demo: true,
			seed
		});
		creature.resize(this.size, true);
		return creature;
	}

	get isReady() {
		return this.ready;
	}

	/** Makes a whale or a school of fish come by now, for trying it out (`window.sea.happen('whale')`). */
	happen(kind: HappeningKind) {
		this.happenings.start(kind);
	}

	// Host: what the happenings ask of the sea.
	screen() {
		const rect = this.renderer.domElement.getBoundingClientRect();
		return { width: rect.width, height: rect.height };
	}

	hear(sound: () => void) {
		if (this.sound) this.safe(sound);
	}

	/** Where each finger on the screen is now, in the water: for the glowing plankton's trails. */
	fingertips() {
		return [...this.fingers.values()].map((finger) => ({ id: finger.id, at: finger.world }));
	}

	/** Half the width of the visible sea at depth z. */
	halfWidth(z: number) {
		return (CAMERA_Z - z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * this.camera.aspect;
	}

	/** The point in the sea under a point on the screen (px relative to the canvas), at depth z. */
	worldAt(x: number, y: number, z = FOOD_Z) {
		const rect = this.renderer.domElement.getBoundingClientRect();
		const ndc = new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
		this.raycaster.setFromCamera(ndc, this.camera);
		const { origin, direction } = this.raycaster.ray;
		const t = (z - origin.z) / direction.z;
		return origin.clone().addScaledVector(direction, t);
	}

	/** A new drawing from paper: it flies out of a point on the screen (the camera porthole) and swims off. */
	add(drawing: Drawing, from?: { x: number; y: number }) {
		const species = speciesById[drawing.species];
		const shape = this.shapes.get(species.id);
		if (!shape) return;
		const name = drawing.name ? nameSprite(drawing.name) : undefined;
		if (name) this.scene.add(name);
		const creature = new Creature(species, shape, toTexture(finish(drawing.picture, shape)), {
			name
		});
		creature.resize(this.size, true);
		this.drawings.set(creature, drawing);
		const rect = this.renderer.domElement.getBoundingClientRect();
		const start = this.worldAt(from?.x ?? rect.width * 0.12, from?.y ?? rect.height * 0.85, 4);
		creature.enter(start);
		this.adopt(creature);
		this.makeRoom();
		this.chime();
	}

	/**
	 * A creature back in the sea it was left in, there at once: where it was, facing the same way, a child's with
	 * its drawing and a sample with its colours. One that was still coming in goes somewhere in the water.
	 */
	private async bringBack(keepsake: Keepsake<Drawing>, random: () => number) {
		const species = speciesById[keepsake.species as SpeciesId];
		const shape = species && this.shapes.get(species.id);
		if (!shape) return;
		const { drawing, seed } = keepsake;
		let creature: Creature | undefined;
		if (drawing) {
			const name = drawing.name ? nameSprite(drawing.name) : undefined;
			if (name) this.scene.add(name);
			creature = new Creature(species, shape, toTexture(finish(drawing.picture, shape)), { name });
			creature.resize(this.size, true);
			this.drawings.set(creature, drawing);
		} else if (seed !== undefined) creature = await this.sample(species, seed);
		if (!creature) return;
		const z = DEPTH[0] + random() * (DEPTH[1] - DEPTH[0] - 1);
		const at = keepsake.at
			? new THREE.Vector3(...keepsake.at)
			: new THREE.Vector3((random() * 2 - 1) * this.halfWidth(z) * 0.8, -2.5 + random() * 5, z);
		creature.place(at, keepsake.heading);
		this.adopt(creature);
	}

	/** Every creature in the sea as it is, in the order they came, to bring the sea back as it was later. */
	keepsakes(): Keepsake<Drawing>[] {
		return this.creatures.flatMap((creature) => {
			if (creature.mode === 'leave') return [];
			const drawing = this.drawings.get(creature);
			const { seed } = creature.options;
			if (!drawing && seed === undefined) return [];
			return [
				{
					species: creature.species.id,
					at: creature.mode === 'enter' ? undefined : creature.position.toArray(),
					heading: creature.heading,
					drawing,
					seed
				}
			];
		});
	}

	private adopt(creature: Creature) {
		this.creatures.push(creature);
		this.scene.add(creature.group);
	}

	/** A child's drawing sends a sample creature away, if one is left, and the sea makes room for it. */
	private makeRoom() {
		makingWay(this.creatures)?.leave();
		this.keepRoom();
	}

	/** Makes every creature, and every one to come, as big as a grown-up chose: 1 as drawn. */
	sizeCreatures(size: number) {
		this.size = size;
		for (const creature of this.creatures) creature.resize(size);
	}

	/**
	 * While the sea holds more creatures than its room, the one that has been there longest goes home
	 * (src/lib/worlds/room.ts), one at a time. A child's creature says goodbye: hearts, and two falling notes.
	 */
	private keepRoom() {
		const leaving = goingHome(this.creatures, this.time, this.room);
		if (!leaving) return;
		const goodbye = !leaving.options.demo;
		leaving.leave(goodbye);
		if (!goodbye) return;
		this.effects.sparkles(leaving.position, 8, 'heart');
		if (!this.sound) return;
		try {
			const now = audio().currentTime;
			[4, 2].forEach((step, i) =>
				tone(pentatonic(step + 5), {
					instrument: 'xylophone',
					when: now + 0.9 + i * 0.18,
					gain: 0.08
				})
			);
		} catch {
			// Silence is fine.
		}
	}

	private chime() {
		if (!this.sound) return;
		try {
			const now = audio().currentTime;
			[0, 2, 4, 7].forEach((step, i) =>
				tone(pentatonic(step + 5), { instrument: 'bell', when: now + i * 0.11, gain: 0.12 })
			);
		} catch {
			// Silence is fine.
		}
	}

	// Tank: what the creatures ask of the sea.
	eat(food: Food) {
		food.eaten = true;
		this.effects.bubbles(food.position, 3, 0.1);
		if (this.sound) {
			try {
				tone(pentatonic(8 + Math.floor(Math.random() * 5)), {
					instrument: 'xylophone',
					gain: 0.08
				});
			} catch {
				// Silence is fine.
			}
		}
	}
	bubbles(at: THREE.Vector3, count: number, spread?: number) {
		this.effects.bubbles(at, count, spread);
	}
	sparkles(at: THREE.Vector3, count: number, kind?: 'star' | 'heart') {
		this.effects.sparkles(at, count, kind);
	}
	ink(at: THREE.Vector3) {
		this.effects.ink(at);
	}
	ring(at: THREE.Vector3) {
		this.effects.ring(at);
	}

	private dropFood(at: THREE.Vector3, count = 3) {
		for (let i = 0; i < count; i++) {
			this.food.push({
				// In the water, even from a touch above the surface, so no creature leaves the water to eat it.
				position: at
					.clone()
					.setY(Math.min(at.y, SURFACE - 0.8))
					.add(
						new THREE.Vector3(
							(Math.random() - 0.5) * 0.5,
							(Math.random() - 0.5) * 0.3,
							(Math.random() - 0.5) * 0.4
						)
					),
				velocity: new THREE.Vector3(0, -0.2, 0),
				age: 0,
				eaten: false
			});
		}
		if (this.food.length > 90) this.food.splice(0, this.food.length - 90);
	}

	private local(event: PointerEvent) {
		const rect = this.renderer.domElement.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	private pick(x: number, y: number) {
		const rect = this.renderer.domElement.getBoundingClientRect();
		this.raycaster.setFromCamera(
			new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1),
			this.camera
		);
		const hits = this.raycaster.intersectObjects(
			this.creatures.filter((c) => c.mode === 'swim').map((c) => c.mesh),
			false
		);
		const hit = hits[0];
		return hit
			? { creature: this.creatures.find((c) => c.mesh === hit.object)!, point: hit.point }
			: undefined;
	}

	private down = (event: PointerEvent) => {
		if (!this.ready) return;
		try {
			wake();
		} catch {
			// Silence is fine.
		}
		this.renderer.domElement.setPointerCapture?.(event.pointerId);
		const { x, y } = this.local(event);
		const hit = this.pick(x, y);
		const world = this.worldAt(x, y);
		const finger: Finger = {
			id: event.pointerId,
			mode: 'water',
			x,
			y,
			startX: x,
			startY: y,
			world,
			time: 0,
			dropped: 1,
			nextDrop: 0.35
		};
		if (hit) {
			finger.mode = 'creature';
			// A surprise has a sound of its own; an everyday play, a bubble's pop.
			const surprise = hit.creature.react(hit.point, this);
			if (this.sound) this.safe(surprise ? SURPRISE_SOUNDS[surprise] : pop);
		} else if (this.happenings.touch(x, y) || this.together.touch(x, y)) {
			finger.mode = 'creature';
		} else {
			this.dropFood(world);
			this.effects.ring(world);
			this.effects.bubbles(world, 4, 0.2);
			if (this.sound) this.safe(pop);
		}
		this.fingers.set(event.pointerId, finger);
	};

	private move = (event: PointerEvent) => {
		const finger = this.fingers.get(event.pointerId);
		if (!finger || finger.mode === 'creature') return;
		const { x, y } = this.local(event);
		const world = this.worldAt(x, y);
		if (finger.mode === 'water' && Math.hypot(x - finger.startX, y - finger.startY) > TAP_MOVE)
			finger.mode = 'drag';
		if (finger.mode === 'drag') {
			const delta = world.clone().sub(finger.world);
			const force = delta.clone().multiplyScalar(6);
			force.clampLength(0, 4);
			for (const creature of this.creatures) {
				const d = creature.position.distanceTo(world);
				if (d < 2.6 && creature.mode === 'swim')
					creature.nudge(force.clone().multiplyScalar(1 - d / 2.6));
			}
			if (delta.length() > 0.05 && Math.random() < 0.7) this.effects.bubbles(world, 1, 0.15);
			this.ocean.current.x = THREE.MathUtils.clamp(this.ocean.current.x + delta.x * 0.8, -1.5, 1.5);
			this.ocean.current.y = world.x;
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

	private safe(sound: () => void) {
		try {
			sound();
		} catch {
			// Silence is fine.
		}
	}

	private resize() {
		const width = Math.max(1, this.host.clientWidth);
		const height = Math.max(1, this.host.clientHeight);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		// A big (4K) board needs no more than ~2560 pixels across: the difference doesn't show, and weaker
		// graphics can't keep up.
		const ratio = Math.min(this.pixelRatio, 2560 / width);
		this.renderer.setPixelRatio(ratio);
		this.renderer.setSize(width, height, false);
		const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
		const pixelsPerUnit = (height * ratio) / (2 * tanHalf);
		this.effects.setScale(pixelsPerUnit);
		this.ocean.setView(tanHalf, this.camera.aspect, pixelsPerUnit);
		this.ocean.layout((z) => this.halfWidth(z));
	}

	/** If the board can't keep up, lowers the resolution, and raises it again once it can. */
	private adapt(dt: number) {
		this.slow.time += dt;
		this.slow.frames++;
		if (this.slow.time < 2.5) return;
		const average = this.slow.time / this.slow.frames;
		let next = this.pixelRatio;
		if (average > 1 / 40 && this.pixelRatio > 0.5) next = this.pixelRatio - 0.25;
		else if (average < 1 / 58 && this.pixelRatio < this.maxPixelRatio)
			next = Math.min(this.maxPixelRatio, this.pixelRatio + 0.25);
		if (next !== this.pixelRatio) {
			this.pixelRatio = next;
			this.resize();
		}
		this.slow = { time: 0, frames: 0 };
	}

	private loop = (now: number) => {
		if (this.disposed) return;
		this.frame = requestAnimationFrame(this.loop);
		const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
		this.last = now;
		this.step(dt);
		this.renderer.render(this.scene, this.camera);
		this.adapt(dt);
	};

	/** One step of the simulation (also for checks that run without rendering). */
	step(dt: number) {
		this.time += dt;
		water.uTime.value = this.time;

		for (const finger of this.fingers.values()) {
			finger.time += dt;
			if (finger.mode === 'water' && finger.time > finger.nextDrop && finger.dropped < 8) {
				finger.nextDrop += 0.3;
				finger.dropped++;
				this.dropFood(finger.world, 1);
			}
		}

		for (const pellet of this.food) {
			pellet.age += dt;
			if (pellet.position.y > -4.15) {
				pellet.position.y -= 0.32 * dt;
				pellet.position.x +=
					Math.sin(this.time * 2 + pellet.age * 3 + pellet.position.z) * dt * 0.12;
			}
		}
		for (let i = this.food.length - 1; i >= 0; i--) {
			if (this.food[i].eaten || this.food[i].age > 11) this.food.splice(i, 1);
		}

		for (const creature of this.creatures) creature.update(dt, this);
		this.roomClock -= dt;
		if (this.roomClock <= 0) {
			this.roomClock = 0.5;
			this.keepRoom();
		}
		for (let i = this.creatures.length - 1; i >= 0; i--) {
			if (!this.creatures[i].dead) continue;
			this.drawings.delete(this.creatures[i]);
			this.creatures[i].dispose();
			this.creatures.splice(i, 1);
		}
		this.happenings.update(dt);
		this.together.update(dt);
		this.effects.update(dt, this.time, this.food);
		this.ocean.update(dt);
	}

	dispose() {
		this.disposed = true;
		cancelAnimationFrame(this.frame);
		this.resizeObserver.disconnect();
		for (const creature of this.creatures) creature.dispose();
		for (const shape of this.shapes.values()) shape.geometry.dispose();
		// The whirlpool's rush or the night's lullaby still sounding ends with the sea.
		silence();
		this.happenings.dispose();
		this.together.dispose();
		this.ocean.dispose();
		this.effects.dispose();
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}

export type { Species };
