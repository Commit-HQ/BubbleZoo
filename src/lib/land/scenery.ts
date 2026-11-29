// PROTOTYPE (branch prototip/svjetovi). A land world's scenery, built from its plain description
// (SceneConfig): the sky, rows of hills, the ground, a strip of water, and props scattered around where the
// creatures play, all simple low-poly shapes that a smart board draws easily. The props are placed with a
// seeded random, so a world looks the same each time it opens.

import * as THREE from 'three';
import type { Prop, SceneConfig } from '#lib/worlds/types.ts';

/** The ground's height in a land world. */
export const GROUND = -3;

export function mulberry(seed: number) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const lambert = (
	colour: THREE.ColorRepresentation,
	options: THREE.MeshLambertMaterialParameters = {}
) => new THREE.MeshLambertMaterial({ color: colour, flatShading: true, ...options });

/** The sky as one picture behind everything: its colours, a sun or a moon (a '#rrggbb' colour), and still stars. */
export function sky(config: SceneConfig['sky'], horizon = true) {
	const width = 1024;
	const big = document.createElement('canvas');
	big.width = width;
	big.height = 512;
	const context = big.getContext('2d')!;
	const gradient = context.createLinearGradient(0, 0, 0, 512);
	gradient.addColorStop(0, config.top);
	gradient.addColorStop(1, config.horizon);
	context.fillStyle = gradient;
	context.fillRect(0, 0, width, 512);
	const random = mulberry(7);
	for (let i = 0; i < (config.stars ?? 0) * 500; i++) {
		// Over a horizon, stars fade towards it; in space, where there's none, they're everywhere.
		const y = random() * (horizon ? 400 : 512);
		context.globalAlpha = (0.3 + random() * 0.7) * (horizon ? 1 - y / 450 : 1);
		context.fillStyle = '#ffffff';
		const r = random() < 0.08 ? 1.6 : 0.8;
		context.beginPath();
		context.arc(random() * width, y, r, 0, Math.PI * 2);
		context.fill();
	}
	context.globalAlpha = 1;
	if (config.sun) {
		const { x, y, colour, size } = config.sun;
		const cx = x * width;
		const cy = y * 512;
		const glow = context.createRadialGradient(cx, cy, 0, cx, cy, size * 4);
		glow.addColorStop(0, colour);
		glow.addColorStop(0.25, colour);
		glow.addColorStop(0.26, `${colour}66`);
		glow.addColorStop(1, `${colour}00`);
		context.fillStyle = glow;
		context.fillRect(cx - size * 4, cy - size * 4, size * 8, size * 8);
	}
	const texture = new THREE.CanvasTexture(big);
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

/** The ground: a wide plane, its colour fading from near to far, with speckles and gentle bumps far away. */
export function ground(config: NonNullable<SceneConfig['ground']>) {
	const geometry = new THREE.PlaneGeometry(140, 70, 70, 35);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, GROUND, -20);
	const near = new THREE.Color(config.near);
	const far = new THREE.Color(config.far);
	const speckle = new THREE.Color(config.speckles ?? config.near);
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
		const colour = near.clone().lerp(far, Math.min(1, Math.max(0, (3 - z) / 30)));
		if (random() < 0.18) colour.lerp(speckle, 0.6);
		colours.push(colour.r, colour.g, colour.b);
	}
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.computeVertexNormals();
	return new THREE.Mesh(geometry, lambert('#ffffff', { vertexColors: true }));
}

/** Rows of hills on the horizon, the farthest palest, with snowy tops if asked. */
export function hills(config: NonNullable<SceneConfig['hills']>) {
	const group = new THREE.Group();
	const random = mulberry(23);
	config.colours.forEach((colour, row) => {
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
		const mesh = new THREE.Mesh(
			geometry,
			new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })
		);
		mesh.position.z = z;
		group.add(mesh);
	});
	return group;
}

const waterVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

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
	const depth = Math.abs(config.to - config.from);
	const geometry = new THREE.PlaneGeometry(140, depth, 1, 1);
	geometry.rotateX(-Math.PI / 2);
	geometry.translate(0, GROUND + 0.03, (config.from + config.to) / 2);
	const material = new THREE.ShaderMaterial({
		vertexShader: waterVertex,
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

// Props, each standing on y = 0 at its own origin, about one to three units tall.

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

function lily(colour: string, flower: string | undefined, random: () => number) {
	const group = new THREE.Group();
	const pad = new THREE.Mesh(
		new THREE.CircleGeometry(0.45 + random() * 0.2, 14, 0.4, Math.PI * 2 - 0.5),
		lambert(colour, { side: THREE.DoubleSide })
	);
	pad.rotation.x = -Math.PI / 2;
	pad.rotation.z = random() * 6;
	pad.position.y = 0.05;
	group.add(pad);
	if (flower && random() < 0.6) {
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

function volcano(colour: string, glow: string) {
	const group = new THREE.Group();
	const cone = new THREE.Mesh(
		new THREE.CylinderGeometry(0.9, 4.2, 4.2, 10, 1, true),
		lambert(colour)
	);
	cone.position.y = 2.1;
	group.add(cone);
	const lava = new THREE.Mesh(
		new THREE.CircleGeometry(0.9, 10),
		new THREE.MeshBasicMaterial({ color: glow })
	);
	lava.rotation.x = -Math.PI / 2;
	lava.position.y = 4.15;
	group.add(lava);
	return group;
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
				opacity: 0.75
			})
		);
		band.rotation.set(Math.PI / 2 - 0.35, 0.3, 0);
		group.add(band);
	}
	return group;
}

function snowman(colour: string) {
	const group = new THREE.Group();
	const snow = lambert(colour);
	[0.55, 0.4, 0.28].forEach((r, i) => {
		const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), snow);
		ball.position.y = [0.5, 1.25, 1.83][i];
		group.add(ball);
	});
	const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), lambert('#ff8a3d'));
	nose.position.set(0, 1.83, 0.38);
	nose.rotation.x = Math.PI / 2;
	group.add(nose);
	const coal = lambert('#222222');
	for (const x of [-0.1, 0.1]) {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), coal);
		eye.position.set(x, 1.92, 0.25);
		group.add(eye);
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

function build(prop: Prop, random: () => number): THREE.Object3D {
	switch (prop.kind) {
		case 'pine':
			return pine(prop.colour, prop.snow ?? false, random);
		case 'tree':
			return tree(prop.colour, prop.trunk ?? '#6b4a2f', random);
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
			return volcano(prop.colour, prop.glow);
		case 'planet':
			return planet(prop.colours, prop.ring, random);
		case 'snowman':
			return snowman(prop.colour);
		case 'igloo':
			return igloo(prop.colour);
	}
}

/**
 * Scatters the props: most at the back, behind where the creatures go, a few at the sides in front, to frame
 * the scene. Water plants keep to the water; planets float far off in space.
 */
export function props(
	list: SceneConfig['props'],
	halfWidth: (z: number) => number,
	water: SceneConfig['water'],
	space: boolean
) {
	const group = new THREE.Group();
	const random = mulberry(41);
	for (const prop of list ?? []) {
		for (let i = 0; i < prop.count; i++) {
			const object = build(prop, random);
			let x: number;
			let z: number;
			let y = GROUND;
			if (space || prop.kind === 'planet') {
				z = -14 - random() * 16;
				x = (random() * 2 - 1) * halfWidth(z) * 0.9;
				y = (random() - 0.4) * 7;
				object.scale.setScalar(0.8 + random() * 2.2);
				object.rotation.set(random(), random() * 6, random() * 0.5);
			} else if ((prop.kind === 'lily' || prop.kind === 'reed') && water) {
				const lo = Math.min(water.from, water.to);
				const hi = Math.max(water.from, water.to);
				const near = prop.kind === 'reed' && random() >= 0.5;
				z =
					prop.kind === 'reed'
						? (near ? hi : lo) + (random() - 0.5) * 0.6
						: lo + random() * (hi - lo);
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
			if (!(space || prop.kind === 'planet')) object.rotation.y = random() * Math.PI * 2;
			object.position.set(x, y, z);
			group.add(object);
		}
	}
	return group;
}
