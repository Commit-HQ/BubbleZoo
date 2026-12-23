// A land world's scenery, built from its plain description (SceneConfig): the sky, rows of hills, the ground, a
// strip of water, and props scattered around where the creatures play, all simple low-poly shapes that a smart
// board draws easily. The props are placed with a seeded random, so a world looks the same each time it opens.

import * as THREE from 'three';
import { flatten } from '#lib/engine/cutouts.ts';
import { hashGlsl, screenVertex, worldVertex } from '#lib/engine/glsl.ts';
import { toTexture } from '#lib/engine/paint.ts';
import { clamp01, mulberry } from '#lib/maths.ts';
import type { Prop, SceneConfig } from '#lib/worlds/types.ts';

/** The ground's height in a land world, and its water's, a little above it. */
export const GROUND = -3;
export const WATER = GROUND + 0.03;

/**
 * The rainbow's place in the sky, when one is out: its middle (across and up the screen, 0 to 1), its radius as a
 * share of the screen's height, and how much of that radius its band of colours takes.
 */
export const RAINBOW = { x: 0.64, y: 0.3, radius: 0.52, band: 0.17 };

const lambert = (
	colour: THREE.ColorRepresentation,
	options: THREE.MeshLambertMaterialParameters = {}
) => new THREE.MeshLambertMaterial({ color: colour, flatShading: true, ...options });

// Drawn for every pixel of the sky, so it stays round and sharp on any screen: the sky's colours, brightening
// towards the horizon; a sun with a soft glow and gentle rays that turn slowly; stars that twinkle, each on its
// own; and a rainbow, when there is one. In screen units, where the screen's height is 2.
const skyFragment = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform float uHorizonY;
uniform float uAspect;
uniform float uPixels;
uniform float uTime;
uniform vec3 uSun;
uniform vec3 uSunColour;
uniform float uStars;
uniform float uStarFade;
uniform float uDim;
uniform float uNight;
uniform vec4 uRainbow;
varying vec2 vNdc;

${hashGlsl}
// A star in some of the cells of a grid, each with its own place, size, brightness and twinkle.
float stars(vec2 p, float cells, float chance) {
	vec2 q = p * cells;
	vec2 cell = floor(q);
	float h = hash(cell);
	if (h > chance) return 0.0;
	vec2 centre = vec2(hash(cell + 1.7), hash(cell + 9.2)) * 0.7 + 0.15;
	float scale = uPixels / 1080.0;
	float d = length(q - cell - centre) * uPixels * 0.5 / cells;
	float size = mix(0.7, 2.0, pow(hash(cell + 4.4), 4.0)) * max(0.75, scale);
	float twinkle = 0.62 + 0.38 * sin(uTime * (0.7 + 2.3 * hash(cell + 2.3)) + h * 40.0);
	return smoothstep(size + 0.9 * max(1.0, scale), size - 0.5, d) * twinkle * (0.45 + 0.55 * hash(cell + 6.6));
}

vec3 hue(float h) {
	return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

void main() {
	vec2 p = vec2(vNdc.x * uAspect, vNdc.y);
	float t = clamp((1.0 - vNdc.y) / max(0.05, 1.0 - uHorizonY), 0.0, 1.0);
	vec3 colour = mix(uTop, uHorizon, pow(t, 1.35));
	// At night the sky goes a deep blue, lighter towards the horizon, and the stars come out.
	colour = mix(colour, mix(vec3(0.003, 0.006, 0.028), vec3(0.028, 0.04, 0.11), pow(t, 1.2)), uNight * 0.96);
	float starry = max(uStars, uNight);

	if (starry > 0.0) {
		float fade = mix(1.0, smoothstep(uHorizonY, uHorizonY + 0.7, vNdc.y), uStarFade);
		float light = stars(p, 20.0, 0.2 * starry) + stars(p + 7.3, 38.0, 0.07 * starry) * 0.7;
		colour += vec3(1.0, 0.97, 0.9) * light * fade;
	}

	if (uRainbow.w > 0.0) {
		vec2 centre = vec2((uRainbow.x * 2.0 - 1.0) * uAspect, uRainbow.y * 2.0 - 1.0);
		float band = (1.0 - length(p - centre) / (uRainbow.z * 2.0)) / ${RAINBOW.band};
		if (band > 0.0 && band < 1.0) {
			vec3 bow = mix(hue(band * 0.78), vec3(1.0), 0.18);
			float edge = smoothstep(0.0, 0.14, band) * smoothstep(1.0, 0.86, band);
			colour = mix(colour, bow, edge * uRainbow.w * 0.62);
		}
	}

	vec2 d = p - vec2((uSun.x * 2.0 - 1.0) * uAspect, uSun.y * 2.0 - 1.0);
	float radius = uSun.z * 2.0;
	float r = length(d) / radius;
	float edge = 3.0 / (radius * uPixels * 0.5);
	// The sun has set by a dusk of 0.65, so a night's moon has the sky to itself.
	float on = (1.0 - uDim) * (1.0 - smoothstep(0.0, 0.65, uNight));
	float glow = exp(-max(r - 1.0, 0.0) * 1.4) * 0.5 + exp(-r * 0.3) * 0.22;
	float rays = pow(0.5 + 0.5 * sin(atan(d.y, d.x) * 9.0 + uTime * 0.12), 3.0);
	rays *= smoothstep(3.6, 1.3, r) * smoothstep(1.0, 1.3, r) * 0.28;
	colour = mix(colour, uSunColour, clamp(glow + rays, 0.0, 1.0) * on);
	vec3 face = mix(uSunColour, vec3(1.0), 0.45 * smoothstep(0.9, 0.0, r));
	colour = mix(colour, face, smoothstep(1.0 + edge, 1.0 - edge, r) * on);

	// Under a rain cloud the sky goes grey.
	colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.55, 0.15))) * 0.78, uDim * 0.7);
	gl_FragColor = vec4(colour, 1.0);
	#include <colorspace_fragment>
}
`;

/**
 * The sky behind everything, drawn for the screen it's on (see skyFragment), and its uniforms: its colours, a sun, and
 * stars, which over a horizon fade towards it, and in space are everywhere.
 */
export function sky(config: SceneConfig['sky'], horizon: boolean) {
	const { sun } = config;
	const uniforms = {
		uTop: { value: new THREE.Color(config.top) },
		uHorizon: { value: new THREE.Color(config.horizon) },
		uHorizonY: { value: -1 },
		uAspect: { value: 1 },
		uPixels: { value: 1080 },
		uTime: { value: 0 },
		uSun: { value: new THREE.Vector3(sun.x, 1 - sun.y, sun.size) },
		uSunColour: { value: new THREE.Color(sun.colour) },
		uStars: { value: config.stars ?? 0 },
		uStarFade: { value: horizon ? 1 : 0 },
		/** How grey the sky is under a rain cloud, from 0 to 1. */
		uDim: { value: 0 },
		/** Night, from 0 (day) to 1: a deep blue sky with stars, and no sun. */
		uNight: { value: 0 },
		/** The rainbow: its place (RAINBOW), and how much of it shows. */
		uRainbow: { value: new THREE.Vector4(RAINBOW.x, RAINBOW.y, RAINBOW.radius, 0) }
	};
	const mesh = new THREE.Mesh(
		new THREE.PlaneGeometry(2, 2),
		new THREE.ShaderMaterial({
			vertexShader: screenVertex,
			fragmentShader: skyFragment,
			uniforms,
			depthWrite: false
		})
	);
	mesh.frustumCulled = false;
	// After what stands in front of it, so it's drawn only where it shows.
	mesh.renderOrder = 1;
	return { mesh, uniforms };
}
export type Sky = ReturnType<typeof sky>;

/**
 * A cloud's picture, in white: round puffs (x, y, radius, on 256 × 128), solid out to `solid` of their radius,
 * shaded towards `shade.colour` from `shade.from` down to `shade.to`, and, given a `bottom`, cut flat and soft
 * there. Each cloud takes its own colour from its paint.
 */
export function cloudTexture(
	puffs: [number, number, number][],
	{
		solid = 0.8,
		core = '#ffffff',
		shade,
		bottom
	}: {
		solid?: number;
		core?: string;
		shade: { from: number; to: number; colour: string };
		bottom?: number;
	}
) {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 128;
	const context = canvas.getContext('2d')!;
	for (const [x, y, r] of puffs) {
		const gradient = context.createRadialGradient(x, y, 0, x, y, r);
		gradient.addColorStop(0, '#ffffff');
		gradient.addColorStop(solid, core);
		gradient.addColorStop(1, 'rgba(255,255,255,0)');
		context.fillStyle = gradient;
		context.beginPath();
		context.arc(x, y, r, 0, Math.PI * 2);
		context.fill();
	}
	context.globalCompositeOperation = 'source-atop';
	const below = context.createLinearGradient(0, shade.from, 0, shade.to);
	below.addColorStop(0, 'rgba(255,255,255,0)');
	below.addColorStop(1, shade.colour);
	context.fillStyle = below;
	context.fillRect(0, 0, 256, 128);
	if (bottom !== undefined) {
		context.globalCompositeOperation = 'destination-out';
		const cut = context.createLinearGradient(0, bottom - 6, 0, bottom + 4);
		cut.addColorStop(0, 'rgba(0,0,0,0)');
		cut.addColorStop(1, 'rgba(0,0,0,1)');
		context.fillStyle = cut;
		context.fillRect(0, bottom - 6, 256, 128);
	}
	return toTexture(canvas);
}

/** A cloud's picture: puffs on a flat bottom, white above and shaded below. */
function cloudPicture(random: () => number, shade: string) {
	const bottom = 104;
	const puffs: [number, number, number][] = [];
	const count = 4 + Math.floor(random() * 3);
	for (let i = 0; i < count; i++) {
		const t = i / (count - 1);
		const r = (16 + 30 * Math.sin(Math.PI * (0.12 + 0.76 * t))) * (0.85 + random() * 0.35);
		const x = 36 + t * 184 + (random() - 0.5) * 10;
		puffs.push([x, bottom - r * 0.6 - random() * 8, r]);
	}
	for (let x = 40; x <= 216; x += 22) puffs.push([x, bottom - 12, 16]);
	return cloudTexture(puffs, { shade: { from: 36, to: bottom, colour: shade }, bottom });
}

const RAIN_GREY = new THREE.Color('#9aa3ad');
const NIGHT_CLOUD = new THREE.Color('#2a3358');
const NIGHT_PAPER = new THREE.Color('#27325f');

/** Darkens a cloud's colour for the night, from 0 (day) to 1. */
export const nightCloud = (colour: THREE.Color, night: number) =>
	colour.lerp(NIGHT_CLOUD, night * 0.85);

/**
 * What darkens something the lights don't light (the hills, a snowdrift) as the world darkens: its paint's own colour,
 * white by day, a little grey under clouds and blue at night.
 */
export const unlit = (colour: THREE.Color, { dim, night }: { dim: number; night: number }) =>
	colour.setScalar(1 - 0.12 * dim).lerp(NIGHT_PAPER, night * 0.9);

/** Clouds drifting slowly across the sky, far behind the hills, faster in a wind, and grey before rain. */
export class Clouds {
	readonly group = new THREE.Group();
	private readonly clouds: {
		mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
		speed: number;
		width: number;
	}[] = [];
	private readonly textures: THREE.Texture[];
	private readonly colour: THREE.Color;

	constructor(
		config: NonNullable<SceneConfig['sky']['clouds']>,
		private readonly halfWidth: (z: number) => number
	) {
		const random = mulberry(5);
		this.colour = new THREE.Color(config.colour);
		this.textures = [0, 1, 2].map(() => cloudPicture(random, config.shade));
		const plane = new THREE.PlaneGeometry(1, 0.5);
		for (let i = 0; i < config.count; i++) {
			const mesh = new THREE.Mesh(
				plane,
				new THREE.MeshBasicMaterial({
					map: this.textures[i % this.textures.length],
					color: this.colour,
					transparent: true,
					depthWrite: false,
					fog: false
				})
			);
			const z = -50 - random() * 10;
			const width = 13 + random() * 9;
			mesh.scale.set(width * (random() < 0.5 ? -1 : 1), width, 1);
			// Spread across the sky, a band each, so they don't heap up.
			const half = halfWidth(z) + width / 2;
			mesh.position.set(
				-half + ((i + random() * 0.6) / config.count) * 2 * half,
				6 + random() * 7,
				z
			);
			mesh.renderOrder = -0.5;
			this.group.add(mesh);
			this.clouds.push({ mesh, speed: 0.25 + random() * 0.3, width });
		}
	}

	/** Moves the clouds on, with a finger's or a gust's wind. */
	update(dt: number, wind: number) {
		for (const cloud of this.clouds) {
			const { position } = cloud.mesh;
			position.x += (cloud.speed + wind * 0.35) * dt;
			const half = this.halfWidth(position.z) + cloud.width / 2 + 1;
			if (position.x > half) position.x = -half;
			if (position.x < -half) position.x = half;
		}
	}

	/** Greys the clouds for rain, 0 as they are and 1 a rain cloud's grey, and darkens them for the night. */
	shade(grey: number, night: number) {
		for (const { mesh } of this.clouds)
			nightCloud(mesh.material.color.copy(this.colour).lerp(RAIN_GREY, grey), night);
	}

	/** Clears the clouds away, 0 as they are and 1 none to be seen, so the sky behind them shows. */
	clear(amount: number) {
		for (const { mesh } of this.clouds) mesh.material.opacity = 1 - amount;
	}

	/** Frees the clouds' pictures; their shape and paints go with the rest of the world's. */
	dispose() {
		for (const texture of this.textures) texture.dispose();
	}
}

/** The ground: a wide plane, its colour fading from near to far, with speckles and gentle bumps far away. */
export function ground(config: NonNullable<SceneConfig['ground']>) {
	const geometry = new THREE.PlaneGeometry(140, 70, 70, 35);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, GROUND, -20);
	const near = new THREE.Color(config.near);
	const far = new THREE.Color(config.far);
	const speckle = new THREE.Color(config.speckles);
	const random = mulberry(11);
	const position = geometry.getAttribute('position');
	const colours: number[] = [];
	for (let i = 0; i < position.count; i++) {
		const x = position.getX(i);
		const z = position.getZ(i);
		// Flat where the creatures walk, gently rolling beyond.
		const away = Math.max(0, -z - 8) / 30;
		position.setY(
			i,
			GROUND + (Math.sin(x * 0.35) * 0.4 + Math.sin(x * 0.13 + z * 0.2) * 0.6) * away
		);
		const colour = near.clone().lerp(far, clamp01((3 - z) / 30));
		if (random() < 0.18) colour.lerp(speckle, 0.6);
		colours.push(colour.r, colour.g, colour.b);
	}
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.computeVertexNormals();
	return new THREE.Mesh(geometry, lambert('#ffffff', { vertexColors: true }));
}

/** Rows of hills on the horizon, the farthest palest, with snowy tops if asked. */
export function hills(config: SceneConfig['hills']) {
	if (!config) return [];
	const random = mulberry(23);
	return config.colours.map((colour, row) => {
		const z = -24 - row * 9;
		const segments = 90;
		const shape = new THREE.Shape();
		shape.moveTo(-90, GROUND - 2);
		const a = random() * 10;
		const b = random() * 10;
		for (let i = 0; i <= segments; i++) {
			const x = -90 + (180 * i) / segments;
			const height =
				config.height *
				(1 + row * 0.35) *
				(0.55 +
					0.3 * Math.sin(x * 0.09 + a) +
					0.15 * Math.sin(x * 0.23 + b) +
					0.08 * Math.sin(x * 0.61 + a * b));
			shape.lineTo(x, GROUND + Math.max(0.2, height));
		}
		shape.lineTo(90, GROUND - 2);
		const geometry = new THREE.ShapeGeometry(shape);
		const base = new THREE.Color(colour);
		const snow = config.snow ? new THREE.Color(config.snow) : undefined;
		const position = geometry.getAttribute('position');
		const colours: number[] = [];
		let top = 0;
		for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i));
		for (let i = 0; i < position.count; i++) {
			const y = position.getY(i);
			const c = base.clone();
			if (snow && y > GROUND + (top - GROUND) * 0.62) c.lerp(snow, 0.85);
			colours.push(c.r, c.g, c.b);
		}
		geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
		const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
		mesh.position.z = z;
		return mesh;
	});
}

const waterFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColour;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorld;
void main() {
	vec2 p = vWorld.xz;
	float waves = sin(p.x * 1.7 + uTime * 1.1) * sin(p.y * 2.3 - uTime * 0.8) + sin(p.x * 3.1 - p.y * 1.3 + uTime * 1.6) * 0.5;
	float glint = smoothstep(1.05, 1.4, waves);
	vec3 colour = uColour * (0.9 + 0.08 * waves) + vec3(1.0) * glint * 0.35;
	float fog = smoothstep(uFogNear, uFogFar, length(vWorld - cameraPosition));
	gl_FragColor = vec4(mix(colour, uFog, fog * 0.85), 1.0);
	#include <colorspace_fragment>
}
`;

/** A strip of water across the ground, gently glinting, which hides a paddler's feet. */
export function water(config: NonNullable<SceneConfig['water']>, fog: THREE.Color) {
	const geometry = new THREE.PlaneGeometry(140, config.to - config.from, 1, 1);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, WATER, (config.from + config.to) / 2);
	const material = new THREE.ShaderMaterial({
		vertexShader: worldVertex,
		fragmentShader: waterFragment,
		uniforms: {
			uTime: { value: 0 },
			uColour: { value: new THREE.Color(config.colour) },
			uFog: { value: fog },
			uFogNear: { value: 16 },
			uFogFar: { value: 42 }
		}
	});
	return new THREE.Mesh(geometry, material);
}

// Props, each standing on y = 0 at its own origin, about one to three units tall, put together from simple shapes.

function pine(colour: string, snow: boolean, random: () => number) {
	const group = new THREE.Group();
	const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 6), lambert('#6b4a2f'));
	trunk.position.y = 0.3;
	group.add(trunk);
	const green = lambert(colour);
	const white = lambert('#f4fbff');
	[1.0, 0.78, 0.55].forEach((radius, i) => {
		const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, 1.0 - i * 0.1, 7), green);
		cone.position.y = 0.75 + i * 0.55;
		cone.rotation.y = random();
		group.add(cone);
		if (snow) {
			const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.62, 0.5, 7), white);
			cap.position.y = 0.95 + i * 0.55;
			cap.rotation.y = cone.rotation.y;
			group.add(cap);
		}
	});
	return group;
}

function tree(colour: string, trunkColour: string, random: () => number) {
	const group = new THREE.Group();
	const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.4, 6), lambert(trunkColour));
	trunk.position.y = 0.7;
	group.add(trunk);
	const leaves = lambert(colour);
	for (let i = 0; i < 4; i++) {
		const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + random() * 0.3, 0), leaves);
		blob.position.set((random() - 0.5) * 0.8, 1.6 + random() * 0.6, (random() - 0.5) * 0.6);
		blob.rotation.set(random() * 3, random() * 3, 0);
		group.add(blob);
	}
	return group;
}

function palm(colour: string, random: () => number) {
	const group = new THREE.Group();
	const bark = lambert('#8a6a3f');
	let x = 0;
	const lean = (random() - 0.5) * 0.3;
	for (let i = 0; i < 6; i++) {
		const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 6), bark);
		x += lean * i * 0.12;
		piece.position.set(x, 0.21 + i * 0.4, 0);
		piece.rotation.z = -lean * 0.8;
		group.add(piece);
	}
	const leaf = lambert(colour, { side: THREE.DoubleSide });
	for (let i = 0; i < 7; i++) {
		const blade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.5, 4), leaf);
		blade.scale.set(1, 1, 0.25);
		const angle = (i / 7) * Math.PI * 2;
		blade.position.set(x + Math.cos(angle) * 0.55, 2.45, Math.sin(angle) * 0.55);
		blade.rotation.set(Math.sin(angle) * 1.9, 0, -Math.cos(angle) * 1.9);
		group.add(blade);
	}
	return group;
}

function bush(colour: string, random: () => number) {
	const group = new THREE.Group();
	const leaves = lambert(colour);
	for (let i = 0; i < 3; i++) {
		const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + random() * 0.25, 0), leaves);
		blob.position.set((i - 1) * 0.45, 0.35 + random() * 0.15, (random() - 0.5) * 0.3);
		group.add(blob);
	}
	return group;
}

function rock(colour: string, random: () => number) {
	const geometry = new THREE.DodecahedronGeometry(0.6, 0);
	const position = geometry.getAttribute('position');
	for (let i = 0; i < position.count; i++)
		position.setXYZ(
			i,
			position.getX(i) * (0.85 + random() * 0.3),
			position.getY(i) * (0.85 + random() * 0.3),
			position.getZ(i)
		);
	geometry.computeVertexNormals();
	const mesh = new THREE.Mesh(geometry, lambert(colour));
	mesh.scale.set(1.2, 0.7, 0.9);
	mesh.position.y = 0.25;
	const group = new THREE.Group();
	group.add(mesh);
	return group;
}

function reed(colour: string, random: () => number) {
	const group = new THREE.Group();
	const stem = lambert(colour);
	const head = lambert('#7a4b2a');
	for (let i = 0; i < 7; i++) {
		const height = 1.1 + random() * 1.1;
		const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, height, 4), stem);
		blade.position.set((random() - 0.5) * 0.6, height / 2, (random() - 0.5) * 0.4);
		blade.rotation.z = (random() - 0.5) * 0.25;
		group.add(blade);
		if (random() < 0.5) {
			const top = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.25, 2, 6), head);
			top.position.set(blade.position.x, height - 0.1, blade.position.z);
			top.rotation.z = blade.rotation.z;
			group.add(top);
		}
	}
	return group;
}

/** How high a lily's pad lies, over its foot. */
export const PAD = 0.05;

function lily(colour: string, flower: string, random: () => number) {
	const group = new THREE.Group();
	const pad = new THREE.Mesh(
		new THREE.CircleGeometry(0.45 + random() * 0.2, 14, 0.4, Math.PI * 2 - 0.5),
		lambert(colour, { side: THREE.DoubleSide })
	);
	pad.rotation.x = -Math.PI / 2;
	pad.rotation.z = random() * 6;
	pad.position.y = PAD;
	group.add(pad);
	if (random() < 0.6) {
		const petals = lambert(flower);
		for (let i = 0; i < 6; i++) {
			const petal = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 4), petals);
			const angle = (i / 6) * Math.PI * 2;
			petal.position.set(Math.cos(angle) * 0.07, 0.15, Math.sin(angle) * 0.07);
			petal.rotation.set(Math.sin(angle) * 0.6, 0, -Math.cos(angle) * 0.6);
			group.add(petal);
		}
	}
	return group;
}

function fern(colour: string, random: () => number) {
	const group = new THREE.Group();
	const leaf = lambert(colour, { side: THREE.DoubleSide });
	for (let i = 0; i < 6; i++) {
		const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.4, 3), leaf);
		blade.scale.set(1, 1, 0.2);
		const angle = (i / 6) * Math.PI * 2 + random() * 0.4;
		blade.position.set(Math.cos(angle) * 0.35, 0.55, Math.sin(angle) * 0.35);
		blade.rotation.set(Math.sin(angle) * 0.9, 0, -Math.cos(angle) * 0.9);
		group.add(blade);
	}
	return group;
}

function mushroom(colour: string, random: () => number) {
	const group = new THREE.Group();
	const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.4, 7), lambert('#f3ead8'));
	stem.position.y = 0.2;
	group.add(stem);
	const cap = new THREE.Mesh(
		new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
		lambert(colour)
	);
	cap.position.y = 0.38;
	group.add(cap);
	const dots = lambert('#ffffff');
	for (let i = 0; i < 4; i++) {
		const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), dots);
		const angle = random() * Math.PI * 2;
		dot.position.set(Math.cos(angle) * 0.2, 0.6 - random() * 0.05, Math.sin(angle) * 0.2);
		group.add(dot);
	}
	group.scale.setScalar(1.2);
	return group;
}

let glowPicture: THREE.Texture | undefined;
/** A soft round glow, white in the middle, for a sprite: a comet's head, the volcano's fire. */
export function glowTexture() {
	if (glowPicture) return glowPicture;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 64;
	const context = canvas.getContext('2d')!;
	const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
	gradient.addColorStop(0, 'rgba(255,255,255,1)');
	gradient.addColorStop(0.25, 'rgba(255,255,255,0.55)');
	gradient.addColorStop(0.6, 'rgba(255,255,255,0.12)');
	gradient.addColorStop(1, 'rgba(255,255,255,0)');
	context.fillStyle = gradient;
	context.fillRect(0, 0, 64, 64);
	return (glowPicture = toTexture(canvas));
}

/** The volcano's cone as built: half its width at the crater and at its foot, and its height. */
const VOLCANO = { top: 0.9, bottom: 4.2, height: 4.2 };

/** How hot the volcano is: how strongly its fire glows over the crater, how big it is, and how bright its lava is. */
type Heat = { opacity: number; size: number; lava: number };

/** The volcano by itself, smouldering. */
const SMOULDERING: Heat = { opacity: 0.55, size: 3.2, lava: 1 };

/** How long it rests after an eruption, in seconds, before a touch makes it erupt again. */
const VOLCANO_REST = 8;

/** A stream of lava down the volcano's side, facing the children, from the crater about halfway down. */
function lavaStream(angle: number, length: number, random: () => number) {
	const { top, bottom, height } = VOLCANO;
	const positions: number[] = [];
	const colours: number[] = [];
	const hot = new THREE.Color('#ffd25a');
	const cool = new THREE.Color('#c8321e');
	const steps = 8;
	let wander = 0;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const y = height * (1 - t * length);
		const radius = top + ((bottom - top) * (height - y)) / height + 0.03;
		wander += (random() - 0.5) * 0.08;
		const width = (0.09 + 0.05 * Math.sin(t * 7)) * (1 - t * 0.6) * (radius / 2);
		for (const side of [-1, 1]) {
			const a = angle + wander + (side * width) / radius;
			positions.push(Math.sin(a) * radius, y, Math.cos(a) * radius);
			const c = hot.clone().lerp(cool, t);
			colours.push(c.r, c.g, c.b);
		}
	}
	const index: number[] = [];
	for (let i = 0; i < steps; i++)
		index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.setIndex(index);
	return geometry;
}

/**
 * The volcano, which owns its heat as a world's mood owns its darkness (mood.ts): an eruption that comes by itself and
 * the one the children are waking may both be on, so each says how hot under a name of its own, and the hottest shows.
 */
export class Volcano {
	readonly object = new THREE.Group();
	/** The crater's middle, in the world. */
	readonly crater = new THREE.Vector3(0, VOLCANO.height, 0);
	/** Its size in the world: 1 as built. */
	scale = 1;
	/** Until when it rests after an eruption, in the world's seconds, so a touch can't keep it erupting. */
	private rested = 0;
	private readonly lava = new THREE.MeshBasicMaterial({
		vertexColors: true,
		side: THREE.DoubleSide
	});
	private readonly fire: THREE.Sprite;
	private readonly heats = new Map<string, Heat>();

	constructor(colour: string, glow: string, random: () => number) {
		const { top, bottom, height } = VOLCANO;
		const cone = new THREE.Mesh(
			new THREE.CylinderGeometry(top, bottom, height, 12, 1, true),
			lambert(colour)
		);
		cone.position.y = height / 2;
		const rim = new THREE.Mesh(new THREE.TorusGeometry(top, 0.13, 5, 12), lambert(colour));
		rim.rotation.x = Math.PI / 2;
		rim.position.y = height;
		this.object.add(cone, rim);
		for (const [angle, length] of [
			[-0.35, 0.55],
			[0.12, 0.38],
			[0.5, 0.48]
		])
			this.object.add(new THREE.Mesh(lavaStream(angle, length, random), this.lava));
		this.fire = new THREE.Sprite(
			new THREE.SpriteMaterial({
				map: glowTexture(),
				color: glow,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				transparent: true
			})
		);
		this.fire.position.y = height + 0.35;
		this.object.add(this.fire);
		this.show();
	}

	/** Half its cone's width in the world, `down` of the way from its crater (0) to its foot (1). */
	radius(down: number) {
		return (VOLCANO.top + (VOLCANO.bottom - VOLCANO.top) * down) * this.scale;
	}

	/** How hot `name` has it now; with no heat, `name` lets go of it. */
	heat(name: string, heat?: Heat) {
		if (heat) this.heats.set(name, heat);
		else this.heats.delete(name);
		this.show();
	}

	/** An eruption is over `now`, in the world's seconds: it rests a while. */
	rest(now: number) {
		this.rested = now + VOLCANO_REST;
	}

	resting(now: number) {
		return now < this.rested;
	}

	private show() {
		const hottest = { ...SMOULDERING };
		for (const { opacity, size, lava } of this.heats.values()) {
			hottest.opacity = Math.max(hottest.opacity, opacity);
			hottest.size = Math.max(hottest.size, size);
			hottest.lava = Math.max(hottest.lava, lava);
		}
		this.fire.material.opacity = Math.min(1, hottest.opacity);
		this.fire.scale.setScalar(hottest.size);
		this.lava.color.setScalar(hottest.lava);
	}
}

function planet(colours: string[], ring: string | undefined, random: () => number) {
	const group = new THREE.Group();
	const geometry = new THREE.SphereGeometry(1, 24, 16);
	const position = geometry.getAttribute('position');
	const palette = colours.map((c) => new THREE.Color(c));
	const out: number[] = [];
	const bands = 3 + Math.floor(random() * 4);
	for (let i = 0; i < position.count; i++) {
		const y = position.getY(i);
		const t = (Math.sin(y * bands * 1.7 + random() * 0.15) * 0.5 + 0.5) * (palette.length - 1);
		const c = palette[Math.floor(t)]
			.clone()
			.lerp(palette[Math.min(palette.length - 1, Math.floor(t) + 1)], t % 1);
		out.push(c.r, c.g, c.b);
	}
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
	group.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true })));
	if (ring) {
		const band = new THREE.Mesh(
			new THREE.RingGeometry(1.35, 1.9, 40),
			new THREE.MeshBasicMaterial({
				color: ring,
				side: THREE.DoubleSide,
				transparent: true,
				opacity: 0.75,
				// It's flat, so its two sides needn't be drawn one after the other.
				forceSinglePass: true
			})
		);
		band.rotation.set(Math.PI / 2 - 0.35, 0.3, 0);
		group.add(band);
	}
	return group;
}

function igloo(colour: string) {
	const group = new THREE.Group();
	const ice = lambert(colour);
	const dome = new THREE.Mesh(
		new THREE.SphereGeometry(1.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
		ice
	);
	group.add(dome);
	const door = new THREE.Mesh(
		new THREE.CylinderGeometry(0.45, 0.45, 0.8, 10, 1, false, 0, Math.PI),
		ice
	);
	door.rotation.set(Math.PI / 2, 0, Math.PI / 2);
	door.position.set(0, 0, 1.15);
	group.add(door);
	const dark = new THREE.Mesh(
		new THREE.CircleGeometry(0.32, 10, 0, Math.PI),
		new THREE.MeshBasicMaterial({ color: '#2a3a55' })
	);
	dark.position.set(0, 0.02, 1.56);
	group.add(dark);
	return group;
}

/** How much each kind of prop sways in the wind, if it does: tall thin things the most. */
const SWAY: Partial<Record<Prop['kind'], { sway: number; lean: number }>> = {
	pine: { sway: 0.012, lean: 0.12 },
	tree: { sway: 0.016, lean: 0.13 },
	palm: { sway: 0.03, lean: 0.17 },
	reed: { sway: 0.05, lean: 0.3 },
	fern: { sway: 0.04, lean: 0.2 },
	bush: { sway: 0.012, lean: 0.06 },
	mushroom: { sway: 0.006, lean: 0.03 }
};

/**
 * A prop that sways a little all the time, each at its own pace, and leans with a wind, by as much as `lean`
 * (radians) in a gust, so the whole forest bends.
 */
type Swaying = {
	object: THREE.Object3D;
	sway: number;
	lean: number;
	phase: number;
	pace: number;
};

/** A planet, floating slowly up and down where it is. */
type Floating = { object: THREE.Object3D; y: number; phase: number };

export type Props = {
	group: THREE.Group;
	/** Every prop, as the world describes it and as it stands. */
	placed: { prop: Prop; object: THREE.Object3D }[];
	swaying: Swaying[];
	/** How many times as much as by themselves the props lean in a wind, and sway: more in a storm. */
	gale: { lean: number; sway: number };
	floating: Floating[];
	volcano?: Volcano;
};

/** `random` places and shapes the props; `life` gives what's added since (lava, swaying) so the layout keeps. */
function build(prop: Prop, random: () => number, life: () => number): THREE.Object3D | Volcano {
	switch (prop.kind) {
		case 'pine':
			return pine(prop.colour, prop.snow ?? false, random);
		case 'tree':
			return tree(prop.colour, prop.trunk, random);
		case 'palm':
			return palm(prop.colour, random);
		case 'bush':
			return bush(prop.colour, random);
		case 'rock':
			return rock(prop.colour, random);
		case 'reed':
			return reed(prop.colour, random);
		case 'lily':
			return lily(prop.colour, prop.flower, random);
		case 'fern':
			return fern(prop.colour, random);
		case 'mushroom':
			return mushroom(prop.colour, random);
		case 'volcano':
			return new Volcano(prop.colour, prop.glow, life);
		case 'planet':
			return planet(prop.colours, prop.ring, random);
		case 'igloo':
			return igloo(prop.colour);
	}
}

/**
 * The paints of the props' plain parts, those of one colour, once they're baked: for solid ones, and for thin ones
 * seen from both sides. What shines by itself or has colours of its own (lava, a planet, an igloo's dark door) keeps
 * its own.
 */
const propPaints = () =>
	[THREE.FrontSide, THREE.DoubleSide].map((side) =>
		lambert('#ffffff', { vertexColors: true, side })
	);

const plain =
	(side: THREE.Side) =>
	({ material }: THREE.Mesh) =>
		material instanceof THREE.MeshLambertMaterial &&
		!material.vertexColors &&
		material.side === side;

/** What the camera sees: how far in front it is, and half the width and half the height of the view at a depth. */
type Frame = {
	camera: THREE.Camera;
	halfWidth(z: number): number;
	halfHeight(z: number): number;
};

/**
 * How much room a planet would have on the screen, in the screen's half-heights: the least gap between it and
 * the planets already there, and the sun with its glow. Space's camera looks straight ahead from the height 0.
 */
function room(
	at: THREE.Vector3,
	reach: number,
	planets: { x: number; y: number; r: number }[],
	sun: SceneConfig['sky']['sun'],
	frame: Frame
) {
	const half = frame.halfHeight(at.z);
	const aspect = frame.halfWidth(at.z) / half;
	const disc = { x: at.x / half, y: at.y / half, r: reach / half };
	const glow = { x: (sun.x * 2 - 1) * aspect, y: 1 - sun.y * 2, r: sun.size * 2 * 2.5 };
	let gap = Infinity;
	for (const other of [...planets, glow])
		gap = Math.min(gap, Math.hypot(disc.x - other.x, disc.y - other.y) - disc.r - other.r - 0.06);
	return { gap, disc };
}

/**
 * Scatters the props: most at the back, behind where the creatures go, a few at the sides in front, to frame
 * the scene. Water plants keep to the water; planets float far off in space, apart from each other and from
 * the sun, so none seems to bump into another. The volcano faces the children with its lava. The layout comes
 * from a seeded random, the same each time; how props sway comes from another, so it leaves the layout alone.
 */
export function props({ props: list = [], water, sky }: SceneConfig, frame: Frame): Props {
	const halfWidth = (z: number) => frame.halfWidth(z);
	const made: Props = {
		group: new THREE.Group(),
		placed: [],
		swaying: [],
		gale: { lean: 1, sway: 1 },
		floating: []
	};
	const planets: { x: number; y: number; r: number }[] = [];
	const random = mulberry(41);
	const life = mulberry(43);
	const paints = propPaints();
	for (const prop of list) {
		for (let i = 0; i < prop.count; i++) {
			const built = build(prop, random, life);
			const object = built instanceof Volcano ? built.object : built;
			// A drawing or two for the graphics, not one for each part.
			for (const paint of paints) flatten(object, paint, plain(paint.side));
			let x: number;
			let z: number;
			let y = GROUND;
			if (prop.kind === 'planet') {
				// The first place that leaves room, or, if none of a few dozen does, the roomiest.
				const reach = prop.ring ? 1.95 : 1.05;
				let best:
					{ at: THREE.Vector3; scale: number; gap: number; disc: (typeof planets)[0] } | undefined;
				for (let attempt = 0; attempt < 40 && !(best && best.gap > 0); attempt++) {
					const depth = -14 - random() * 16;
					const at = new THREE.Vector3(
						(random() * 2 - 1) * halfWidth(depth) * 0.9,
						(random() - 0.4) * 7,
						depth
					);
					const scale = 0.8 + random() * 2.2;
					const { gap, disc } = room(at, reach * scale, planets, sky.sun, frame);
					if (!best || gap > best.gap) best = { at, scale, gap, disc };
				}
				({ x, y, z } = best!.at);
				planets.push(best!.disc);
				object.scale.setScalar(best!.scale);
				object.rotation.set(random(), random() * 6, random() * 0.5);
			} else if ((prop.kind === 'lily' || prop.kind === 'reed') && water) {
				const { from, to } = water;
				const near = prop.kind === 'reed' && random() >= 0.5;
				z =
					prop.kind === 'reed'
						? (near ? to : from) + (random() - 0.5) * 0.6
						: from + random() * (to - from);
				// Reeds on the near bank keep to the sides, out of the way of the creatures in the middle.
				const r = random();
				x = near
					? (r < 0.5 ? -1 : 1) * halfWidth(z) * (0.55 + (r % 0.5) * 1.1)
					: (r * 2 - 1) * halfWidth(z) * 1.05;
				object.scale.setScalar(0.8 + random() * 0.5);
			} else if (prop.kind === 'volcano') {
				z = -16 - random() * 4;
				x = (random() < 0.5 ? -1 : 1) * halfWidth(z) * (0.35 + random() * 0.3);
				object.scale.setScalar(1.3 + random() * 0.5);
			} else if (random() < 0.22) {
				// In front, at the sides.
				z = 1 + random() * 3;
				x = (random() < 0.5 ? -1 : 1) * halfWidth(z) * (0.82 + random() * 0.35);
				object.scale.setScalar(0.8 + random() * 0.6);
			} else {
				z = -6.5 - random() * 9;
				x = (random() * 2 - 1) * halfWidth(z) * 1.1;
				object.scale.setScalar(0.8 + random() * 0.9);
			}
			if (prop.kind !== 'planet') {
				const turn = random() * Math.PI * 2;
				// The volcano turns its lava towards the children.
				object.rotation.y =
					prop.kind === 'volcano' ? Math.atan2(-x, frame.camera.position.z - z) : turn;
			}
			object.position.set(x, y, z);
			made.group.add(object);
			made.placed.push({ prop, object });
			const sway = SWAY[prop.kind];
			if (sway) {
				// Leaning sideways in the world, whichever way it was turned.
				object.rotation.order = 'ZYX';
				made.swaying.push({ object, ...sway, phase: life() * 10, pace: 0.6 + life() * 0.5 });
			}
			if (prop.kind === 'planet') made.floating.push({ object, y, phase: life() * 10 });
			if (built instanceof Volcano) {
				built.scale = object.scale.x;
				built.crater.multiplyScalar(built.scale).add(object.position);
				made.volcano ??= built;
			}
		}
	}
	return made;
}

/**
 * The scenery's own life, every frame: props sway, more in a `wind` (a finger's or a gust's, about −4 to 4), and
 * lean with it, and planets float up and down.
 */
export function stir(scenery: Props, time: number, wind: number) {
	const strength = Math.min(1, Math.abs(wind) / 3);
	const { swaying, gale } = scenery;
	for (const { object, sway, lean, phase, pace } of swaying)
		object.rotation.z =
			sway * gale.sway * Math.sin(time * pace + phase) * (1 + strength * 2.5) -
			// Away from the wind, and fluttering in it.
			Math.sign(wind) *
				strength *
				(lean * gale.lean) *
				(0.85 + 0.15 * Math.sin(time * pace * 5 + phase));
	for (const { object, y, phase } of scenery.floating)
		object.position.y = y + Math.sin(time * 0.22 + phase) * 0.22;
}
