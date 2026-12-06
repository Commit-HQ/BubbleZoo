// The glowing plankton the children make when they all tap the sea (together.ts). As they gather, every tap that
// counts leaves a little cloud of blue-green sparks where the finger landed, glowing a few seconds, and the sea
// grows dusky as the group gets nearer. When they're enough, night falls: the water goes deep blue, the sunlight
// and its net of light go out, the moon shines through the surface (ocean.ts) and the bits floating in the water
// glow. Every creature that moves leaves a trail of glowing plankton behind it, every finger does too, and sparks
// burst where a child touches; the jellyfish shine, and every creature's edge glows softly, so each child finds
// their own. Then the light comes back down from the surface, the plankton fades, and the sea is exactly as it
// was. About 25 seconds. The darkness is the water's own (water.ts), so everything in the sea darkens together.

import * as THREE from 'three';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Creature } from './creature.ts';
import type { Sea } from './together.ts';
import { Dots } from './together-dots.ts';
import { glint, morning, nightfall } from './together-sound.ts';
import { NIGHTFALL, screenHeight, water } from './water.ts';

/** How dark the sea grows as the group gathers, just before night falls: a dusk. */
const DUSK = 0.55;
/** The night's moments, in seconds: dark by then, daylight starts coming back, back down at the bottom, over. */
const DARK = 3;
const DAWN = 18.5;
const DAWN_LENGTH = 5.5;
const LENGTH = 25;
/** Daylight comes back from above the top of the screen to below its bottom (`screenHeight`). */
const DAWN_FROM = 11;
const DAWN_TO = -11;

/** The most sparks there are at once. */
const SPARKS = 900;
/** A tap's little cloud while the group gathers, and a touch's burst at night. */
const CLOUD = 18;
const BURST = 24;
/** A spark every so far a creature swims, or a finger moves, at night; further apart in a full sea. */
const TRAIL = 0.08;
const FINGER_TRAIL = 0.07;
/** Even a creature resting glows a little: so many sparks a second. */
const IDLE = 1.5;
/** At most one spark's bell every so many seconds, however many children tap at once. */
const GLINT = 0.12;

const COLOURS = ['#5dffd6', '#4de1ff', '#8affc8', '#3fc8ff'].map((hex) => new THREE.Color(hex));

const random = Math.random;
const between = (low: number, high: number) => low + random() * (high - low);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
	const t = clamp01(value);
	return t * t * (3 - 2 * t);
};

// A spark of plankton: a bright core in a soft halo, added to what's behind it, so it glows.
const sparkShader = {
	vertexShader: /* glsl */ `
		attribute float aSize;
		attribute float aAlpha;
		attribute vec3 aColour;
		uniform float uScale;
		varying float vAlpha;
		varying vec3 vColour;
		void main() {
			vec4 view = viewMatrix * modelMatrix * vec4(position, 1.0);
			vAlpha = aAlpha;
			vColour = aColour;
			gl_PointSize = aSize * uScale / max(0.5, -view.z);
			gl_Position = projectionMatrix * view;
		}`,
	fragmentShader: /* glsl */ `
		varying float vAlpha;
		varying vec3 vColour;
		void main() {
			float r = length(gl_PointCoord * 2.0 - 1.0);
			float core = smoothstep(0.32, 0.0, r);
			float halo = pow(smoothstep(1.0, 0.0, r), 2.0) * 0.55;
			float alpha = (core + halo) * vAlpha;
			if (alpha < 0.01) discard;
			gl_FragColor = vec4(mix(vColour, vec3(1.0), core * 0.7), alpha);
		}`
};

type Spark = {
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	age: number;
	life: number;
	size: number;
	colour: THREE.Color;
	twinkle: number;
};

const tmp = new THREE.Vector3();
const way = new THREE.Vector3();

export class Plankton implements Gathering {
	private readonly sparks: Spark[] = [];
	private dots: Dots | undefined;
	private material: THREE.ShaderMaterial | undefined;
	private bursting = false;
	private time = 0;
	private from = 0;
	private rang = -Infinity;
	private chimed = false;
	/** Where each creature and each finger was, to leave sparks along the way they went, and when it was seen. */
	private readonly trails = new Map<Creature | number, { at: THREE.Vector3; seen: number }>();
	private frame = 0;

	constructor(private readonly host: Sea) {}

	gather(dt: number, level: number) {
		// A night cut short (another burst began) ends here, at once.
		if (this.bursting) this.finish();
		water.uNight.value = level * DUSK;
		this.draw(dt);
	}

	/** A tap that counted: a little cloud of glowing plankton where it landed, and a bell. */
	touched(x: number, y: number) {
		this.cloud(this.host.worldAt(x, y), CLOUD, 0.3, between(3, 5));
		this.ring(0.035);
	}

	burst() {
		this.bursting = true;
		this.time = 0;
		this.from = water.uNight.value;
		this.chimed = false;
		this.trails.clear();
		this.host.hear(nightfall);
	}

	update(dt: number) {
		this.time += dt;
		const time = this.time;
		const fallen = smooth(time / DARK);
		const dawn = smooth((time - DAWN) / DAWN_LENGTH);
		water.uNight.value = this.from + (1 - this.from) * fallen;
		water.uDawn.value = time < DAWN ? NIGHTFALL : DAWN_FROM + (DAWN_TO - DAWN_FROM) * dawn;
		if (!this.chimed && time >= DAWN) {
			this.chimed = true;
			this.host.hear(morning);
		}
		// How much the plankton glows: as night falls, and less as the light comes back.
		const glowing = fallen * (1 - dawn);
		for (const creature of this.host.creatures)
			creature.shine =
				creature.species.id === 'jellyfish'
					? glowing * (0.75 + 0.25 * Math.sin(time * 2.4 + creature.id))
					: 0;
		if (glowing > 0.05) this.trail(dt);
		this.draw(dt);
		if (time < LENGTH) return true;
		this.finish();
		return false;
	}

	/** Sparks behind every creature that moves and every finger, and a burst where a finger comes down. */
	private trail(dt: number) {
		this.frame++;
		const spacing = TRAIL * Math.max(1, this.host.creatures.length / 12);
		for (const creature of this.host.creatures) {
			if (creature.dead) continue;
			const resting = random() < dt * IDLE;
			this.along(creature, creature.position, spacing, creature.radius, resting);
		}
		for (const { id, at } of this.host.fingertips()) {
			if (!this.trails.has(id)) {
				this.cloud(at, BURST, 0.9, between(2.5, 4));
				this.ring(0.05);
			}
			this.along(id, at, FINGER_TRAIL, 0, false);
		}
		// What's no longer there leaves no trail.
		for (const [key, trail] of this.trails) if (trail.seen !== this.frame) this.trails.delete(key);
	}

	/**
	 * Sparks every `spacing` along the way something went since the last frame, as far behind it as `behind`,
	 * where its body doesn't hide them; and one at its edge even if it hardly moved, when it glows `resting`.
	 */
	private along(
		key: Creature | number,
		at: THREE.Vector3,
		spacing: number,
		behind: number,
		resting: boolean
	) {
		const trail = this.trails.get(key);
		if (!trail) {
			this.trails.set(key, { at: at.clone(), seen: this.frame });
			return;
		}
		trail.seen = this.frame;
		if (resting) {
			const edge = new THREE.Vector3(random() - 0.5, random() - 0.5, 0).setLength(behind);
			this.spark(edge.add(at), 0.1, 0.1, between(1.5, 2.5));
		}
		const distance = trail.at.distanceTo(at);
		if (distance < spacing) return;
		way.copy(at).sub(trail.at).divideScalar(distance);
		for (let d = spacing; d <= distance; d += spacing) {
			tmp.lerpVectors(trail.at, at, d / distance).addScaledVector(way, -behind);
			for (let i = 0; i < 2; i++) this.spark(tmp, 0.12 + behind * 0.2, 0.15, between(2, 3.5));
		}
		trail.at.copy(at);
	}

	/** A cloud of `count` sparks about a point, flying out at up to `speed`, glowing for about `life` seconds. */
	private cloud(at: THREE.Vector3, count: number, speed: number, life: number) {
		for (let i = 0; i < count; i++) this.spark(at, 0.45, speed, life * between(0.7, 1.2));
	}

	/** One spark near a point; when there are as many as there can be, it takes the place of one of them. */
	private spark(at: THREE.Vector3, spread: number, speed: number, life: number) {
		const direction = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5);
		const spark = {
			position: at.clone().addScaledVector(direction, spread * 2),
			velocity: direction.normalize().multiplyScalar(speed * random()),
			age: 0,
			life,
			size: between(0.25, 0.45),
			colour: COLOURS[Math.floor(random() * COLOURS.length)],
			twinkle: random() * 50
		};
		if (this.sparks.length < SPARKS) this.sparks.push(spark);
		else this.sparks[Math.floor(random() * SPARKS)] = spark;
	}

	/** One spark's bell, but not too many at once. */
	private ring(gain: number) {
		if (this.host.time - this.rang < GLINT) return;
		this.rang = this.host.time;
		this.host.hear(() => glint(gain));
	}

	private draw(dt: number) {
		if (!this.sparks.length) {
			this.dots?.points.removeFromParent();
			return;
		}
		if (!this.dots) {
			this.material = new THREE.ShaderMaterial({
				...sparkShader,
				uniforms: { uScale: this.host.effects.material.uniforms.uScale },
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending
			});
			this.dots = new Dots(SPARKS, this.material);
		}
		if (!this.dots.points.parent) this.host.scene.add(this.dots.points);
		const dots = this.dots;
		const time = this.host.time;
		const camera = this.host.camera.position;
		const dawn = water.uDawn.value;
		dots.clear();
		let alive = 0;
		for (const spark of this.sparks) {
			spark.age += dt;
			if (spark.age >= spark.life) continue;
			this.sparks[alive++] = spark;
			spark.velocity.multiplyScalar(Math.exp(-dt * 1.2));
			spark.position.addScaledVector(spark.velocity, dt);
			spark.position.y += dt * 0.04;
			const k = spark.age / spark.life;
			// Where daylight has come back, the plankton can't be seen glowing any more.
			const day = smooth((screenHeight(spark.position, camera) - (dawn - 1.5)) / 3);
			const twinkle = 0.7 + 0.3 * Math.sin(time * 9 + spark.twinkle);
			const alpha = Math.min(1, spark.age * 8) * (1 - k * k) * twinkle * (1 - day);
			dots.add(spark.position, spark.size, 0, alpha, spark.colour);
		}
		this.sparks.length = alive;
		dots.commit();
	}

	/** The night is over: the sea's light as it was, and the jellyfish as they were. */
	private finish() {
		this.bursting = false;
		water.uNight.value = 0;
		water.uDawn.value = NIGHTFALL;
		for (const creature of this.host.creatures) creature.shine = 0;
		this.trails.clear();
		// By now daylight has come down past them all.
		this.sparks.length = 0;
	}

	dispose() {
		this.finish();
		this.sparks.length = 0;
		this.dots?.dispose();
		this.material?.dispose();
	}
}
