// A land world on the whole screen of a smart board, built from its plain
// description (src/lib/worlds): the scenery, the creatures, food, what happens now and then, and many fingers at
// once. Touching the ground or the sky drops food (holding drops more), dragging makes a wind, touching a
// creature makes it play, and touching a comet, a sleigh or the volcano makes something happen. When the whole
// group drags, or taps, the world makes a storm or its wonder (together/). It works as the sea's Aquarium does,
// so the page can hold either.

import * as THREE from 'three';
import {
	audio,
	boing,
	boings,
	buzz,
	growl,
	jig,
	knock,
	liftOff,
	magic,
	pentatonic,
	pop,
	pounce,
	quake,
	silence,
	stampede,
	swoop,
	tone,
	twinkle,
	wake,
	whee,
	whirl
} from '#lib/media/sound.ts';
import { buildShape, type Shape } from '#lib/sea/mesh.ts';
import { fakeColouring, finish, mulberry, nameSprite, toTexture } from '#lib/sea/paint.ts';
import type { HappeningKind } from '#lib/worlds/happenings.ts';
import { goingHome, makingWay, ROOM, type Drawing, type Keepsake } from '#lib/worlds/room.ts';
import { Together } from '#lib/worlds/together.ts';
import type { LandSpecies, LandWorld, Reaction } from '#lib/worlds/types.ts';
import { Critter, DEPTH, type Field } from './critter.ts';
import { Happenings, type Host } from './happenings.ts';
import { Mood } from './mood.ts';
import { Kind, Particles, type Food } from './particles.ts';
import {
	Clouds,
	GROUND,
	ground,
	hills,
	props,
	sky,
	stir,
	water,
	type Props,
	type Sky
} from './scenery.ts';
import { gatherings, quietly } from './together/index.ts';

const FOV = 40;
const CAMERA_Z = 14;
const FOOD_Z = 0.5;
/** How far a finger may move, in pixels, and still be a tap; further, it's a drag. */
const TAP_MOVE = 24;

// What the world turns towards as it gets dark (mood.ts): moonlight, the night's fog, hills and water.
const MOON = new THREE.Color('#7d8fd6');
const MOON_AMBIENT = new THREE.Color('#33406e');
const STORM_FOG = new THREE.Color('#8f99a6');
const NIGHT_FOG = new THREE.Color('#141b38');
const NIGHT_TINT = new THREE.Color('#27325f');
const NIGHT_WATER = new THREE.Color('#122046');

type Finger = {
	mode: 'tap' | 'creature' | 'drag';
	x: number;
	y: number;
	startX: number;
	startY: number;
	world: THREE.Vector3;
	time: number;
	dropped: number;
	nextDrop: number;
};

/** How each look of food is drawn. */
const FOOD_KINDS = {
	pellet: Kind.Pellet,
	carrot: Kind.Carrot,
	leaf: Kind.Leaf,
	star: Kind.Sparkle
};

/** How each kind of the air's small things looks and moves: its size, how fast it falls (or rises), its sway. */
const DRIFTS = {
	snow: { kind: Kind.Snow, size: () => 0.14 + Math.random() * 0.1, fall: -0.5, sway: 0.4 },
	leaves: { kind: Kind.Leaf, size: () => 0.3, fall: -0.4, sway: 0.4 },
	fireflies: { kind: Kind.Firefly, size: () => 0.16, fall: 0, sway: 0.3 },
	stars: { kind: Kind.Star, size: () => 0.12 + Math.random() * 0.12, fall: 0, sway: 0 },
	dust: { kind: Kind.Dust, size: () => 0.16, fall: 0, sway: 0 },
	embers: { kind: Kind.Ember, size: () => 0.16, fall: 0.5, sway: 0 },
	butterflies: { kind: Kind.Butterfly, size: () => 0.42 + Math.random() * 0.16, fall: 0, sway: 0.9 }
};

/** The sound of each play a creature can make; growing is silent. */
const PLAY_SOUNDS: Record<Reaction, (() => void) | undefined> = {
	jump: boing,
	flip: boing,
	roll: boing,
	spin: pop,
	wiggle: pop,
	dash: pop,
	glow: pop,
	grow: undefined,
	roar: growl,
	hide: knock,
	// As long as the mosquito's loops (critter.ts: LOOPING of its 2.6 seconds).
	buzz: () => buzz(1.8),
	launch: liftOff,
	slide: whee,
	pounce,
	charge: stampede,
	soar: magic,
	loop: swoop,
	bounce: boings,
	twirl: whirl,
	dance: jig,
	quake,
	shine: twinkle
};

export class Stage implements Field, Host {
	readonly renderer: THREE.WebGLRenderer;
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 160);
	readonly critters: Critter[] = [];
	readonly food: Food[] = [];
	readonly particles: Particles;
	readonly ground: number | undefined;
	readonly water: [number, number] | undefined;
	readonly sky: Sky;
	readonly clouds: Clouds | undefined;
	readonly props: Props;
	readonly lights: { ambient: THREE.HemisphereLight; sun: THREE.DirectionalLight };
	/** How dark the world is: grey under clouds, or night. */
	readonly mood = new Mood();
	/** What the children make together: a storm when they all drag, the world's wonder when they all tap. */
	readonly together: Together;
	private readonly happenings: Happenings;
	/** The mood as the world last showed it, to show it again only when it changes. */
	private shown = { dim: 0, night: 0 };
	/** The world's lights, fog and water as they are by day, which the mood darkens. */
	private readonly daylight: {
		ambient: number;
		sun: number;
		sky: THREE.Color;
		fog: THREE.Color;
		water?: THREE.Color;
	};
	/** Scenery that isn't lit (the hills), which the mood darkens by its colour. */
	private readonly unlit: THREE.MeshBasicMaterial[] = [];
	time = 0;
	sound = true;
	/** How many of the children's creatures it holds, as a grown-up chose (src/lib/worlds/room.ts). */
	room: number = ROOM;
	/** How big the creatures are, as a grown-up chose: 1 as drawn. */
	private size = 1;
	/** Seconds until it next sees whether it holds more creatures than its room. */
	private roomClock = 0;
	/** The drawing each child's creature came from, to bring it back when the world opens again. */
	private readonly drawings = new Map<Critter, Drawing>();
	private readonly fog: THREE.Color;
	private readonly shapes = new Map<string, Shape>();
	private readonly fingers = new Map<number, Finger>();
	private readonly raycaster = new THREE.Raycaster();
	private readonly waterMesh: THREE.Mesh | undefined;
	private frame = 0;
	private last = 0;
	private ready = false;
	private disposed = false;
	private pixelRatio: number;
	private readonly maxPixelRatio: number;
	private slow = { time: 0, frames: 0 };
	private readonly resizeObserver: ResizeObserver;
	private readonly scenery = new THREE.Group();
	private shake = 0;

	constructor(
		private readonly host: HTMLElement,
		readonly world: LandWorld
	) {
		const { scene: config } = world;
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

		this.ground = config.ground ? GROUND : undefined;
		this.water = config.water
			? [Math.min(config.water.from, config.water.to), Math.max(config.water.from, config.water.to)]
			: undefined;
		this.fog = new THREE.Color(config.fog);
		this.scene.fog = new THREE.Fog(this.fog, 18, 60);
		this.sky = sky(config.sky, Boolean(config.ground));
		this.scene.add(this.sky.mesh);
		const ambient = new THREE.HemisphereLight(
			config.light.ambient,
			config.ground?.far ?? '#202040',
			1.6
		);
		const sun = new THREE.DirectionalLight(config.light.colour, 1.6);
		sun.position.set(...config.light.sun);
		this.scene.add(ambient, sun);
		this.lights = { ambient, sun };

		if (this.ground === undefined) {
			this.camera.position.set(0, 0, CAMERA_Z);
			this.camera.lookAt(0, 0, 0);
		} else {
			this.camera.position.set(0, 1.0, CAMERA_Z);
			this.camera.lookAt(0, -0.8, 0);
		}
		this.camera.aspect = Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
		this.camera.updateProjectionMatrix();

		if (config.ground) this.scenery.add(ground(config.ground));
		if (config.hills) {
			const rows = hills(config.hills);
			rows.traverse((object) => {
				const { material } = object as THREE.Mesh;
				if (material instanceof THREE.MeshBasicMaterial) this.unlit.push(material);
			});
			this.scenery.add(rows);
		}
		if (config.water) {
			this.waterMesh = water(config.water, this.fog);
			this.scenery.add(this.waterMesh);
		}
		this.props = props(
			config.props,
			{
				halfWidth: (z) => this.halfWidth(z),
				halfHeight: (z) => (CAMERA_Z - z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)),
				sun: config.sky.sun
			},
			config.water,
			this.ground === undefined
		);
		this.scenery.add(this.props.group);
		this.scene.add(this.scenery);
		this.clouds = config.sky.clouds
			? new Clouds(config.sky.clouds, (z) => this.halfWidth(z))
			: undefined;
		if (this.clouds) this.scene.add(this.clouds.group);
		this.happenings = new Happenings(this, config.happenings ?? []);

		this.particles = new Particles(this.fog, 18, 50);
		this.scene.add(this.particles.points);
		this.seedDrift();
		this.daylight = {
			ambient: ambient.intensity,
			sun: sun.intensity,
			sky: ambient.color.clone(),
			fog: this.fog.clone(),
			water: this.waterUniforms()?.uColour.value.clone()
		};
		// Quiet until the world's own gatherings are loaded (init).
		this.together = new Together(quietly(), (seconds) => this.happenings.hush(seconds));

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
	 * Makes every species' body and lets the creatures in: those `kept` from the last time the world was open,
	 * each back where it was, or, the first time, a few coloured by the computer.
	 */
	async init(kept?: Keepsake[], samples = 6) {
		const made = await gatherings(this);
		if (this.disposed) {
			for (const gathering of Object.values(made)) gathering.dispose();
			return;
		}
		this.together.use(made);
		for (const species of this.world.species) {
			this.shapes.set(species.id, await buildShape(species));
			if (this.disposed) return;
		}
		this.ready = true;
		const random = mulberry(Date.now() % 1000);
		if (kept) {
			for (const keepsake of kept) {
				await this.bringBack(keepsake, random);
				if (this.disposed) return;
			}
			return;
		}
		const list = this.world.species;
		for (let i = 0; i < Math.min(samples, list.length * 2); i++) {
			const critter = await this.sample(list[i % list.length], Math.floor(random() * 1e6));
			if (!critter) return;
			const z = DEPTH[0] + random() * (DEPTH[1] - DEPTH[0] - 1);
			critter.place(
				new THREE.Vector3((random() * 2 - 1) * this.halfWidth(z) * 0.7, (random() - 0.5) * 4, z),
				this
			);
			this.adopt(critter);
		}
	}

	/** A sample creature, coloured by the computer from a seed: the same seed, the same colours. */
	private async sample(species: LandSpecies, seed: number) {
		const shape = this.shapes.get(species.id)!;
		const picture = await fakeColouring(species, shape, seed);
		if (this.disposed) return undefined;
		return this.make(species, toTexture(finish(picture, shape)), { demo: true, seed });
	}

	rest(seconds: number) {
		this.happenings.rest(seconds);
	}

	/** Makes one of the world's happenings happen now, for trying it out (`window.sea.happen('comet')`). */
	happen(kind: HappeningKind) {
		this.happenings.start(kind);
	}

	/** The water's paint, if the world has water. */
	private waterUniforms() {
		return (this.waterMesh?.material as THREE.ShaderMaterial | undefined)?.uniforms as
			{ uColour: { value: THREE.Color } } | undefined;
	}

	/**
	 * Shows the mood (mood.ts), when it changed: the sky greys or goes dark with stars, the clouds grey and darken,
	 * the lights turn to moonlight, the fog, the hills and the water darken, and so do the creatures and whatever
	 * in the air doesn't shine by itself.
	 */
	private shade() {
		const { dim, night } = this.mood;
		if (dim === this.shown.dim && night === this.shown.night) return;
		this.shown = { dim, night };
		const { daylight, lights } = this;
		this.sky.uniforms.uDim.value = dim * 0.55;
		this.sky.uniforms.uNight.value = night;
		this.clouds?.shade(dim, night);
		lights.ambient.intensity = daylight.ambient * (1 - 0.22 * dim) * (1 - 0.65 * night);
		lights.ambient.color.copy(daylight.sky).lerp(MOON, night * 0.6);
		lights.sun.intensity = daylight.sun * (1 - 0.45 * dim) * (1 - 0.9 * night);
		// The particles and the water share this colour.
		this.fog
			.copy(daylight.fog)
			.lerp(STORM_FOG, dim * 0.3)
			.lerp(NIGHT_FOG, night * 0.85);
		(this.scene.fog as THREE.Fog).color.copy(this.fog);
		this.particles.material.uniforms.uNight.value = night;
		for (const material of this.unlit)
			material.color.setScalar(1 - 0.12 * dim).lerp(NIGHT_TINT, night * 0.9);
		if (daylight.water)
			this.waterUniforms()!
				.uColour.value.copy(daylight.water)
				.multiplyScalar(1 - 0.12 * dim)
				.lerp(NIGHT_WATER, night * 0.85);
		for (const critter of this.critters) this.light(critter);
	}

	/** Lights a creature as the world is lit now, by day, under clouds, or by moonlight. */
	private light(critter: Critter) {
		const u = critter.material.uniforms;
		const { light } = this.world.scene;
		const { dim, night } = this.shown;
		u.uAmbient.value
			.set(light.ambient)
			.multiplyScalar(0.75 * (1 - 0.15 * dim))
			.lerp(MOON_AMBIENT, night * 0.75);
		u.uSunColour.value.set(light.colour).multiplyScalar((1 - 0.35 * dim) * (1 - 0.8 * night));
		u.uFog.value.copy(this.fog);
	}

	// Host: what the happenings ask of the world.
	screen() {
		const rect = this.renderer.domElement.getBoundingClientRect();
		return { width: rect.width, height: rect.height };
	}

	shapeOf(species: string) {
		return this.shapes.get(species);
	}

	/** Plays a sound, if a grown-up left the sounds on; a sound that fails is silence. */
	hear(sound: () => void) {
		if (!this.sound) return;
		try {
			sound();
		} catch {
			// Silence is fine.
		}
	}

	private make(
		species: LandSpecies,
		texture: THREE.Texture,
		options: { demo?: boolean; seed?: number; name?: THREE.Sprite }
	) {
		const critter = new Critter(species, this.shapes.get(species.id)!, texture, options);
		critter.resize(this.size, true);
		critter.material.uniforms.uSun.value.set(...this.world.scene.light.sun).normalize();
		this.light(critter);
		return critter;
	}

	/** Half the width of the visible world at depth z. */
	halfWidth(z: number) {
		return (CAMERA_Z - z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * this.camera.aspect;
	}

	/** The point under a spot of the screen (px from the canvas' corner): on the ground, or at depth z. */
	worldAt(x: number, y: number, z = FOOD_Z) {
		const rect = this.renderer.domElement.getBoundingClientRect();
		const ndc = new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
		this.raycaster.setFromCamera(ndc, this.camera);
		const { origin, direction } = this.raycaster.ray;
		if (this.ground !== undefined && direction.y < 0) {
			const t = (this.ground + 0.1 - origin.y) / direction.y;
			const hit = origin.clone().addScaledVector(direction, t);
			if (hit.z > DEPTH[0] - 1 && hit.z < DEPTH[1] + 1.5) return hit;
		}
		const t = (z - origin.z) / direction.z;
		return origin.clone().addScaledVector(direction, t);
	}

	/** A new drawing from the paper: it flies out of a spot on the screen (the camera's porthole) and plays. */
	add(drawing: Drawing, from?: { x: number; y: number }) {
		const species = this.world.species.find((s) => s.id === drawing.species);
		const shape = species && this.shapes.get(species.id);
		if (!species || !shape) return false;
		const name = drawing.name ? nameSprite(drawing.name) : undefined;
		if (name) this.scene.add(name);
		const critter = this.make(species, toTexture(finish(drawing.picture, shape)), { name });
		const rect = this.renderer.domElement.getBoundingClientRect();
		const start = this.worldAt(from?.x ?? rect.width * 0.12, from?.y ?? rect.height * 0.85, 4);
		critter.enter(start);
		this.adopt(critter);
		this.drawings.set(critter, drawing);
		this.makeRoom();
		this.chime();
		return true;
	}

	/**
	 * A creature back in the world it was left in, there at once: where it was, facing the same way, a child's
	 * with its drawing and a sample with its colours. One that was still coming in goes somewhere in the world.
	 */
	private async bringBack(keepsake: Keepsake, random: () => number) {
		const species = this.world.species.find((s) => s.id === keepsake.species);
		const shape = species && this.shapes.get(species.id);
		if (!species || !shape) return;
		const { drawing, seed } = keepsake;
		let critter: Critter | undefined;
		if (drawing) {
			const name = drawing.name ? nameSprite(drawing.name) : undefined;
			if (name) this.scene.add(name);
			critter = this.make(species, toTexture(finish(drawing.picture, shape)), { name });
			this.drawings.set(critter, drawing);
		} else if (seed !== undefined) critter = await this.sample(species, seed);
		if (!critter) return;
		const z = DEPTH[0] + random() * (DEPTH[1] - DEPTH[0] - 1);
		const at = keepsake.at
			? new THREE.Vector3(...keepsake.at)
			: new THREE.Vector3((random() * 2 - 1) * this.halfWidth(z) * 0.85, (random() - 0.5) * 4, z);
		critter.place(at, this, keepsake.heading);
		this.adopt(critter);
	}

	/** Every creature in the world as it is, in the order they came, to bring the world back as it was later. */
	keepsakes(): Keepsake[] {
		return this.critters.flatMap((critter) => {
			if (critter.mode === 'leave') return [];
			const drawing = this.drawings.get(critter);
			const { seed } = critter.options;
			if (!drawing && seed === undefined) return [];
			return [
				{
					species: critter.species.id,
					at: critter.mode === 'enter' ? undefined : critter.position.toArray(),
					heading: critter.heading,
					drawing,
					seed
				}
			];
		});
	}

	private adopt(critter: Critter) {
		this.critters.push(critter);
		this.scene.add(critter.group, critter.shadow);
	}

	/** A child's drawing sends a sample creature away, if one is left, and the world makes room for it. */
	private makeRoom() {
		makingWay(this.critters)?.leave();
		this.keepRoom();
	}

	/** Makes every creature, and every one to come, as big as a grown-up chose: 1 as drawn. */
	sizeCreatures(size: number) {
		this.size = size;
		for (const critter of this.critters) critter.resize(size);
	}

	/**
	 * While the world holds more creatures than its room, the one that has been there longest goes home
	 * (src/lib/worlds/room.ts), one at a time. A child's creature says goodbye: hearts, and two falling notes.
	 */
	private keepRoom() {
		const leaving = goingHome(this.critters, this.time, this.room);
		if (!leaving) return;
		const goodbye = !leaving.options.demo;
		leaving.leave(goodbye);
		if (!goodbye) return;
		this.particles.burst(Kind.Heart, leaving.position, ['#ff6fb1', '#ff8fa3'], 8, {
			size: 0.32,
			speed: 1
		});
		this.hear(() => {
			const now = audio().currentTime;
			[4, 2].forEach((step, i) =>
				tone(pentatonic(step + 5), {
					instrument: 'xylophone',
					when: now + 0.9 + i * 0.18,
					gain: 0.08
				})
			);
		});
	}

	private chime() {
		this.hear(() => {
			const now = audio().currentTime;
			[0, 2, 4, 7].forEach((step, i) =>
				tone(pentatonic(step + 5), { instrument: 'bell', when: now + i * 0.11, gain: 0.12 })
			);
		});
	}

	// Field: what the creatures ask of the world.
	eat(food: Food) {
		food.eaten = true;
		this.particles.burst(Kind.Sparkle, food.position, ['#fff6b0', '#ffffff'], 4, {
			size: 0.25,
			life: 0.7
		});
		this.hear(() =>
			tone(pentatonic(8 + Math.floor(Math.random() * 5)), { instrument: 'xylophone', gain: 0.08 })
		);
	}

	played(critter: Critter, reaction: Reaction) {
		const at = critter.position;
		this.burst(at, reaction === 'grow' ? 26 : 12);
		if (reaction === 'glow')
			this.particles.burst(Kind.Sparkle, at, ['#fff6b0', '#9fe8ff'], 14, { size: 0.3 });
		if (reaction === 'spin' || reaction === 'wiggle')
			this.particles.burst(Kind.Heart, at, ['#ff6fb1', '#ff8fa3'], 6, { size: 0.32, speed: 1 });
		if (reaction === 'roar') this.shake = 0.6;
		const sound = PLAY_SOUNDS[reaction];
		if (sound) this.hear(sound);
	}

	tremble(amount: number) {
		this.shake = Math.max(this.shake, amount);
	}

	/** What bursts where something happens: snow, leaves, sparkles, a ring on the water, or dust. */
	burst(at: THREE.Vector3, count: number) {
		const { burst } = this.world.touch;
		const p = this.particles;
		if (burst === 'snow')
			p.burst(Kind.Puff, at, ['#ffffff', '#e8f4ff'], count, {
				size: 0.45,
				speed: 1.4,
				gravity: 0.8
			});
		if (burst === 'leaves')
			p.burst(Kind.Leaf, at, ['#e8a33d', '#d9552b', '#9bc53d'], count, {
				size: 0.35,
				gravity: 0.9
			});
		if (burst === 'sparkles')
			p.burst(Kind.Sparkle, at, ['#fff6b0', '#9fe8ff', '#ffb3f0'], count, { size: 0.3 });
		if (burst === 'dust')
			p.burst(Kind.Puff, at, ['#c8a879', '#a88a5f'], count, {
				size: 0.5,
				speed: 1.1,
				gravity: 0.4
			});
		if (burst === 'ripple') {
			p.ring(at);
			p.burst(Kind.Puff, at, ['#d8f3ff'], Math.ceil(count / 2), {
				size: 0.25,
				speed: 1.2,
				gravity: 2
			});
		}
	}

	dropFood(at: THREE.Vector3, count = 3) {
		const { food } = this.world.touch;
		const kind = FOOD_KINDS[food.look];
		for (let i = 0; i < count; i++) {
			this.food.push({
				position: at
					.clone()
					.add(
						new THREE.Vector3(
							(Math.random() - 0.5) * 0.6,
							Math.random() * 0.3,
							(Math.random() - 0.5) * 0.4
						)
					),
				velocity: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.6, 0),
				age: 0,
				eaten: false,
				landed: false,
				colour: new THREE.Color(food.colours[i % food.colours.length]),
				kind
			});
		}
		if (this.food.length > 60) this.food.splice(0, this.food.length - 60);
	}

	private seedDrift() {
		const drift = this.world.scene.drift;
		if (!drift) return;
		const look = DRIFTS[drift.kind];
		const butterflies = drift.kind === 'butterflies';
		for (let i = 0; i < drift.count; i++) {
			const z = butterflies ? -6 + Math.random() * 10 : -12 + Math.random() * 15;
			// Butterflies keep low, over the grass.
			const [low, high] = butterflies ? [GROUND + 0.5, GROUND + 3] : this.airBand();
			const position = new THREE.Vector3(
				(Math.random() * 2 - 1) * this.halfWidth(z),
				low + Math.random() * (high - low),
				z
			);
			this.particles.add(look.kind, position, drift.colours[i % drift.colours.length], {
				ambient: true,
				size: look.size(),
				velocity: new THREE.Vector3(0, look.fall, 0),
				drag: 0,
				sway: look.sway
			});
		}
	}

	/** The heights the air's small things fill: above the ground, or all of space's screen. */
	private airBand(): [number, number] {
		return this.ground === undefined ? [-7, 7] : [GROUND - 0.2, 7];
	}

	/** Air that left the screen comes back: snow and leaves at the top, embers at the bottom, the rest across. */
	private keepDrift() {
		const [low, high] = this.airBand();
		for (const p of this.particles.ambient()) {
			const half = this.halfWidth(p.position.z) + 1;
			if (p.position.y < low) p.position.y = high - Math.random() * 0.5;
			if (p.position.y > high + 0.5) p.position.y = low;
			if (p.position.x > half) p.position.x = -half;
			if (p.position.x < -half) p.position.x = half;
		}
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
			this.critters.filter((c) => c.mode === 'live').map((c) => c.mesh),
			false
		);
		const hit = hits[0];
		return hit
			? { critter: this.critters.find((c) => c.mesh === hit.object)!, point: hit.point }
			: undefined;
	}

	private down = (event: PointerEvent) => {
		if (!this.ready) return;
		wake();
		this.renderer.domElement.setPointerCapture?.(event.pointerId);
		const { x, y } = this.local(event);
		const hit = this.pick(x, y);
		const world = this.worldAt(x, y);
		const finger: Finger = {
			mode: 'tap',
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
			hit.critter.react(hit.point, this);
		} else if (
			// A happening going by (the sleigh) first, then what the children made together, then the volcano.
			this.happenings.touch(x, y, false) ||
			this.together.touch(x, y) ||
			this.happenings.touch(x, y)
		) {
			finger.mode = 'creature';
		} else {
			this.dropFood(world);
			this.burst(world, 6);
			this.hear(pop);
		}
		this.fingers.set(event.pointerId, finger);
	};

	private move = (event: PointerEvent) => {
		const finger = this.fingers.get(event.pointerId);
		if (!finger || finger.mode === 'creature') return;
		const { x, y } = this.local(event);
		const world = this.worldAt(x, y);
		if (finger.mode === 'tap' && Math.hypot(x - finger.startX, y - finger.startY) > TAP_MOVE)
			finger.mode = 'drag';
		if (finger.mode === 'drag') {
			const delta = world.clone().sub(finger.world);
			const force = delta.clone().multiplyScalar(6).clampLength(0, 4);
			for (const critter of this.critters) {
				const d = critter.position.distanceTo(world);
				if (d < 2.6 && critter.mode === 'live') critter.nudge(force, 1 - d / 2.6);
			}
			this.particles.wind.x = THREE.MathUtils.clamp(this.particles.wind.x + delta.x * 1.5, -4, 4);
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

	private resize() {
		const width = Math.max(1, this.host.clientWidth);
		const height = Math.max(1, this.host.clientHeight);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		// A big (4K) board needs no more than about 2560 pixels across: no one can see the difference, and weaker
		// graphics couldn't keep up.
		const ratio = Math.min(this.pixelRatio, 2560 / width);
		this.renderer.setPixelRatio(ratio);
		this.renderer.setSize(width, height, false);
		const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
		this.particles.setScale((height * ratio) / (2 * tanHalf));
		const { uniforms } = this.sky;
		uniforms.uAspect.value = this.camera.aspect;
		uniforms.uPixels.value = height * ratio;
		// Where the horizon is on the screen: far ahead, at the camera's height.
		this.camera.updateMatrixWorld();
		uniforms.uHorizonY.value =
			this.ground === undefined
				? -1
				: new THREE.Vector3(0, this.camera.position.y, -1000).project(this.camera).y;
	}

	/** Lowers the resolution when the board can't keep up, and raises it again when it can. */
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

	/** One step of the world (also for checks without drawing). */
	step(dt: number) {
		this.time += dt;
		if (this.waterMesh)
			(this.waterMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = this.time;
		for (const finger of this.fingers.values()) {
			finger.time += dt;
			if (finger.mode === 'tap' && finger.time > finger.nextDrop && finger.dropped < 8) {
				finger.nextDrop += 0.3;
				finger.dropped++;
				this.dropFood(finger.world, 1);
			}
		}
		const floor = this.ground;
		for (const pellet of this.food) {
			pellet.age += dt;
			if (floor === undefined) {
				// In space, food floats and slowly stops.
				pellet.velocity.multiplyScalar(Math.exp(-dt * 1.5));
				pellet.position.addScaledVector(pellet.velocity, dt * 0.4);
				pellet.landed = true;
			} else if (!pellet.landed) {
				pellet.velocity.y -= 5 * dt;
				pellet.position.addScaledVector(pellet.velocity, dt);
				if (pellet.position.y <= floor + 0.12) {
					pellet.position.y = floor + 0.12;
					pellet.landed = true;
				}
			}
		}
		for (let i = this.food.length - 1; i >= 0; i--)
			if (this.food[i].eaten || this.food[i].age > 15) this.food.splice(i, 1);
		for (const critter of this.critters) critter.update(dt, this);
		this.roomClock -= dt;
		if (this.roomClock <= 0) {
			this.roomClock = 0.5;
			this.keepRoom();
		}
		for (let i = this.critters.length - 1; i >= 0; i--) {
			if (!this.critters[i].dead) continue;
			this.drawings.delete(this.critters[i]);
			this.critters[i].dispose();
			this.critters.splice(i, 1);
		}
		this.happenings.update(dt);
		this.together.update(dt);
		this.shade();
		const wind = this.particles.wind.x;
		this.particles.wind.multiplyScalar(Math.exp(-dt * 0.8));
		this.particles.update(dt, this.time, this.food);
		this.keepDrift();
		this.sky.uniforms.uTime.value = this.time;
		this.clouds?.update(dt, wind);
		stir(this.props, this.time, wind);
		// A roar shakes the world for a moment.
		this.shake = Math.max(0, this.shake - dt);
		this.scenery.position.set(
			Math.sin(this.time * 70) * 0.06 * this.shake,
			Math.cos(this.time * 55) * 0.04 * this.shake,
			0
		);
	}

	dispose() {
		this.disposed = true;
		cancelAnimationFrame(this.frame);
		this.resizeObserver.disconnect();
		// A storm's wind or a choir still sounding ends with its world.
		silence();
		this.happenings.dispose();
		this.together.dispose();
		this.clouds?.dispose();
		for (const critter of this.critters) critter.dispose();
		for (const shape of this.shapes.values()) shape.geometry.dispose();
		this.particles.dispose();
		this.scene.traverse((object) => {
			if (object instanceof THREE.Mesh) {
				object.geometry.dispose();
				const material = object.material as THREE.Material | THREE.Material[];
				for (const m of Array.isArray(material) ? material : [material]) m.dispose();
			}
		});
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
