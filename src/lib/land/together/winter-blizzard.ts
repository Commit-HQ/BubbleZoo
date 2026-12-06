// A blizzard (mećava), when the whole group drags across the board. As the children drag, the snow that's always
// falling thickens and starts to blow sideways, the way they drag; the sky greys, the pines bend, and a soft wind
// rises; behind each dragging finger a little swirl of snow blows up. When they're enough, a cosy blizzard blows
// for about twenty seconds: thick snow streaming sideways in gusts, a soft howl of wind, the creatures huddling
// together and shivering a little, the owl buffeted in the air. Snow piles up into drifts along the bottom of the
// screen and against the trees, and when the blizzard has blown over and the sun is back, the drifts glint, stay
// a while, and slowly melt away (winter-drifts.ts). It's thick, never a whiteout: the creatures stay in view.

import * as THREE from 'three';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Critter } from '../critter.ts';
import { between, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { Drifts } from './winter-drifts.ts';
import { breeze, howl } from './winter-sounds.ts';

const MOOD = 'winter-blizzard';

/** The burst: seconds to rise to its full, until it starts to calm, until it's calm, and until it's over. */
const RISE = 2.5;
const CALMING = 15;
const CALM = 20;
const LENGTH = 21;

/** How thick the blizzard gets while the group gathers it, as a share of the burst's: a promise of it. */
const GATHERED = 0.6;
/** How grey the sky gets while it gathers, and in the blizzard. */
const GATHER_DIM = 0.5;
const STORM_DIM = 0.8;
/** The wind it blows, as a finger's drag does (about −4 to 4): while it gathers, and in the blizzard. */
const GATHER_WIND = 2.4;
const STORM_WIND = 3.1;
/** How much it gusts in the blizzard, on top. */
const GUSTS = 0.8;
/** Flakes a second at its thickest, besides the snow that always falls, and how long one lives at most. */
const FLAKES = 130;
const FLAKE_LIFE = 3;
/** How the drifts grow: seconds of a full blizzard to pile up all they'll hold. */
const PILE = 10;
/** The creatures: how hard they're drawn together, how near is near enough, and their shivers. */
const HUDDLE = 1.1;
const CLOSE = 2.4;
const SHIVER = { size: 0.055, speed: 44, length: 0.8, every: [2.5, 5] as const };
/** How fast a creature's push fades by itself, a share a second (critter.ts), which a shiver makes up for. */
const PUSH_FADE = 1.8;
/** How hard a flyer is blown about by the gusts. */
const BUFFET = 1.4;
/** Flakes in the swirl that blows up behind a dragging finger. */
const SWIRL = 6;
/** The least time between two swirls, in seconds, so a whole group dragging doesn't flood the snow. */
const SWIRL_EVERY = 0.06;
/** A soft rush of wind now and then while it gathers, above this level, every this many seconds. */
const BREEZE = { from: 0.4, every: 4.5 };

// Snow streaming across the screen, drawn over the whole of it in one go: three layers of flakes drawn out by
// their speed, the nearest biggest and fastest, all flying the wind's way and falling a little, and a thin,
// drifting haze of snow. Only as thick as `uStrength`; at its thickest the creatures still show through.

const streaksVertex = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const streaksFragment = /* glsl */ `
uniform float uTime;
uniform float uStrength;
uniform float uWay;
uniform float uAspect;
uniform float uGrey;
varying vec2 vUv;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
		mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
		f.y
	);
}

// One layer of flakes: one in some cells of a grid that moves with the wind, drawn out along its way.
float flakes(vec2 p, float cells, float speed, float stretch, float size, float chance, float seed) {
	vec2 q = p * cells + vec2(-uTime * speed, uTime * speed * 0.2) * cells;
	vec2 cell = floor(q);
	float h = hash(cell + seed);
	if (h > chance) return 0.0;
	vec2 centre = vec2(hash(cell + seed + 3.1), hash(cell + seed + 5.7)) * 0.6 + 0.2;
	vec2 d = fract(q) - centre;
	d = vec2(d.x * 0.98 + d.y * 0.2, d.y * 0.98 - d.x * 0.2);
	d.x /= stretch;
	return smoothstep(size, size * 0.3, length(d)) * (0.55 + 0.45 * hash(cell + seed + 8.3));
}

void main() {
	// In screen heights, x the way the wind blows.
	vec2 p = vec2((vUv.x - 0.5) * uAspect * uWay, vUv.y - 0.5);
	float snow = flakes(p, 30.0, 0.7, 2.5, 0.12, 0.5, 1.0) * 0.55
		+ flakes(p, 16.0, 1.1, 3.5, 0.1, 0.4, 7.0) * 0.8
		+ flakes(p, 8.0, 1.7, 4.5, 0.07, 0.3, 13.0);
	float haze = noise(p * vec2(2.2, 3.5) - vec2(uTime * 0.8, -uTime * 0.12)) * 0.6
		+ noise(p * vec2(5.0, 7.0) - vec2(uTime * 1.6, -uTime * 0.3)) * 0.4;
	haze = smoothstep(0.3, 0.95, haze);
	float alpha = uStrength * (snow * 0.9 + haze * 0.2 + 0.05);
	vec3 colour = mix(vec3(1.0), vec3(0.86, 0.9, 0.95), haze * (1.0 - snow) * 0.6) * (1.0 - uGrey * 0.12);
	gl_FragColor = vec4(colour, clamp(alpha, 0.0, 0.85));
	#include <colorspace_fragment>
}
`;

/** The streaming snow over the screen, kept while the world is open and only in the scene while it shows. */
class Streaks {
	readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

	constructor(private readonly host: Host) {
		this.mesh = new THREE.Mesh(
			new THREE.PlaneGeometry(2, 2),
			new THREE.ShaderMaterial({
				vertexShader: streaksVertex,
				fragmentShader: streaksFragment,
				uniforms: {
					uTime: { value: 0 },
					uStrength: { value: 0 },
					uWay: { value: 1 },
					uAspect: { value: 1 },
					uGrey: { value: 0 }
				},
				transparent: true,
				depthTest: false,
				depthWrite: false
			})
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 10;
	}

	show(dt: number, strength: number, way: number) {
		const { mesh, host } = this;
		const on = strength > 0.005;
		if (on && !mesh.parent) host.scene.add(mesh);
		if (!on && mesh.parent) mesh.removeFromParent();
		if (!on) return;
		const u = mesh.material.uniforms;
		const { width, height } = host.screen();
		u.uTime.value += dt * (0.4 + 0.6 * strength);
		u.uStrength.value = strength;
		u.uWay.value = way;
		u.uAspect.value = width / Math.max(1, height);
		u.uGrey.value = host.mood.dim;
	}

	dispose() {
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.removeFromParent();
	}
}

export class Blizzard implements Gathering {
	/** The way the wind blows, −1 left or 1 right: the way the children drag most. */
	private way = 1;
	/** The wind, smoothed over a second or two, to tell the way from. */
	private lean = 0;
	private readonly streaks: Streaks;
	private drifts: Drifts | undefined;
	/** Whether it darkens the world now, so it lets go once when it stops. */
	private dimming = false;
	private time = 0;
	/** How thick the blizzard is now, and was when it burst, to grow on from there. */
	private thick = 0;
	private from = 0;
	private flakes = 0;
	private breeze = 0;
	/** When the last swirl blew up behind a finger, in the world's seconds. */
	private swirled = -1;
	private startles: { at: number; critter: Critter }[] = [];
	private shivers = new WeakMap<Critter, number>();

	constructor(private readonly host: Host) {
		this.streaks = new Streaks(host);
	}

	gather(dt: number, level: number) {
		if (this.drifts && !this.drifts.update(dt)) {
			this.drifts.dispose();
			this.drifts = undefined;
		}
		if (level <= 0) {
			this.thick = 0;
			if (this.dimming) this.still();
			return;
		}
		this.steer(dt);
		const { particles } = this.host;
		// The wind rises the way they drag, as far as the level, never against a stronger drag.
		const wind = this.way * GATHER_WIND * level;
		if (this.way * particles.wind.x < Math.abs(wind))
			particles.wind.x += (wind - particles.wind.x) * Math.min(1, dt * 1.5);
		this.breeze -= dt;
		if (level > BREEZE.from && this.breeze <= 0) {
			this.breeze = BREEZE.every * between(0.8, 1.2);
			this.host.hear(() => breeze(0.01 + 0.02 * level));
		}
		this.blow(dt, GATHERED * level, GATHER_DIM * level);
	}

	/** A finger dragging: a little swirl of snow blows up behind it, a few a second at most however many drag. */
	touched(x: number, y: number) {
		if (this.host.time - this.swirled < SWIRL_EVERY) return;
		this.swirled = this.host.time;
		const at = this.host.worldAt(x, y);
		at.y = Math.max(at.y, GROUND + 0.15);
		for (let i = 0; i < SWIRL; i++)
			this.host.particles.add(Kind.Snow, at, '#ffffff', {
				velocity: new THREE.Vector3(
					this.way * between(1.5, 4),
					between(1.5, 3.5),
					between(-0.5, 0.5)
				),
				size: between(0.18, 0.3),
				life: between(1.3, 1.9),
				drag: 0.9,
				gravity: 1.4,
				sway: 0.8
			});
	}

	burst() {
		this.time = 0;
		this.from = this.thick;
		this.shivers = new WeakMap();
		this.drifts ??= new Drifts(this.host, this.way);
		this.host.hear(() => howl(LENGTH - 1, 0.05));
		// A few creatures jump, surprised, as the blizzard comes.
		const live = this.host.critters.filter((c) => c.mode === 'live');
		this.startles = live
			.sort(() => Math.random() - 0.5)
			.slice(0, 3)
			.map((critter, i) => ({ at: 0.3 + i * 0.5 + between(0, 0.3), critter }));
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time;
		const storm =
			(this.from + (1 - this.from) * smooth(t / RISE)) *
			(1 - smooth((t - CALMING) / (CALM - CALMING)));
		const { particles } = this.host;
		// Gusts: the wind swells and drops again, its way all the while.
		const gust = 0.5 + 0.5 * Math.sin(t * 1.3) * Math.sin(t * 0.47 + 1);
		const wind = this.way * (STORM_WIND + GUSTS * gust) * storm;
		particles.wind.x += (wind - particles.wind.x) * Math.min(1, dt * 2);
		this.blow(dt, storm, STORM_DIM * storm, gust);
		if (this.drifts) {
			this.drifts.pile((dt * storm * storm) / PILE);
			this.drifts.update(dt);
		}
		for (const startle of this.startles)
			if (t >= startle.at && startle.at >= 0) {
				startle.at = -1;
				startle.critter.startle();
			}
		this.huddle(dt, storm, gust);
		if (t < LENGTH) return true;
		this.still();
		return false;
	}

	/** Which way the children drag most, from the wind they make, so the snow blows their way. */
	private steer(dt: number) {
		this.lean += (this.host.particles.wind.x - this.lean) * Math.min(1, dt * 0.8);
		if (Math.abs(this.lean) > 0.4) this.way = Math.sign(this.lean);
	}

	/** The blizzard as thick as `storm` (0 to 1): grey sky, flakes blown along, and streaming snow over it all. */
	private blow(dt: number, storm: number, dim: number, gust = 0.5) {
		this.thick = storm;
		this.dimming = true;
		this.host.mood.set(MOOD, { dim });
		this.streaks.show(dt, Math.pow(storm, 1.5) * (0.85 + 0.3 * gust), this.way);
		const { particles } = this.host;
		this.flakes -= dt * FLAKES * storm * storm;
		while (this.flakes < 0) {
			this.flakes += 1;
			const z = between(-12, 5);
			const half = this.host.halfWidth(z) + 1;
			const speed = this.way * between(5, 9) * (0.3 + 0.7 * storm);
			const x = between(-half, half);
			particles.add(Kind.Snow, new THREE.Vector3(x, between(GROUND - 0.3, 7.5), z), '#ffffff', {
				velocity: new THREE.Vector3(speed, -between(0.5, 1.5), 0),
				size: between(0.12, 0.26),
				life: Math.max(0.6, Math.min(FLAKE_LIFE, (half - this.way * x) / Math.abs(speed))),
				drag: 0,
				sway: 0.5
			});
		}
	}

	/** The creatures draw together against the cold and shiver now and then; flyers are buffeted by the gusts. */
	private huddle(dt: number, storm: number, gust: number) {
		const walkers = this.host.critters.filter(
			(c) => c.mode === 'live' && c.way !== 'fly' && c.way !== 'float'
		);
		const middle = new THREE.Vector3();
		for (const critter of walkers) middle.add(critter.position);
		if (walkers.length) middle.divideScalar(walkers.length);
		const push = new THREE.Vector3();
		const t = this.time;
		for (const critter of this.host.critters) {
			if (critter.mode !== 'live') continue;
			if (critter.way === 'fly' || critter.way === 'float') {
				critter.nudge(push.set(this.way * BUFFET * storm * (0.4 + gust) * dt, 0, 0));
				continue;
			}
			push.copy(middle).sub(critter.position).setY(0);
			const distance = push.length();
			if (distance > CLOSE) critter.nudge(push.multiplyScalar((HUDDLE * storm * dt) / distance));
			// A shiver: a quick little shake from side to side, now and then.
			let next = this.shivers.get(critter);
			if (next === undefined) {
				next = t + between(0, SHIVER.every[1]);
				this.shivers.set(critter, next);
			}
			const into = t - next;
			if (into > SHIVER.length) this.shivers.set(critter, t + between(...SHIVER.every));
			if (into < 0 || into > SHIVER.length || storm < 0.3) continue;
			const { size, speed } = SHIVER;
			const w = speed * into;
			// Pushed so that it moves `size` each way and back, quickly.
			const shake =
				size *
				speed *
				(PUSH_FADE * Math.cos(w) - speed * Math.sin(w)) *
				Math.sin((Math.PI * into) / SHIVER.length);
			critter.nudge(push.set(shake * dt, 0, 0));
		}
	}

	/** Lets go of the world: the sky clears, the wind drops by itself, and the streaming snow goes. */
	private still() {
		this.dimming = false;
		this.host.mood.clear(MOOD);
		this.streaks.show(0, 0, this.way);
	}

	dispose() {
		this.still();
		this.streaks.dispose();
		this.drifts?.dispose();
		this.drifts = undefined;
	}
}
