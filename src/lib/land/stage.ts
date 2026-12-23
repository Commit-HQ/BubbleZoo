// A land world on the whole screen of a smart board (src/lib/engine/board.ts), built from its plain description
// (src/lib/worlds): the scenery, the creatures, and what happens now and then. Touching the ground or the sky drops
// food (holding drops more), dragging makes a wind, touching a creature makes it play, and touching a comet, a
// sleigh or the volcano makes something happen. When the whole group drags, or taps, the world makes a storm or its
// wonder (together/).

import * as THREE from 'three';
import { Board } from '#lib/engine/board.ts';
import type { Origin } from '#lib/engine/inhabitant.ts';
import type { Shape } from '#lib/engine/mesh.ts';
import { aim } from '#lib/engine/view.ts';
import { between, clamp } from '#lib/maths.ts';
import { munch } from '#lib/media/sound.ts';
import { Together } from '#lib/worlds/together.ts';
import type { Drift, LandSpecies, LandWorld, Reaction, Touch } from '#lib/worlds/types.ts';
import { Critter, DEPTH, SOUNDS, type Light } from './critter.ts';
import { LandHappenings, type Host } from './happenings.ts';
import { Mood, type Shade } from './mood.ts';
import { FOOD_LIFE, HEARTS, Kind, Particles, type Morsel } from './particles.ts';
import {
	Clouds,
	GROUND,
	ground,
	hills,
	props,
	sky,
	stir,
	unlit,
	water,
	type Props,
	type Sky
} from './scenery.ts';
import { gatherings, quietly } from './together/index.ts';

/** How bright the lights are by day. */
const DAYLIGHT = 1.6;
// What the world turns towards as it gets dark (mood.ts): moonlight, a storm's and the night's fog, and its water.
const MOON = new THREE.Color('#7d8fd6');
const MOON_AMBIENT = new THREE.Color('#33406e');
const STORM_FOG = new THREE.Color('#8f99a6');
const NIGHT_FOG = new THREE.Color('#141b38');
const NIGHT_WATER = new THREE.Color('#122046');

/** How each look of food is drawn. */
const FOOD_KINDS = {
	pellet: Kind.Pellet,
	carrot: Kind.Carrot,
	leaf: Kind.Leaf,
	star: Kind.Sparkle
};

/**
 * How each kind of the air's small things looks and moves: its size, how fast it falls (or rises), its sway, and, if it
 * doesn't fill the air, how deep and how high it keeps.
 */
type DriftLook = {
	kind: Kind;
	size: () => number;
	fall: number;
	sway: number;
	depth?: [number, number];
	air?: [number, number];
};
const DRIFTS: Record<Drift['kind'], DriftLook> = {
	snow: { kind: Kind.Snow, size: () => between(0.14, 0.24), fall: -0.5, sway: 0.4 },
	leaves: { kind: Kind.Leaf, size: () => 0.3, fall: -0.4, sway: 0.4 },
	stars: { kind: Kind.Star, size: () => between(0.12, 0.24), fall: 0, sway: 0 },
	embers: { kind: Kind.Ember, size: () => 0.16, fall: 0.5, sway: 0 },
	// Butterflies keep low, over the grass.
	butterflies: {
		kind: Kind.Butterfly,
		size: () => between(0.42, 0.58),
		fall: 0,
		sway: 0.9,
		depth: [-6, 4],
		air: [GROUND + 0.5, GROUND + 3]
	}
};

/** What each world bursts with where something happens; on the water, a ring too. */
const BURSTS: Record<
	Touch['burst'],
	{ kind: Kind; colours: string[]; size: number; speed?: number; gravity?: number }
> = {
	snow: { kind: Kind.Puff, colours: ['#ffffff', '#e8f4ff'], size: 0.45, speed: 1.4, gravity: 0.8 },
	leaves: { kind: Kind.Leaf, colours: ['#e8a33d', '#d9552b', '#9bc53d'], size: 0.35, gravity: 0.9 },
	sparkles: { kind: Kind.Sparkle, colours: ['#fff6b0', '#9fe8ff', '#ffb3f0'], size: 0.3 },
	ripple: { kind: Kind.Puff, colours: ['#d8f3ff'], size: 0.25, speed: 1.2, gravity: 2 },
	dust: { kind: Kind.Puff, colours: ['#c8a879', '#a88a5f'], size: 0.5, speed: 1.1, gravity: 0.4 }
};

export class Stage extends Board<LandSpecies, Critter, Morsel> implements Host {
	readonly particles: Particles;
	readonly ground: number | undefined;
	readonly water: [number, number] | undefined;
	readonly sky: Sky;
	readonly clouds: Clouds | undefined;
	readonly props: Props;
	/** How dark the world is, grey under clouds or night, and its rainbow. */
	readonly mood = new Mood();
	readonly together: Together;
	protected readonly happenings: LandHappenings;
	/** What makes the children's storm and wonder in this world, which loads while the world opens. */
	private readonly maker: ReturnType<typeof gatherings>;
	/** How dark the world last showed itself, to show it again only when it changes. */
	private shown: Shade = {};
	/** What lights the scenery: the light all around, and the sun. */
	private readonly ambient: THREE.HemisphereLight;
	private readonly sun: THREE.DirectionalLight;
	/** What lights the creatures. */
	private readonly light: Light;
	/** The colour far things fade into, which the water, the air and the creatures share. */
	private readonly fog: THREE.Fog;
	private readonly hills: ReturnType<typeof hills>;
	private readonly pond: ReturnType<typeof water> | undefined;
	private readonly scenery = new THREE.Group();
	private shake = 0;

	constructor(
		host: HTMLElement,
		readonly world: LandWorld
	) {
		const { species, scene: config } = world;
		super(host, {
			species,
			samples: species.map(({ id }) => id),
			depth: DEPTH,
			height: 2,
			eye: config.ground ? 1 : 0,
			looks: config.ground ? -0.8 : 0,
			far: 160,
			food: { most: 60, life: FOOD_LIFE }
		});
		this.maker = gatherings(world.id);
		this.ground = config.ground ? GROUND : undefined;
		this.water = config.water && [config.water.from, config.water.to];
		this.fog = new THREE.Fog(config.fog, 18, 60);
		this.scene.fog = this.fog;
		this.sky = sky(config.sky, Boolean(config.ground));
		this.scene.add(this.sky.mesh);
		this.ambient = new THREE.HemisphereLight(config.light.ambient, config.ground?.far ?? '#202040');
		this.sun = new THREE.DirectionalLight(config.light.colour);
		this.sun.position.set(...config.light.sun);
		this.scene.add(this.ambient, this.sun);
		this.light = {
			uSun: { value: new THREE.Vector3(...config.light.sun).normalize() },
			uSunColour: { value: new THREE.Color() },
			uAmbient: { value: new THREE.Color() },
			uFog: { value: this.fog.color }
		};

		if (config.ground) this.scenery.add(ground(config.ground));
		this.hills = hills(config.hills);
		for (const hill of this.hills) this.scenery.add(hill);
		this.pond = config.water && water(config.water, this.fog.color);
		if (this.pond) this.scenery.add(this.pond);
		this.props = props(config, this);
		this.scenery.add(this.props.group);
		this.scene.add(this.scenery);
		this.clouds = config.sky.clouds
			? new Clouds(config.sky.clouds, (z) => this.halfWidth(z))
			: undefined;
		if (this.clouds) this.scene.add(this.clouds.group);
		this.happenings = new LandHappenings(this, config.happenings ?? []);

		this.particles = new Particles(this.fog.color, 18, 50);
		this.scene.add(this.particles.points);
		this.seedDrift();
		this.shade();
		// Quiet until the world's own gatherings have loaded (prepare).
		this.together = new Together(quietly(), (seconds) => this.happenings.hush(seconds));
	}

	protected override async prepare() {
		const make = await this.maker;
		if (!this.disposed) this.together.gatherings = make(this);
	}

	protected make(species: LandSpecies, shape: Shape, texture: THREE.Texture, origin: Origin) {
		return new Critter(this, species, shape, texture, this.light, origin);
	}

	/**
	 * Shows the mood (mood.ts): its rainbow, and, when it got darker or lighter, the sky greys or goes dark with stars,
	 * the clouds grey and darken, the lights turn to moonlight, the fog, the hills and the water darken, and so do the
	 * creatures and whatever in the air doesn't shine by itself.
	 */
	private shade() {
		const { dim, night, bow } = this.mood;
		const { uniforms } = this.sky;
		uniforms.uRainbow.value.w = bow;
		if (dim === this.shown.dim && night === this.shown.night) return;
		this.shown = { dim, night };
		uniforms.uDim.value = dim * 0.55;
		uniforms.uNight.value = night;
		this.clouds?.shade(dim, night);
		this.particles.material.uniforms.uNight.value = night;
		for (const { material } of this.hills) unlit(material.color, this.mood);
		const { light, fog, water } = this.world.scene;
		this.ambient.intensity = DAYLIGHT * (1 - 0.22 * dim) * (1 - 0.65 * night);
		this.ambient.color.set(light.ambient).lerp(MOON, night * 0.6);
		this.sun.intensity = DAYLIGHT * (1 - 0.45 * dim) * (1 - 0.9 * night);
		// The creatures are lit by a sum of their own (critter.ts).
		this.light.uAmbient.value
			.set(light.ambient)
			.multiplyScalar(0.75 * (1 - 0.15 * dim))
			.lerp(MOON_AMBIENT, night * 0.75);
		this.light.uSunColour.value
			.set(light.colour)
			.multiplyScalar((1 - 0.35 * dim) * (1 - 0.8 * night));
		this.fog.color
			.set(fog)
			.lerp(STORM_FOG, dim * 0.3)
			.lerp(NIGHT_FOG, night * 0.85);
		if (this.pond && water)
			this.pond.material.uniforms.uColour.value
				.set(water.colour)
				.multiplyScalar(1 - 0.12 * dim)
				.lerp(NIGHT_WATER, night * 0.85);
	}

	shapeOf(species: string) {
		return this.shapes.get(species);
	}

	/** The point of the ground under a spot of the screen, unless it's off where the creatures go. */
	groundAt(x: number, y: number) {
		if (this.ground === undefined) return undefined;
		const { origin, direction } = aim(this, x, y).ray;
		if (direction.y >= 0) return undefined;
		const t = (this.ground + 0.1 - origin.y) / direction.y;
		const hit = origin.clone().addScaledVector(direction, t);
		return hit.z > DEPTH[0] - 1 && hit.z < DEPTH[1] + 1.5 ? hit : undefined;
	}

	/** The point under a spot of the screen: on the ground, or at depth z. */
	override worldAt(x: number, y: number, z?: number) {
		return this.groundAt(x, y) ?? super.worldAt(x, y, z);
	}

	// Field: what the creatures ask of the world.
	eat(food: Morsel) {
		food.eaten = true;
		this.particles.burst(Kind.Sparkle, food.position, ['#fff6b0', '#ffffff'], 4, {
			size: 0.25,
			life: 0.7
		});
		this.hear(munch);
	}

	played(critter: Critter, reaction: Reaction) {
		const at = critter.position;
		this.burst(at, reaction === 'grow' ? 26 : 12);
		if (reaction === 'glow')
			this.particles.burst(Kind.Sparkle, at, ['#fff6b0', '#9fe8ff'], 14, { size: 0.3 });
		if (reaction === 'spin' || reaction === 'wiggle')
			this.particles.burst(Kind.Heart, at, HEARTS, 6, { size: 0.32, speed: 1 });
		if (reaction === 'roar') this.shake = 0.6;
		const sound = SOUNDS[reaction];
		if (sound) this.hear(sound);
	}

	tremble(amount: number) {
		this.shake = Math.max(this.shake, amount);
	}

	burst(at: THREE.Vector3, count: number) {
		const { burst } = this.world.touch;
		const { kind, colours, ...look } = BURSTS[burst];
		const ripple = burst === 'ripple';
		if (ripple) this.particles.ring(at);
		this.particles.burst(kind, at, colours, ripple ? Math.ceil(count / 2) : count, look);
	}

	protected morsel(at: THREE.Vector3, i: number): Morsel {
		const { colours, look } = this.world.touch.food;
		const spread = new THREE.Vector3(
			(Math.random() - 0.5) * 0.6,
			Math.random() * 0.3,
			(Math.random() - 0.5) * 0.4
		);
		return {
			position: at.clone().add(spread),
			velocity: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.6, 0),
			age: 0,
			eaten: false,
			landed: false,
			colour: new THREE.Color(colours[i % colours.length]),
			kind: FOOD_KINDS[look]
		};
	}

	private seedDrift() {
		const drift = this.world.scene.drift;
		if (!drift) return;
		const look = DRIFTS[drift.kind];
		const { depth = [-12, 3], air = this.airBand() } = look;
		for (let i = 0; i < drift.count; i++) {
			const z = between(...depth);
			const position = new THREE.Vector3(between(-1, 1) * this.halfWidth(z), between(...air), z);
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

	/** After whatever is on, a touch goes to the volcano. */
	protected override touch(x: number, y: number) {
		return super.touch(x, y) || this.happenings.touchVolcano(x, y);
	}

	protected splash(at: THREE.Vector3) {
		this.burst(at, 6);
	}

	/** A finger dragged across the world makes a wind. */
	protected dragged(_at: THREE.Vector3, by: THREE.Vector3) {
		const { wind } = this.particles;
		wind.x = clamp(wind.x + by.x * 1.5, -4, 4);
	}

	protected hearts(at: THREE.Vector3) {
		this.particles.burst(Kind.Heart, at, HEARTS, 8, { size: 0.32, speed: 1 });
	}

	protected resized(height: number, unit: number) {
		this.particles.setScale(unit);
		const { uniforms } = this.sky;
		uniforms.uAspect.value = this.camera.aspect;
		uniforms.uPixels.value = height;
		// Where the horizon is on the screen: far ahead, at the camera's height.
		this.camera.updateMatrixWorld();
		uniforms.uHorizonY.value =
			this.ground === undefined
				? -1
				: new THREE.Vector3(0, this.camera.position.y, -1000).project(this.camera).y;
	}

	/** Food falls to the ground; in space, it floats and slowly stops. */
	protected fall(food: Morsel, dt: number) {
		if (this.ground === undefined) {
			food.velocity.multiplyScalar(Math.exp(-dt * 1.5));
			food.position.addScaledVector(food.velocity, dt * 0.4);
			food.landed = true;
		} else if (!food.landed) {
			food.velocity.y -= 5 * dt;
			food.position.addScaledVector(food.velocity, dt);
			if (food.position.y <= this.ground + 0.12) {
				food.position.y = this.ground + 0.12;
				food.landed = true;
			}
		}
	}

	override step(dt: number) {
		super.step(dt);
		if (this.pond) this.pond.material.uniforms.uTime.value = this.time;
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

	override dispose() {
		this.clouds?.dispose();
		super.dispose();
	}
}
