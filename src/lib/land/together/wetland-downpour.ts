// Kopački rit's weather, made by the whole group dragging (wetland.ts): a summer downpour, and then a rainbow.
//
// As the group drags, grey clouds slide in from both sides and gather over the pond, the world greys, and a few
// big drops begin to fall; every child's swipe leaves a little grey puff of cloud with a drop falling from it.
// When the group is enough, the clouds close, thunder rolls softly far off with a gentle glow in the clouds,
// and a heavy, happy downpour pours down: curtains of rain over the pond, drops everywhere, rings all over the
// water and splashes on the bank. Then it eases off, the clouds part, the sun comes back, and a big bright
// rainbow comes out. Touched, the rainbow plays its colours as notes, with sparkles running along it. Then it
// fades, and the world is as it was.
//
// The rainbow is the sky's own (scenery.ts: `uRainbow`), which the rain that comes by itself also lights
// (happenings.ts: Rain). Either may be under way when the other begins, so each frame this shows the brighter
// of the two and leaves the other's be: neither puts out the other's rainbow, and neither leaves it on.

import * as THREE from 'three';
import { rainbowNotes } from '#lib/media/sound.ts';
import type { Gathering } from '#lib/worlds/together.ts';
import { between, free, glow, onPlane, ramp, RAINBOW, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND, type Sky } from '../scenery.ts';
import { downpour, thunder } from './wetland-sound.ts';

const random = Math.random;

/** The mood's name for the grey under the clouds. */
const MOOD = 'wetland-downpour';
/** How grey the world gets as the clouds gather, and under the downpour (mood.ts: `dim`). */
const GREY = 0.7;
const POUR_GREY = 0.95;

/**
 * The gathering clouds, in two rows that close the whole sky: how many in each, how far off, how high, and how
 * wide. The upper row is farther and bigger, and reaches above the top of the view.
 */
const ROWS = [
	{ count: 5, z: -32, y: [4.2, 5.6], width: [19, 25] },
	{ count: 6, z: -37, y: [9, 10.5], width: [22, 28] }
];
const CLOUDS = ROWS.reduce((sum, row) => sum + row.count, 0);
/** How far out the clouds at the ends of a row sit, past the edge of the view, so they close its corners. */
const SPREAD = 1.12;
const CLOUD_Z = -34;
/** Their colour, from a light grey as they come to the downpour's dark grey, and by night. */
const LIGHT_CLOUD = new THREE.Color('#e6ebf1');
const RAIN_CLOUD = new THREE.Color('#8e98a6');
const STORM_CLOUD = new THREE.Color('#6f7a8a');
const NIGHT_CLOUD = new THREE.Color('#2a3358');

/** As the clouds gather, drops begin to fall from this level, up to so many a second just before it pours. */
const DRIPS = { from: 0.4, most: 40 };
/** A rumble far off, once, when the gathering passes this level, and again only after it fell below the second. */
const RUMBLE = [0.65, 0.35];
/** How fast what the gathering shows lets go when its level drops at once (another gesture bursting), a second. */
const LET_GO = 0.5;
/** A swipe's puff of cloud: how far off it hangs, and how many a second at most, with a few at once. */
const PUFF_Z = 6.5;
const PUFFS = { rate: 12, most: 6 };

// The downpour, in seconds from the burst.
/** The clouds close, and later part. */
const CLOSE = 2;
const CLEAR = { from: 14, to: 18 };
/** The rain: it begins, is in full, eases off, and is over. */
const POUR = { from: 0.8, full: 2.5, ease: 13, dry: 15.5 };
/** How long the downpour sounds. */
const POUR_SOUND = 16;
/** When the clouds glow, and the thunder that rolls a moment after, far off. */
const THUNDER = [0.6, 6.2, 11];
const THUNDER_AFTER = 0.35;
/** The rainbow: it comes out, is at its brightest, fades, and is gone; the rain's is 1 at its brightest. */
const BOW = { from: 15.5, full: 18.5, fade: 23.5, gone: 26.5 };
const BRIGHT = 1.4;
/** In full, a second: drops falling, rings on the pond, and splashes on the water and the bank. */
const DROPS = 300;
const RINGS = 45;
const SPLASHES = 24;

/**
 * Touching the rainbow: sparkles run along it with its notes, one burst a note, so far apart, from its left end to
 * its right (as angles round its middle, in half turns), where it shows above the hills.
 */
const SWEEP = { notes: 7, every: 0.11, rest: 0.35, most: 3, from: 0.76, to: 0.24 };
const RAINBOW_COLOURS = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'];

// Curtains of rain: streaks falling in columns, drawn on a plane across the view, so a downpour of thousands of
// drops is one drawing for the graphics.

const sheetVertex = /* glsl */ `
varying vec2 vPlace;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vPlace = world.xy;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const sheetFragment = /* glsl */ `
uniform float uTime;
uniform float uAmount;
uniform float uLean;
uniform float uScale;
uniform float uDensity;
uniform vec3 uColour;
varying vec2 vPlace;

float hash(float n) {
	return fract(sin(n) * 43758.5453);
}

// One layer of streaks: columns 'width' apart, each streak 'length' long with its bright head at the bottom,
// falling at 'speed'. Some columns are empty in each stretch, so the rain is never a pattern.
float rain(vec2 p, float width, float length, float speed, float thickness, float density, float seed) {
	p.x += p.y * uLean;
	float column = floor(p.x / width);
	float h = hash(column * 17.13 + seed);
	float x = (fract(p.x / width) - 0.5) * width;
	float y = p.y + uTime * speed * (0.8 + 0.4 * h) + h * 37.0;
	float period = length * 2.6;
	float cell = floor(y / period);
	float on = step(hash(cell * 7.31 + column * 1.97 + seed), density);
	float jitter = (hash(cell * 3.1 + column + seed) - 0.5) * width * 0.6;
	float along = fract(y / period) * period;
	float streak = smoothstep(length, 0.0, along);
	float across = smoothstep(thickness, thickness * 0.3, abs(x - jitter));
	return on * streak * across;
}

void main() {
	float s = uScale;
	float a = rain(vPlace, 0.17 * s, 0.5 * s, 12.0, 0.028 * s, 0.5 * uDensity, 1.0);
	a = max(a, rain(vPlace, 0.29 * s, 0.75 * s, 15.0, 0.04 * s, 0.35 * uDensity, 5.0) * 0.85);
	a *= uAmount;
	if (a < 0.01) discard;
	gl_FragColor = vec4(uColour, a * 0.55);
	#include <colorspace_fragment>
}
`;

/** The curtains: one far off behind the pond, fine and dense, and one near, sparse and bigger, in front. */
const SHEETS = [
	{ z: -4.2, scale: 1, density: 1, alpha: 1 },
	{ z: 5, scale: 1.9, density: 0.5, alpha: 0.6 }
];

/** A curtain of rain at depth z, which fits itself to the view each frame. */
function sheet(z: number, scale: number, density: number) {
	const mesh = new THREE.Mesh(
		new THREE.PlaneGeometry(1, 1),
		new THREE.ShaderMaterial({
			vertexShader: sheetVertex,
			fragmentShader: sheetFragment,
			uniforms: {
				uTime: { value: 0 },
				uAmount: { value: 0 },
				uLean: { value: 0 },
				uScale: { value: scale },
				uDensity: { value: density },
				uColour: { value: new THREE.Color('#e8f2ff') }
			},
			transparent: true,
			depthWrite: false
		})
	);
	mesh.position.z = z;
	mesh.frustumCulled = false;
	mesh.visible = false;
	return mesh;
}

/** A storm cloud's picture: big puffs on a flat bottom, light on top and grey underneath. */
function cloudPicture() {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 128;
	const context = canvas.getContext('2d')!;
	const bottom = 104;
	const puff = (x: number, y: number, r: number) => {
		const gradient = context.createRadialGradient(x, y, 0, x, y, r);
		gradient.addColorStop(0, '#ffffff');
		gradient.addColorStop(0.78, '#ffffff');
		gradient.addColorStop(1, 'rgba(255,255,255,0)');
		context.fillStyle = gradient;
		context.beginPath();
		context.arc(x, y, r, 0, Math.PI * 2);
		context.fill();
	};
	for (let i = 0; i <= 6; i++) {
		const t = i / 6;
		const r = 20 + 30 * Math.sin(Math.PI * (0.1 + 0.8 * t)) + (i % 2) * 6;
		puff(30 + t * 196, bottom - r * 0.6, r);
	}
	for (let x = 34; x <= 222; x += 17) puff(x, bottom - 12, 16);
	context.globalCompositeOperation = 'source-atop';
	const below = context.createLinearGradient(0, 24, 0, bottom);
	below.addColorStop(0, 'rgba(255,255,255,0)');
	below.addColorStop(1, '#8f99a6');
	context.fillStyle = below;
	context.fillRect(0, 0, 256, 128);
	context.globalCompositeOperation = 'destination-out';
	const cut = context.createLinearGradient(0, bottom - 6, 0, bottom + 4);
	cut.addColorStop(0, 'rgba(0,0,0,0)');
	cut.addColorStop(1, 'rgba(0,0,0,1)');
	context.fillStyle = cut;
	context.fillRect(0, bottom - 6, 256, 128);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

/**
 * The sky's rainbow, which the rain that comes by itself also lights (happenings.ts: Rain): it sets it every
 * frame while it's on, and puts it out when it ends. The world moves its happenings on before this, so when
 * the sky shows something other than what this set last, it's the rain's. This shows the brighter of the two,
 * and when done leaves the rain's as it is.
 */
class Bow {
	/** What this set last, or −1 while it isn't showing. */
	private last = -1;
	private rain = 0;

	constructor(private readonly sky: Sky) {}

	show(amount: number) {
		const bow = this.sky.uniforms.uRainbow.value;
		if (bow.w !== this.last) this.rain = bow.w;
		if (this.last < 0) bow.set(RAINBOW.x, RAINBOW.y, RAINBOW.radius, bow.w);
		bow.w = Math.max(amount, this.rain);
		this.last = bow.w;
	}

	/** Done: the rain's rainbow, if one is out, stays; if none is, the sky has none. */
	release() {
		const bow = this.sky.uniforms.uRainbow.value;
		if (this.last >= 0 && bow.w === this.last) bow.w = this.rain;
		this.last = -1;
		this.rain = 0;
	}
}

type Cloud = { home: number; side: number; y: number; z: number; width: number; flip: number };

type Pouring = {
	time: number;
	/** How far the clouds had come, and how grey the world was, when it began. */
	cover: number;
	grey: number;
	thunder: number;
	/** The glow in the clouds when it thunders: how bright, and where. */
	flash: number;
	/** Sparkle bursts still to come along the rainbow, as the seconds they're due. */
	sparkles: { at: number; note: number }[];
	/** Until when a touch on the rainbow only plays its notes, without a new run of sparkles. */
	rested: number;
	drops: number;
	rings: number;
	splashes: number;
	bow: number;
};

const place = new THREE.Vector3();
const size = new THREE.Vector3();
const turn = new THREE.Quaternion();
const matrix = new THREE.Matrix4();
const shade = new THREE.Color();

export class Downpour implements Gathering {
	private readonly clouds: Cloud[] = [];
	private readonly cloudMesh: THREE.InstancedMesh;
	private readonly picture: THREE.Texture;
	private readonly sheets: THREE.Mesh[];
	private readonly flash: THREE.Sprite;
	private readonly bow: Bow;
	private readonly water: [number, number];
	private shown = 0;
	private grey = 0;
	private time = 0;
	private drips = 0;
	private puffs = PUFFS.most;
	private rumbled = false;
	private pouring: Pouring | undefined;

	constructor(private readonly host: Host) {
		this.water = host.water ?? [-2, 0];
		this.bow = new Bow(host.sky);
		this.picture = cloudPicture();
		this.cloudMesh = new THREE.InstancedMesh(
			new THREE.PlaneGeometry(1, 0.5),
			// Both sides, as some are turned over to look different.
			new THREE.MeshBasicMaterial({
				map: this.picture,
				transparent: true,
				depthWrite: false,
				fog: false,
				side: THREE.DoubleSide
			}),
			CLOUDS
		);
		this.cloudMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.cloudMesh.frustumCulled = false;
		this.cloudMesh.visible = false;
		// Spread across the sky, a band each, every one coming in from its own side. The farthest row first, so
		// the nearer one covers it.
		for (const row of [...ROWS].sort((a, b) => a.z - b.z))
			for (let i = 0; i < row.count; i++) {
				const home = (-1 + ((i + 0.5) / row.count) * 2) * SPREAD + (random() - 0.5) * 0.12;
				this.clouds.push({
					home,
					side: home < 0 ? -1 : 1,
					y: between(row.y[0], row.y[1]),
					z: row.z - random(),
					width: between(row.width[0], row.width[1]),
					flip: random() < 0.5 ? -1 : 1
				});
			}
		for (let i = 0; i < CLOUDS; i++)
			this.cloudMesh.setColorAt(i, shade.setScalar(between(0.88, 1)));
		host.scene.add(this.cloudMesh);
		this.sheets = SHEETS.map(({ z, scale, density }) => {
			const mesh = sheet(z, scale, density);
			host.scene.add(mesh);
			return mesh;
		});
		this.flash = glow('#fff4dc', 30, 0);
		this.flash.visible = false;
		host.scene.add(this.flash);
	}

	gather(dt: number, level: number) {
		this.puffs = Math.min(PUFFS.most, this.puffs + dt * PUFFS.rate);
		if (this.pouring) this.stop();
		if (level <= 0 && this.shown === 0) return;
		this.time += dt;
		// It follows the level, but lets go gently when the level drops at once.
		this.shown = level >= this.shown ? level : Math.max(level, this.shown - dt * LET_GO);
		level = this.shown;
		this.dim(level * GREY);
		this.gatherClouds(smooth(level), level);
		// A few big drops, and their rings on the pond, once the clouds are well in.
		const dripping = Math.max(0, (level - DRIPS.from) / (1 - DRIPS.from)) ** 1.5;
		this.drips -= dt * DRIPS.most * dripping;
		while (this.drips < 0) {
			this.drips += 1;
			this.drop(0.4);
			if (random() < 0.35) this.ring();
		}
		// Thunder far off, once, as the storm gets near.
		if (!this.rumbled && level > RUMBLE[0]) {
			this.rumbled = true;
			this.host.hear(() => thunder(0.035));
		} else if (level < RUMBLE[1]) this.rumbled = false;
	}

	/** A swipe's little grey puff of cloud, under the finger, with a drop falling from it. */
	touched(x: number, y: number) {
		if (this.pouring || this.puffs < 1) return;
		this.puffs -= 1;
		const { particles } = this.host;
		const at = onPlane(this.host, x, y, PUFF_Z);
		particles.add(Kind.Puff, at, random() < 0.5 ? '#c9d1da' : '#b6c0cb', {
			velocity: new THREE.Vector3(particles.wind.x * 0.2, 0.15, 0),
			size: 0.32,
			grow: 0.8,
			life: 1.3,
			drag: 1.5
		});
		particles.add(Kind.Rain, at, '#d6ecff', {
			velocity: new THREE.Vector3(particles.wind.x * 0.2, -8, 0),
			size: 0.22,
			life: Math.max(0.1, (at.y - GROUND) / 8),
			drag: 0
		});
	}

	burst() {
		this.pouring = {
			time: 0,
			cover: smooth(this.shown),
			grey: this.grey,
			thunder: 0,
			flash: 0,
			sparkles: [],
			rested: 0,
			drops: 0,
			rings: 0,
			splashes: 0,
			bow: 0
		};
		this.host.hear(() => downpour(POUR_SOUND));
	}

	update(dt: number) {
		const pouring = this.pouring;
		if (!pouring) return false;
		this.time += dt;
		pouring.time += dt;
		const t = pouring.time;
		// The clouds close and the world greys; later they part, and the sun comes back.
		const closing = smooth(t / CLOSE);
		const parting = smooth((t - CLEAR.from) / (CLEAR.to - CLEAR.from));
		const cover = THREE.MathUtils.lerp(pouring.cover, 1, closing) * (1 - parting);
		this.dim(THREE.MathUtils.lerp(pouring.grey, POUR_GREY, closing) * (1 - parting));
		this.gatherClouds(cover, 1 + closing * (1 - parting));
		// Thunder rolls far off, a moment after a soft glow in the clouds, as far-off thunder does.
		if (pouring.thunder < THUNDER.length && t >= THUNDER[pouring.thunder]) {
			pouring.thunder++;
			pouring.flash = 1;
			this.flash.position.set(
				between(-0.6, 0.6) * this.host.halfWidth(CLOUD_Z),
				between(5.5, 7.5),
				CLOUD_Z + 2
			);
			this.host.hear(() => thunder(0.08, THUNDER_AFTER));
		}
		pouring.flash = Math.max(0, pouring.flash - dt / 1.1);
		const flash = pouring.flash;
		this.flash.visible = flash > 0;
		this.flash.material.opacity = 0.4 * (flash > 0.85 ? (1 - flash) / 0.15 : flash / 0.85);
		this.rain(pouring, dt, ramp(t, POUR.from, POUR.full, POUR.ease, POUR.dry));
		// The rainbow, after the rain.
		pouring.bow = ramp(t, BOW.from, BOW.full, BOW.fade, BOW.gone);
		this.bow.show(pouring.bow * BRIGHT);
		for (let i = pouring.sparkles.length - 1; i >= 0; i--)
			if (t >= pouring.sparkles[i].at) {
				this.sparkle(pouring.sparkles[i].note);
				pouring.sparkles.splice(i, 1);
			}
		if (t < BOW.gone || pouring.sparkles.length) return true;
		this.stop();
		return false;
	}

	/** Over, or cut short: the rainbow, the grey, the clouds and the rain all go. */
	private stop() {
		this.bow.release();
		this.dim(0);
		this.gatherClouds(0, 0);
		for (const mesh of this.sheets) mesh.visible = false;
		this.flash.visible = false;
		this.pouring = undefined;
		this.shown = 0;
	}

	/** Whether a touch is on the rainbow, while it's out. */
	hits(x: number, y: number) {
		if (!this.pouring || this.pouring.bow < 0.4) return false;
		const band = this.band(x, y);
		return band > -0.4 && band < 1.4;
	}

	/** The rainbow plays its colours as notes, up the scale, with sparkles running along it from left to right. */
	touch() {
		const pouring = this.pouring;
		if (!pouring) return;
		// Many hands at once play it a few times over, not a jumble of notes.
		if (pouring.time < pouring.rested || pouring.sparkles.length > SWEEP.notes * (SWEEP.most - 1))
			return;
		pouring.rested = pouring.time + SWEEP.rest;
		this.host.hear(rainbowNotes);
		for (let note = 0; note < SWEEP.notes; note++)
			pouring.sparkles.push({ at: pouring.time + note * SWEEP.every, note });
	}

	dispose() {
		this.bow.release();
		this.host.mood.clear(MOOD);
		this.cloudMesh.dispose();
		free(this.cloudMesh);
		this.picture.dispose();
		for (const mesh of this.sheets) free(mesh);
		free(this.flash);
	}

	/** How grey the world is under the clouds. */
	private dim(grey: number) {
		if (Math.abs(grey - this.grey) < 1e-4) return;
		this.grey = grey <= 1e-3 ? 0 : grey;
		if (this.grey) this.host.mood.set(MOOD, { dim: this.grey });
		else this.host.mood.clear(MOOD);
	}

	/**
	 * The clouds, `cover` of the way in from the sides (1 closes the sky), from light to dark grey with
	 * `darkness` (0 light, 1 a rain cloud's grey, 2 the downpour's).
	 */
	private gatherClouds(cover: number, darkness: number) {
		const mesh = this.cloudMesh;
		mesh.visible = cover > 0.001;
		if (!mesh.visible) return;
		const { host } = this;
		this.clouds.forEach((cloud, i) => {
			const half = host.halfWidth(cloud.z);
			const home = cloud.home * half;
			const away = cloud.side * (half + cloud.width * 0.55);
			place.set(away + (home - away) * cover, cloud.y, cloud.z);
			size.set(cloud.width * cloud.flip, cloud.width, 1);
			matrix.compose(place, turn, size);
			mesh.setMatrixAt(i, matrix);
		});
		mesh.instanceMatrix.needsUpdate = true;
		const material = mesh.material as THREE.MeshBasicMaterial;
		material.opacity = smooth(cover * 3);
		material.color
			.copy(LIGHT_CLOUD)
			.lerp(RAIN_CLOUD, Math.min(1, darkness))
			.lerp(STORM_CLOUD, Math.max(0, darkness - 1))
			.lerp(NIGHT_CLOUD, host.mood.night * 0.85);
	}

	/** The downpour, as much as `amount`: curtains of rain, drops, rings on the pond, splashes. */
	private rain(pouring: Pouring, dt: number, amount: number) {
		const { host } = this;
		const wind = host.particles.wind.x;
		const tan = Math.tan(THREE.MathUtils.degToRad(host.camera.fov / 2));
		SHEETS.forEach(({ z, alpha }, i) => {
			const mesh = this.sheets[i];
			mesh.visible = amount > 0.005;
			if (!mesh.visible) return;
			// From under the ground to above the top of the view, and wider than it.
			const top = host.camera.position.y + (host.camera.position.z - z) * tan * 1.3;
			mesh.scale.set(host.halfWidth(z) * 2.4, top - GROUND + 1, 1);
			mesh.position.set(0, (top + GROUND - 1) / 2, z);
			const uniforms = (mesh.material as THREE.ShaderMaterial).uniforms;
			uniforms.uTime.value = this.time;
			uniforms.uAmount.value = amount * alpha;
			uniforms.uLean.value = wind * 0.02;
		});
		pouring.drops -= dt * DROPS * amount;
		while (pouring.drops < 0) {
			pouring.drops += 1;
			this.drop(0.34);
		}
		pouring.rings -= dt * RINGS * amount;
		while (pouring.rings < 0) {
			pouring.rings += 1;
			this.ring();
		}
		pouring.splashes -= dt * SPLASHES * amount;
		while (pouring.splashes < 0) {
			pouring.splashes += 1;
			// On the water, or on the bank in front of it.
			const [from, to] = this.water;
			const z = random() < 0.6 ? between(from + 0.2, to - 0.2) : between(to + 0.3, 3);
			place.set(between(-0.9, 0.9) * host.halfWidth(z), GROUND + 0.06, z);
			for (let k = 0; k < 2; k++)
				host.particles.add(Kind.Puff, place, '#e6f4ff', {
					velocity: new THREE.Vector3(between(-0.5, 0.5), between(1, 1.6), 0),
					size: 0.1,
					life: 0.4,
					gravity: 6,
					drag: 0.5
				});
		}
	}

	/** A raindrop falling from above the view, leaning with the wind. */
	private drop(size: number) {
		const { host } = this;
		const z = between(-10, 4);
		const y = between(6, 9);
		host.particles.add(Kind.Rain, place.set(between(-1, 1) * host.halfWidth(z), y, z), '#d6ecff', {
			velocity: new THREE.Vector3(host.particles.wind.x * 0.3, -14, 0),
			size,
			life: (y - GROUND) / 14,
			drag: 0
		});
	}

	/** A ring where a drop falls into the pond. */
	private ring() {
		const [from, to] = this.water;
		const z = between(from + 0.2, to - 0.2);
		this.host.particles.add(
			Kind.Ring,
			place.set(between(-0.95, 0.95) * this.host.halfWidth(z), GROUND + 0.06, z),
			'#ffffff',
			{ size: between(0.16, 0.24), grow: 1.6, life: 0.9 }
		);
	}

	/** Where a touch is across the rainbow's band: 0 at its outer edge, 1 at its inner edge. */
	private band(x: number, y: number) {
		const { width, height } = this.host.screen();
		const aspect = width / height;
		const px = ((x / width) * 2 - 1) * aspect - (RAINBOW.x * 2 - 1) * aspect;
		const py = 1 - (y / height) * 2 - (RAINBOW.y * 2 - 1);
		return (1 - Math.hypot(px, py) / (RAINBOW.radius * 2)) / 0.17;
	}

	/** A burst of sparkles on the rainbow, at the `note`th of its notes, from its left end to its right. */
	private sparkle(note: number) {
		const { width, height } = this.host.screen();
		const aspect = width / height;
		const angle = Math.PI * (SWEEP.from - ((SWEEP.from - SWEEP.to) * note) / (SWEEP.notes - 1));
		const r = RAINBOW.radius * 2 * 0.915;
		const px = (RAINBOW.x * 2 - 1) * aspect + Math.cos(angle) * r;
		const py = RAINBOW.y * 2 - 1 + Math.sin(angle) * r;
		const at = this.host.worldAt(((px / aspect + 1) / 2) * width, ((1 - py) / 2) * height, -12);
		this.host.particles.burst(Kind.Sparkle, at, RAINBOW_COLOURS, 8, {
			size: 0.55,
			speed: 1.7,
			life: 1.4
		});
	}
}
