// When the children all drag across the board, a dust storm comes over the valley. As they gather, dust curls
// up where their fingers go, swirls of it rise off the ground, little whirlwinds spin across the sand, the sky
// turns a hazy ochre-grey and the palms sway harder in the wind. When they're enough, warm brown clouds of dust
// roll across the screen for about a quarter of a minute, the palms bend hard and the creatures are blown along a
// little, never hidden for more than a moment. Then the wind drops, the dust settles, the creatures shake it off,
// and the wind has uncovered a big speckled egg in the sand, which hatches (dinosaurs-egg.ts).

import * as THREE from 'three';
import { gust } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Critter } from '../critter.ts';
import { between, onScreen, ramp, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND, type Swaying } from '../scenery.ts';
import { Egg } from './dinosaurs-egg.ts';
import { duststorm } from './dinosaurs-sounds.ts';

/** The name the dust darkens the world under (mood.ts). */
const MOOD = 'dinosaurs-dust';
/** How grey the world goes, as the group gathers at its most, and in the storm. */
const DIM = { gather: 0.35, storm: 0.6 };
/** The warm haze over the far valley: its colour, how thick as the group gathers and in the storm, and where. */
const HAZE = { colour: '#c99d62', gather: 0.4, storm: 0.62, z: -7.5 };
/** The wind as the group gathers, at its most, and in the storm (about −4 to 4, as a finger's). */
const WIND = { gather: 2.6, storm: 4 };
/** The whirlwinds: at which levels each comes, and how long one spins before it dies away, in seconds. */
const WHIRLWINDS = [0.3, 0.55, 0.8];
const WHIRL_LIFE = [6, 9];
/** Dust rising off the ground as the group gathers, a second, at its most. */
const SWIRLS = 45;

/** The storm: how long its wind blows, and when it rises, starts to drop and is gone, in seconds. */
const STORM = { rise: 2, drop: 12.5, calm: 16, settled: 17.5 };
/** How fast the dust's front comes across the screen at the start, in seconds. */
const FRONT = 1.6;
/** The dust clouds rolling across: how many behind the creatures and low in front, how deep, and how fast. */
// The back clouds roll behind the farthest creatures (critter.ts: DEPTH), so none is veiled for long.
const CLOUDS = { back: 14, front: 4, z: [-6.2, 3], speed: [6, 9] };
/** How much more the palms and ferns bend in the storm than in a finger's wind. */
const BEND = 1.5;
/** How hard the storm pushes the creatures along, walkers and flyers. */
const PUSH = { walk: 1.0, fly: 2.2 };
/** Dust specks streaking across and low puffs rolling along the ground, a second, at the storm's height. */
const SPECKS = 100;
const PUFFS = 16;
/** Where the egg is, how far in front, and the longest the storm and the egg after it take, in seconds. */
const EGG_Z = 0.5;
const LONGEST = 40;

const DUST = ['#c8a879', '#b08d5c', '#d9bf8f'];
const FORWARD = new THREE.Vector3(0, 0, 1);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

// The haze: a veil of warm dust over the far valley, behind the creatures, thickest just above the ground and
// fading at its foot, so it meets the sand without a line.
const hazeVertex = /* glsl */ `
varying float vY;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vY = world.y;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const hazeFragment = /* glsl */ `
uniform vec3 uColour;
uniform float uAlpha;
uniform float uGround;
varying float vY;
void main() {
	float a = smoothstep(uGround, uGround + 2.5, vY) * mix(1.0, 0.55, smoothstep(uGround + 3.0, uGround + 16.0, vY));
	gl_FragColor = vec4(uColour, a * uAlpha);
	#include <colorspace_fragment>
}
`;

function haze(host: Host) {
	const width = host.halfWidth(HAZE.z) * 2.4;
	const mesh = new THREE.Mesh(
		new THREE.PlaneGeometry(width, 24),
		new THREE.ShaderMaterial({
			vertexShader: hazeVertex,
			fragmentShader: hazeFragment,
			uniforms: {
				uColour: { value: new THREE.Color(HAZE.colour) },
				uAlpha: { value: 0 },
				uGround: { value: GROUND }
			},
			transparent: true,
			depthWrite: false
		})
	);
	mesh.position.set(0, GROUND - 1 + 12, HAZE.z);
	mesh.frustumCulled = false;
	return mesh;
}

/** A little whirlwind: a ribbon of dust spiralling up and out, paler on the side facing the children. */
function whirlwindShape() {
	const turns = 3.5;
	const steps = 72;
	const height = 2.6;
	const positions: number[] = [];
	const colours: number[] = [];
	const index: number[] = [];
	const dark = new THREE.Color('#946c42');
	const light = new THREE.Color('#ead4a8');
	const colour = new THREE.Color();
	for (let i = 0; i <= steps; i++) {
		const s = i / steps;
		const a = s * turns * Math.PI * 2;
		const r = 0.1 + 0.85 * s ** 1.3;
		const y = s * height;
		const w = 0.1 + 0.24 * s;
		colour.copy(dark).lerp(light, 0.5 + 0.5 * Math.cos(a));
		for (const side of [-0.5, 0.5]) {
			positions.push(r * Math.sin(a), y + side * w, r * Math.cos(a));
			colours.push(colour.r, colour.g, colour.b);
		}
		if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.setIndex(index);
	return geometry;
}

/**
 * A rolling cloud of dust: soft round puffs heaped on a flat bottom, pale on top and darker below, in white, so
 * each cloud takes its own brown.
 */
function cloudPicture() {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 128;
	const context = canvas.getContext('2d')!;
	const puff = (x: number, y: number, r: number) => {
		const gradient = context.createRadialGradient(x, y, 0, x, y, r);
		gradient.addColorStop(0, 'rgba(255,255,255,1)');
		gradient.addColorStop(0.6, 'rgba(255,255,255,0.95)');
		gradient.addColorStop(1, 'rgba(255,255,255,0)');
		context.fillStyle = gradient;
		context.beginPath();
		context.arc(x, y, r, 0, Math.PI * 2);
		context.fill();
	};
	for (const [x, y, r] of [
		[52, 92, 34],
		[92, 70, 44],
		[140, 60, 50],
		[186, 76, 40],
		[214, 96, 30],
		[120, 100, 36],
		[170, 102, 30],
		[76, 104, 26]
	])
		puff(x, y, r);
	context.globalCompositeOperation = 'source-atop';
	const below = context.createLinearGradient(0, 20, 0, 124);
	below.addColorStop(0, 'rgba(255,255,255,0)');
	below.addColorStop(1, 'rgba(150,130,110,1)');
	context.fillStyle = below;
	context.fillRect(0, 0, 256, 128);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

/** The browns the dust clouds come in. */
const CLOUD_COLOURS = ['#c0905e', '#b08352', '#cda06c', '#a3774c'].map((c) => new THREE.Color(c));

type Whirl = {
	mesh: THREE.Mesh;
	x: number;
	z: number;
	speed: number;
	age: number;
	life: number;
	grow: number;
};
type Cloud = {
	x: number;
	y: number;
	z: number;
	size: number;
	flip: number;
	speed: number;
	phase: number;
};

/** Makes the palms and ferns bend more in the wind than they do, and puts them back as they were. */
class Bend {
	private readonly kept = new Map<Swaying, number>();

	constructor(private readonly host: Host) {}

	/** `amount` times as much as they lean by themselves; 1 puts them back. */
	set(amount: number) {
		if (amount <= 1) return this.restore();
		for (const swaying of this.host.props.swaying) {
			if (!this.kept.has(swaying)) this.kept.set(swaying, swaying.lean);
			swaying.lean = this.kept.get(swaying)! * amount;
		}
	}

	restore() {
		for (const [swaying, lean] of this.kept) swaying.lean = lean;
		this.kept.clear();
	}
}

/** The storm itself, once the group made it: its clouds of dust, the egg it uncovers, and its clock. */
class Storm {
	readonly clouds: THREE.InstancedMesh[];
	private readonly list: Cloud[][] = [[], []];
	private readonly picture = cloudPicture();
	private readonly material = new THREE.MeshBasicMaterial({
		map: this.picture,
		transparent: true,
		depthWrite: false
	});
	readonly egg: Egg;
	time = 0;
	private specks = 0;
	private puffs = 0;
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();
	private readonly spot = new THREE.Vector3();
	private readonly size = new THREE.Vector3();
	private readonly startles: { at: number; critter: Critter }[] = [];
	private shaken = false;

	constructor(
		private readonly host: Host,
		readonly way: number
	) {
		// Two units wide and one high, its flat bottom at its origin.
		const geometry = new THREE.PlaneGeometry(2, 1).translate(0, 0.42, 0);
		this.clouds = [CLOUDS.back, CLOUDS.front].map((count, tier) => {
			const mesh = new THREE.InstancedMesh(geometry, this.material, count);
			mesh.position.z = CLOUDS.z[tier];
			mesh.frustumCulled = false;
			// Those in front come after the creatures' shadows.
			mesh.renderOrder = tier ? 1.5 : 0;
			for (let i = 0; i < count; i++) {
				this.list[tier].push(this.cloud(tier, i));
				mesh.setColorAt(i, pick(CLOUD_COLOURS));
			}
			host.scene.add(mesh);
			return mesh;
		});
		this.egg = this.lay();
		host.hear(() => duststorm(STORM.settled - 1, 0.07));
		host.hear(() => gust(3, 0.05));
	}

	/**
	 * A cloud coming in from the side the wind blows from, the `i`th of its row: the first ones come in close
	 * together, as a wall, and the rest one after another, so the dust keeps coming.
	 */
	private cloud(tier: number, i: number): Cloud {
		const z = tier ? between(-0.4, 0.6) : between(-2.3, 2);
		const size = tier ? between(1.4, 2) : between(2, 3.4);
		const half = this.host.halfWidth(CLOUDS.z[tier] + z);
		const high = !tier && i % 3 === 1;
		return {
			x:
				-this.way * (half + size * 1.2 + (i < 4 ? i * 1.2 : 4.8 + (i - 4) * 2.4) + between(0, 1.5)),
			// Rolling along the sand, a few higher up.
			y: GROUND + (high ? between(1.5, 4) : tier ? between(-0.5, -0.2) : between(-0.4, 0.5)),
			z,
			size,
			flip: Math.random() < 0.5 ? -1 : 1,
			speed: between(CLOUDS.speed[0], CLOUDS.speed[1]),
			phase: Math.random() * 10
		};
	}

	/**
	 * Where the egg goes: on the sand in front, where fewest creatures are on the screen, and clear of the
	 * camera's porthole in the corner; the baby waddles off to the nearer side.
	 */
	private lay() {
		const half = this.host.halfWidth(EGG_Z);
		const { width, height } = this.host.screen();
		let best = { x: half * 0.3, crowd: Infinity };
		for (const side of [-1, 1])
			for (const share of [0.2, 0.32, 0.45]) {
				const x = side * share * half;
				const at = onScreen(this.host, new THREE.Vector3(x, GROUND, EGG_Z));
				let crowd = at.x < width * 0.22 && at.y > height * 0.62 ? 10 : 0;
				for (const critter of this.host.critters) {
					const other = onScreen(this.host, critter.position);
					crowd += Math.exp(-(((other.x - at.x) / (width * 0.12)) ** 2));
				}
				crowd += Math.random() * 0.2;
				if (crowd < best.crowd) best = { x, crowd };
			}
		return new Egg(
			this.host,
			new THREE.Vector3(best.x, GROUND, EGG_Z),
			this.way,
			Math.sign(best.x) || 1
		);
	}

	/** How hard it blows now, from 0 to 1. */
	get strength() {
		return ramp(this.time, 0, STORM.rise, STORM.drop, STORM.calm);
	}

	/** How thick the dust in the air is: it settles a little after the wind drops. */
	get thick() {
		return ramp(this.time, 0, STORM.rise * 0.75, STORM.drop + 0.5, STORM.settled);
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time;
		const strength = this.strength;
		const { particles, critters } = this.host;
		const way = this.way;

		// The wind, and the creatures blown along in its gusts.
		if (strength > 0.01) {
			particles.wind.x += (way * WIND.storm * strength - particles.wind.x) * Math.min(1, dt * 3);
			for (const [i, critter] of critters.entries()) {
				if (critter.mode !== 'live') continue;
				const gusty = strength * (0.55 + 0.45 * Math.sin(t * 1.9 + i * 1.7));
				const air = critter.way === 'fly' || critter.way === 'float';
				critter.nudge(new THREE.Vector3(way * (air ? PUSH.fly : PUSH.walk) * gusty * dt, 0, 0));
			}
		}

		// As it drops, each creature gives itself a shake, and the dust flies off it.
		if (!this.shaken && t >= STORM.drop + 1.5) {
			this.shaken = true;
			for (const critter of critters) this.startles.push({ at: t + between(0, 1.6), critter });
		}
		for (let i = this.startles.length - 1; i >= 0; i--) {
			const { at, critter } = this.startles[i];
			if (at > t) continue;
			this.startles.splice(i, 1);
			if (critter.mode !== 'live' || critter.dead) continue;
			critter.startle();
			particles.burst(Kind.Puff, critter.position, DUST, 6, {
				size: 0.5,
				speed: 1.4,
				gravity: 0.5
			});
		}

		this.blow(dt);
		this.roll(dt);
		return this.egg.update(dt) || t < STORM.settled;
	}

	/** Dust specks streaking across, and low puffs rolling along the ground, behind the dust's front at first. */
	private blow(dt: number) {
		const strength = this.strength;
		const { particles } = this.host;
		const way = this.way;
		const front = (z: number) => {
			const half = this.host.halfWidth(z) + 2;
			return -way * half + way * 2 * half * smooth(this.time / FRONT);
		};
		const behind = (x: number, z: number) =>
			way > 0 ? Math.min(x, front(z)) : Math.max(x, front(z));
		this.specks -= dt * SPECKS * strength;
		while (this.specks < 0) {
			this.specks += 1;
			const z = between(-8, 3);
			const x = behind(between(-1, 1) * this.host.halfWidth(z), z);
			particles.add(Kind.Dust, this.spot.set(x, GROUND + between(0.1, 6), z), pick(DUST), {
				velocity: new THREE.Vector3(way * between(7, 11), between(-0.5, 0.5), 0),
				size: between(0.12, 0.3),
				life: 1.4,
				drag: 0
			});
		}
		this.puffs -= dt * PUFFS * strength;
		while (this.puffs < 0) {
			this.puffs += 1;
			const z = between(-6, 2.5);
			const x = behind(between(-1, 1) * this.host.halfWidth(z), z);
			particles.add(Kind.Puff, this.spot.set(x, GROUND + between(0.2, 1.2), z), pick(DUST), {
				velocity: new THREE.Vector3(way * between(4, 6), between(-0.1, 0.4), 0),
				size: between(0.9, 1.6),
				grow: 1,
				life: 2.2,
				drag: 0.2
			});
		}
	}

	/** The clouds roll across and come round again while the wind blows, and stop coming as it drops. */
	private roll(dt: number) {
		const strength = this.strength;
		this.material.opacity = 0.95 * smooth(this.thick * 1.6);
		for (const [tier, mesh] of this.clouds.entries()) {
			mesh.visible = this.material.opacity > 0.005;
			for (const [i, cloud] of this.list[tier].entries()) {
				const z = mesh.position.z + cloud.z;
				const half = this.host.halfWidth(z);
				cloud.x += this.way * cloud.speed * (0.45 + 0.55 * strength) * dt;
				if (this.way * cloud.x > half + cloud.size * 1.2 && this.time < STORM.drop) {
					Object.assign(cloud, this.cloud(tier, 0));
					cloud.x =
						-this.way *
						(this.host.halfWidth(CLOUDS.z[tier] + cloud.z) + cloud.size * 1.2 + between(0, 4));
				}
				// Rolling: it bobs, tips and swells a little as it goes.
				const roll = this.time * 2.2 + cloud.phase;
				this.spot.set(cloud.x, cloud.y + Math.abs(Math.sin(roll)) * 0.12 * cloud.size, cloud.z);
				this.turn.setFromAxisAngle(FORWARD, Math.sin(roll) * 0.05);
				const swell = 1 + Math.sin(roll * 1.3) * 0.05;
				this.size.set(cloud.size * swell * cloud.flip, cloud.size * swell, 1);
				mesh.setMatrixAt(i, this.matrix.compose(this.spot, this.turn, this.size));
			}
			mesh.instanceMatrix.needsUpdate = true;
		}
	}

	dispose() {
		this.egg.dispose();
		for (const mesh of this.clouds) mesh.removeFromParent();
		this.clouds[0].geometry.dispose();
		for (const mesh of this.clouds) mesh.dispose();
		this.material.dispose();
		this.picture.dispose();
	}
}

export class DustStorm implements Gathering {
	private level = 0;
	/** Whether the gathering has the world hazy now, so it's cleared however the gathering stops. */
	private dimmed = false;
	/** The way the wind blows, 1 to the right: the way the children dragged most. */
	private way = Math.random() < 0.5 ? -1 : 1;
	private veil: THREE.Mesh | undefined;
	private whirlShape: THREE.BufferGeometry | undefined;
	private readonly whirlPaint = new THREE.MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		opacity: 0.8,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	private readonly whirls: Whirl[] = [];
	private readonly bend: Bend;
	private storm: Storm | undefined;
	private swirls = 0;
	private sound = 0;
	private time = 0;

	constructor(private readonly host: Host) {
		this.bend = new Bend(host);
	}

	gather(dt: number, level: number) {
		this.level = level;
		// Nothing at all until the group starts, and once it has all died away.
		if (level <= 0 && !this.veil && !this.whirls.length) {
			if (this.dimmed) this.host.mood.clear(MOOD);
			this.dimmed = false;
			return;
		}
		this.time += dt;
		const { particles, mood } = this.host;
		if (Math.abs(particles.wind.x) > 0.4) this.way = Math.sign(particles.wind.x);

		// The wind rises with the group, the way they drag.
		const wind = this.way * WIND.gather * level;
		if (Math.abs(particles.wind.x) < Math.abs(wind))
			particles.wind.x += (wind - particles.wind.x) * Math.min(1, dt * 2);

		// The sky goes hazy, ochre and grey.
		if (level > 0) mood.set(MOOD, { dim: DIM.gather * level });
		else mood.clear(MOOD);
		this.dimmed = level > 0;
		this.hazy(HAZE.gather * smooth(level * 1.3));

		// Dust rises off the ground in swirls, more and more.
		this.swirls -= dt * SWIRLS * level * level;
		while (this.swirls < 0) {
			this.swirls += 1;
			const z = between(-6, 2);
			const at = new THREE.Vector3(between(-1, 1) * this.host.halfWidth(z), GROUND + 0.1, z);
			particles.add(Kind.Dust, at, pick(DUST), {
				velocity: new THREE.Vector3(
					particles.wind.x * 0.4 + between(-0.3, 0.3),
					between(0.8, 1.6),
					0
				),
				size: between(0.12, 0.24),
				life: 2.5,
				drag: 0.3,
				sway: 1.4
			});
		}

		this.whirl(dt, WHIRLWINDS.filter((at) => level >= at).length);

		// The wind's sound, now and then, louder as they gather.
		this.sound -= dt;
		if (level > 0.25 && this.sound <= 0) {
			this.sound = 3.4;
			this.host.hear(() => gust(4, 0.015 + 0.035 * level));
		}
		if (level <= 0 && !this.whirls.length) this.calm();
	}

	/** The haze over the far valley, as thick as `alpha`; it's made only when it shows. */
	private hazy(alpha: number) {
		if (alpha <= 0.001 && !this.veil) return;
		if (!this.veil) {
			this.veil = haze(this.host);
			this.host.scene.add(this.veil);
		}
		(this.veil.material as THREE.ShaderMaterial).uniforms.uAlpha.value = alpha;
		this.veil.visible = alpha > 0.001;
	}

	/** The whirlwinds: `wanted` of them spinning across the sand; those too many die down. */
	private whirl(dt: number, wanted: number) {
		const alive = this.whirls.filter((w) => w.age < w.life).length;
		if (alive < wanted) {
			this.whirlShape ??= whirlwindShape();
			const mesh = new THREE.Mesh(this.whirlShape, this.whirlPaint);
			const z = between(-5.5, -1);
			const half = this.host.halfWidth(z);
			this.whirls.push({
				mesh,
				x: -this.way * between(0.1, 0.85) * half,
				z,
				speed: between(1, 2),
				age: 0,
				life: between(WHIRL_LIFE[0], WHIRL_LIFE[1]),
				grow: 0
			});
			this.host.scene.add(mesh);
		} else if (alive > wanted) {
			const oldest = this.whirls.find((w) => w.age < w.life);
			if (oldest) oldest.life = oldest.age;
		}
		const { particles } = this.host;
		for (let i = this.whirls.length - 1; i >= 0; i--) {
			const w = this.whirls[i];
			w.age += dt;
			const half = this.host.halfWidth(w.z);
			w.x += (this.way * w.speed + Math.sin(this.time * 1.3 + i) * 0.8) * dt;
			const going = w.age >= w.life || this.way * w.x > half * 0.95;
			if (going) w.life = Math.min(w.life, w.age);
			w.grow = Math.max(0, Math.min(1, w.grow + (going ? -dt : dt)));
			const size = smooth(w.grow) * (1 + 0.5 * this.level);
			w.mesh.position.set(w.x, GROUND - 0.05, w.z);
			w.mesh.scale.set(size, size, size);
			w.mesh.rotation.set(
				0,
				this.time * 7 + i,
				-this.way * 0.15 + Math.sin(this.time * 2 + i) * 0.05
			);
			if (Math.random() < dt * 14 * w.grow)
				particles.add(Kind.Dust, w.mesh.position.clone().setY(GROUND + 0.2), pick(DUST), {
					velocity: new THREE.Vector3(between(-1.5, 1.5), between(0.5, 1.5), between(-0.5, 0.5)),
					size: between(0.14, 0.26),
					life: 1.4,
					drag: 0.6,
					sway: 1
				});
			if (going && w.grow <= 0) {
				w.mesh.removeFromParent();
				this.whirls.splice(i, 1);
			}
		}
	}

	/** Lets go of the gathering's own things once it's died away. */
	private calm() {
		this.host.mood.clear(MOOD);
		if (this.veil) {
			this.veil.removeFromParent();
			this.veil.geometry.dispose();
			(this.veil.material as THREE.Material).dispose();
			this.veil = undefined;
		}
		this.whirlShape?.dispose();
		this.whirlShape = undefined;
	}

	touched(x: number, y: number) {
		// Dust curls up where a finger goes.
		const at = this.host.worldAt(x, y);
		const { particles } = this.host;
		for (let i = 0; i < 3; i++)
			particles.add(i ? Kind.Dust : Kind.Puff, at, pick(DUST), {
				velocity: new THREE.Vector3(
					particles.wind.x * 0.3 + between(-0.5, 0.5),
					between(0.6, 1.4),
					between(-0.3, 0.3)
				),
				size: i ? between(0.14, 0.24) : between(0.4, 0.6),
				grow: i ? 0 : 1,
				life: between(1, 1.6),
				drag: 0.8,
				sway: 1.2
			});
	}

	burst() {
		this.storm?.dispose();
		this.storm = new Storm(this.host, this.way);
	}

	update(dt: number) {
		const storm = this.storm;
		if (!storm) return false;
		this.time += dt;
		const on = storm.update(dt);
		const thick = storm.thick;
		// The haze and the grey thicken from where the group left them, and clear as the dust settles.
		const left = this.level * (1 - smooth(storm.time / STORM.rise));
		this.host.mood.set(MOOD, { dim: Math.max(DIM.storm * thick, DIM.gather * left) });
		this.hazy(Math.max(HAZE.storm * thick, HAZE.gather * smooth(left * 1.3)));
		this.bend.set(1 + BEND * storm.strength);
		// The whirlwinds die down as the storm comes.
		this.whirl(dt, 0);
		if (on && storm.time < LONGEST) return true;
		this.end();
		return false;
	}

	/** Everything as it was before the storm. */
	private end() {
		this.storm?.dispose();
		this.storm = undefined;
		this.bend.restore();
		for (const w of this.whirls) w.mesh.removeFromParent();
		this.whirls.length = 0;
		this.level = 0;
		this.calm();
	}

	hits(x: number, y: number) {
		return this.storm?.egg.hits(x, y) ?? false;
	}

	touch() {
		this.storm?.egg.touch();
	}

	dispose() {
		this.end();
		this.whirlPaint.dispose();
	}
}
