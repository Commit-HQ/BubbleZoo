// The sea around the creatures: a background with depth and sun rays, the surface seen from below, sand
// with caustics, kelp that sways (and bends to follow a finger, and sways harder as a whirlpool gathers), rocks
// with corals and tiny particles in the water (marine snow), which glow at night, when the moon shines through the
// surface. All of it is simple shaders, so it runs on a weaker smart board too.

import * as THREE from 'three';
import { FLOOR, nightGlsl, SURFACE, water, waterGlsl } from './water.ts';

const background = {
	vertexShader: /* glsl */ `
		varying vec2 vNdc;
		void main() {
			vNdc = position.xy;
			gl_Position = vec4(position.xy, 0.9999, 1.0);
		}`,
	fragmentShader: /* glsl */ `
		${waterGlsl}
		uniform vec2 uView;
		varying vec2 vNdc;
		void main() {
			float y = cameraPosition.y + vNdc.y * uView.y * 24.0;
			vec3 colour = waterColour(y);
			// Sun rays: slanted, slowly swaying, brighter towards the surface.
			float x = vNdc.x * uView.x;
			float rays = 0.0;
			for (int i = 0; i < 5; i++) {
				float f = float(i);
				float centre = -1.4 + f * 0.7 + 0.08 * sin(uTime * 0.13 + f * 1.7);
				float d = abs(x - centre + (1.0 - vNdc.y) * 0.22);
				float width = 0.05 + 0.06 * (1.0 - vNdc.y) + 0.02 * sin(f * 3.1);
				rays += smoothstep(width, 0.0, d) * (0.55 + 0.45 * sin(uTime * 0.35 + f * 2.3));
			}
			colour += uTop * rays * 0.16 * smoothstep(-0.6, 1.0, vNdc.y) * (1.0 - nightAt(y));
			gl_FragColor = vec4(colour, 1.0);
			#include <colorspace_fragment>
		}`
};

const sand = {
	vertexShader: /* glsl */ `
		varying vec3 vWorld;
		void main() {
			vec4 world = modelMatrix * vec4(position, 1.0);
			vWorld = world.xyz;
			gl_Position = projectionMatrix * viewMatrix * world;
		}`,
	fragmentShader: /* glsl */ `
		${waterGlsl}
		varying vec3 vWorld;
		float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
		void main() {
			vec2 p = vWorld.xz;
			float ripple = sin(p.x * 2.6 + sin(p.y * 1.1) * 1.8 + sin(p.x * 0.7) * 0.8) * 0.5 + 0.5;
			float grain = hash(floor(p * 60.0));
			vec3 colour = vec3(0.62, 0.55, 0.38) * (0.62 + 0.18 * ripple + 0.06 * grain);
			colour *= vec3(0.62, 0.86, 1.0);
			colour += caustic(p * 0.22, uTime * 0.55) * vec3(0.55, 0.85, 0.95) * 0.65;
			gl_FragColor = vec4(underwater(colour, vWorld, 1.0), 1.0);
			#include <colorspace_fragment>
		}`
};

const surface = {
	vertexShader: sand.vertexShader,
	fragmentShader: /* glsl */ `
		${waterGlsl}
		varying vec3 vWorld;
		// Where the moon is, seen from the camera, as the background measures it: up and to the right.
		const vec2 MOON = vec2(0.29, 0.235);
		void main() {
			vec2 p = vWorld.xz;
			float waves = caustic(p * 0.12 + vec2(uTime * 0.01, 0.0), uTime * 0.4);
			vec3 colour = mix(uTop, vec3(0.85, 0.97, 1.0), 0.35 + waves * 0.65);
			// At night the moon shines through the surface, its edge wobbling with the waves.
			vec3 d = vWorld - cameraPosition;
			vec2 seen = d.xy / -d.z - MOON;
			float r = length(seen) + 0.0012 * sin(atan(seen.y, seen.x) * 3.0 + uTime * 1.2);
			float moon = smoothstep(0.04, 0.036, r) + pow(smoothstep(0.14, 0.0, r), 2.0) * 0.3;
			moon *= smoothstep(0.25, 1.0, nightAt(vWorld));
			gl_FragColor = vec4(underwater(colour, vWorld, 1.0) + vec3(1.0, 0.95, 0.8) * moon, 1.0);
			#include <colorspace_fragment>
		}`
};

const kelp = {
	vertexShader: /* glsl */ `
		uniform float uTime;
		uniform vec3 uCurrent;
		uniform float uStir;
		attribute vec3 aBase;
		attribute vec4 aShape;
		varying vec3 vWorld;
		varying float vT;
		varying float vSide;
		varying float vTint;
		void main() {
			float t = aShape.x;
			float side = aShape.y;
			float phase = aShape.z;
			float height = aShape.w;
			float width = position.x;
			float sway = sin(uTime * 0.7 + phase + t * 2.2) * 0.45 * t * t + sin(uTime * 1.7 + phase * 1.3 + t * 4.0) * 0.07 * t;
			float near = exp(-pow((aBase.x - uCurrent.y) / 3.5, 2.0));
			sway *= 1.0 + uStir * 1.4;
			sway += sin(uTime * 2.6 + phase * 1.7 + t * 5.0) * 0.12 * uStir * t;
			sway += uCurrent.x * near * t * t * 1.6;
			float leaf = width * (0.35 + 0.65 * sin(3.14159 * min(1.0, t * 1.15 + 0.05))) * (0.8 + 0.2 * sin(t * 17.0 + phase));
			float twist = phase + t * 1.6 + sin(uTime * 0.5 + phase) * 0.3;
			vec3 p = aBase + vec3(sway + side * leaf * 0.5 * cos(twist), t * height, side * leaf * 0.5 * sin(twist));
			vWorld = p;
			vT = t;
			vSide = side;
			vTint = fract(phase * 0.37);
			gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
		}`,
	fragmentShader: /* glsl */ `
		${waterGlsl}
		varying vec3 vWorld;
		varying float vT;
		varying float vSide;
		varying float vTint;
		void main() {
			vec3 dark = mix(vec3(0.03, 0.2, 0.12), vec3(0.12, 0.16, 0.05), vTint);
			vec3 light = mix(vec3(0.22, 0.62, 0.25), vec3(0.55, 0.62, 0.12), vTint);
			vec3 colour = mix(dark, light, smoothstep(0.0, 0.9, vT));
			colour *= 0.8 + 0.25 * (1.0 - abs(vSide));
			colour += caustic(vWorld.xz * 0.3 + vWorld.y * 0.05, uTime * 0.6) * 0.18 * vT;
			gl_FragColor = vec4(underwater(colour, vWorld, 1.0), 1.0);
			#include <colorspace_fragment>
		}`
};

const rock = {
	vertexShader: /* glsl */ `
		attribute vec3 color;
		varying vec3 vWorld;
		varying vec3 vNormal;
		varying vec3 vColour;
		void main() {
			vec4 world = modelMatrix * vec4(position, 1.0);
			vWorld = world.xyz;
			vNormal = normalize(mat3(modelMatrix) * normal);
			vColour = color;
			gl_Position = projectionMatrix * viewMatrix * world;
		}`,
	fragmentShader: /* glsl */ `
		${waterGlsl}
		varying vec3 vWorld;
		varying vec3 vNormal;
		varying vec3 vColour;
		void main() {
			vec3 n = normalize(vNormal);
			float light = 0.45 + 0.55 * clamp(dot(n, normalize(vec3(0.3, 1.0, 0.4))), 0.0, 1.0);
			vec3 colour = vColour * light;
			colour += vColour * caustic(vWorld.xz * 0.3, uTime * 0.6) * smoothstep(0.2, 1.0, n.y) * 0.6;
			gl_FragColor = vec4(underwater(colour, vWorld, 1.0), 1.0);
			#include <colorspace_fragment>
		}`
};

const snow = {
	vertexShader: /* glsl */ `
		uniform float uTime;
		uniform float uScale;
		attribute float aSeed;
		varying float vAlpha;
		varying float vNight;
		${nightGlsl}
		void main() {
			vec3 p = position;
			p.y = ${FLOOR.toFixed(2)} + mod(p.y - uTime * (0.05 + 0.05 * aSeed) - ${FLOOR.toFixed(2)}, ${(SURFACE - FLOOR).toFixed(2)});
			p.x += sin(uTime * 0.3 + aSeed * 20.0) * 0.25;
			vec4 view = viewMatrix * vec4(p, 1.0);
			vAlpha = 0.35 + 0.4 * aSeed;
			// At night they glow, each twinkling in its own time.
			vNight = nightAt(p);
			vAlpha *= 1.0 + vNight * (0.3 + 0.5 * sin(uTime * 2.2 + aSeed * 40.0));
			gl_PointSize = (0.025 + 0.03 * aSeed) * (1.0 + vNight * 0.5) * uScale / max(0.5, -view.z);
			gl_Position = projectionMatrix * view;
		}`,
	fragmentShader: /* glsl */ `
		varying float vAlpha;
		varying float vNight;
		void main() {
			float r = length(gl_PointCoord * 2.0 - 1.0);
			vec3 colour = mix(vec3(0.85, 0.95, 1.0), vec3(0.45, 1.0, 0.85), vNight);
			gl_FragColor = vec4(colour, smoothstep(1.0, 0.2, r) * min(1.0, vAlpha));
		}`
};

const shaft = {
	vertexShader: /* glsl */ `
		varying vec2 vUv;
		varying vec3 vWorld;
		void main() {
			vUv = uv;
			vec4 world = modelMatrix * vec4(position, 1.0);
			vWorld = world.xyz;
			gl_Position = projectionMatrix * viewMatrix * world;
		}`,
	fragmentShader: /* glsl */ `
		uniform float uTime;
		uniform float uSeed;
		varying vec2 vUv;
		varying vec3 vWorld;
		${nightGlsl}
		void main() {
			float edge = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
			float fade = smoothstep(0.0, 0.85, vUv.y);
			float flicker = 0.6 + 0.4 * sin(uTime * 0.5 + uSeed * 6.0 + vUv.y * 2.0);
			float day = 1.0 - nightAt(vWorld);
			gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) * edge * fade * flicker * day * 0.09, 1.0);
		}`
};

function mulberry(seed: number) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export class Ocean {
	readonly group = new THREE.Group();
	/** A finger's current, for the kelp: x is its strength, left or right, and y is where the finger is. */
	readonly current = new THREE.Vector3();
	/** How hard the kelp sways as a whirlpool gathers, 0 as usual (together-whirlpool.ts). */
	readonly stir = { value: 0 };
	private readonly uniforms = {
		...water,
		uView: { value: new THREE.Vector2(1.7, 0.36) },
		uCurrent: { value: this.current },
		uStir: this.stir,
		uScale: { value: 500 }
	};
	private kelp?: THREE.Mesh;
	private rocks?: THREE.Group;
	private shafts?: THREE.Group;
	private readonly materials: THREE.Material[] = [];
	/** The kelp's, the rocks' and the shafts' paints, made again with them for each screen size. */
	private laid: THREE.Material[] = [];

	constructor() {
		const make = (
			shader: { vertexShader: string; fragmentShader: string },
			options: THREE.ShaderMaterialParameters = {}
		) => {
			const material = new THREE.ShaderMaterial({ ...shader, uniforms: this.uniforms, ...options });
			this.materials.push(material);
			return material;
		};
		const back = new THREE.Mesh(
			new THREE.PlaneGeometry(2, 2),
			make(background, { depthTest: false, depthWrite: false })
		);
		back.frustumCulled = false;
		back.renderOrder = -10;
		this.group.add(back);

		const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), make(sand));
		floor.rotation.x = -Math.PI / 2;
		floor.position.set(0, FLOOR, -18);
		this.group.add(floor);

		const top = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), make(surface));
		top.rotation.x = Math.PI / 2;
		top.position.set(0, SURFACE, -18);
		this.group.add(top);

		const count = 700;
		const positions = new Float32Array(count * 3);
		const seeds = new Float32Array(count);
		const random = mulberry(7);
		for (let i = 0; i < count; i++) {
			positions.set(
				[(random() - 0.5) * 40, FLOOR + random() * (SURFACE - FLOOR), -16 + random() * 20],
				i * 3
			);
			seeds[i] = random();
		}
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
		geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
		const particles = new THREE.Points(
			geometry,
			make(snow, { transparent: true, depthWrite: false })
		);
		particles.frustumCulled = false;
		this.group.add(particles);
	}

	setView(tanHalfFov: number, aspect: number, pixelsPerUnit: number) {
		this.uniforms.uView.value.set(tanHalfFov * aspect, tanHalfFov);
		this.uniforms.uScale.value = pixelsPerUnit;
	}

	/** Lays out kelp, rocks and shafts for the screen's width: at the sides and back, never in the middle. */
	layout(halfWidth: (z: number) => number) {
		for (const object of [this.kelp, this.rocks, this.shafts]) {
			object?.removeFromParent();
			object?.traverse((child) => (child as THREE.Mesh).geometry?.dispose());
		}
		// A board that can't keep up lays the sea out again each time it lowers its resolution, so the old paints go.
		for (const material of this.laid) material.dispose();
		this.laid = [];
		const random = mulberry(42);
		const make = (
			shader: { vertexShader: string; fragmentShader: string },
			options: THREE.ShaderMaterialParameters = {}
		) => {
			const material = new THREE.ShaderMaterial({ ...shader, uniforms: this.uniforms, ...options });
			this.laid.push(material);
			return material;
		};

		// Kelp.
		const plants: { x: number; z: number; height: number; width: number }[] = [];
		for (let i = 0; i < 16; i++) {
			const z = -13 + random() * 7;
			const half = halfWidth(z);
			plants.push({
				x: (random() * 2 - 1) * half * 0.95,
				z,
				height: 4 + random() * 4.5,
				width: 0.35 + random() * 0.3
			});
		}
		for (const side of [-1, 1]) {
			for (let i = 0; i < 6; i++) {
				const z = -4 + random() * 4.5;
				const half = halfWidth(z);
				plants.push({
					x: side * (half - random() * 2.2),
					z,
					height: 3 + random() * 4.5,
					width: 0.3 + random() * 0.25
				});
			}
		}
		const segments = 26;
		const position: number[] = [];
		const base: number[] = [];
		const shape: number[] = [];
		const index: number[] = [];
		for (const plant of plants) {
			const phase = random() * 6.28;
			const first = position.length / 3;
			for (let s = 0; s <= segments; s++) {
				const t = s / segments;
				for (const side of [-1, 1]) {
					position.push(plant.width, 0, 0);
					base.push(plant.x, FLOOR - 0.1, plant.z);
					shape.push(t, side, phase, plant.height);
				}
				if (s < segments) {
					const a = first + s * 2;
					index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
				}
			}
		}
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
		geometry.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 3));
		geometry.setAttribute('aShape', new THREE.Float32BufferAttribute(shape, 4));
		geometry.setIndex(index);
		this.kelp = new THREE.Mesh(geometry, make(kelp, { side: THREE.DoubleSide }));
		this.kelp.frustumCulled = false;
		this.group.add(this.kelp);

		// Rocks and corals.
		this.rocks = new THREE.Group();
		const rockMaterial = make(rock);
		const colours = ['#3d4f7d', '#4c4180', '#2f6c78', '#5a4f8a'].map((hex) => new THREE.Color(hex));
		const coralColours = ['#ff6f91', '#ff9f43', '#ffd166', '#c86bfa', '#ff5a5f'].map(
			(hex) => new THREE.Color(hex)
		);
		const addRock = (x: number, z: number, size: number) => {
			const geometry = new THREE.IcosahedronGeometry(1, 3);
			const p = geometry.getAttribute('position') as THREE.BufferAttribute;
			const colour = colours[Math.floor(random() * colours.length)];
			const tint: number[] = [];
			const seed = random() * 10;
			for (let i = 0; i < p.count; i++) {
				const v = new THREE.Vector3().fromBufferAttribute(p, i);
				const bump =
					1 +
					0.18 * Math.sin(v.x * 3 + seed) * Math.sin(v.y * 4 + seed) +
					0.1 * Math.sin(v.z * 5 + seed * 2);
				v.multiplyScalar(bump);
				p.setXYZ(i, v.x, v.y, v.z);
				const shade = 0.75 + 0.35 * (v.y * 0.5 + 0.5);
				tint.push(colour.r * shade, colour.g * shade, colour.b * shade);
			}
			geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
			geometry.computeVertexNormals();
			const mesh = new THREE.Mesh(geometry, rockMaterial);
			mesh.scale.set(
				size * (1.2 + random() * 0.6),
				size * (0.55 + random() * 0.35),
				size * (0.9 + random() * 0.4)
			);
			mesh.position.set(x, FLOOR + size * 0.1, z);
			mesh.rotation.y = random() * 6;
			this.rocks!.add(mesh);
			// Corals on the rock.
			for (let c = 0; c < 4; c++) {
				const colour = coralColours[Math.floor(random() * coralColours.length)];
				const height = size * (0.35 + random() * 0.45);
				const coral = new THREE.CapsuleGeometry(size * 0.09, height, 4, 8);
				const tint: number[] = [];
				for (let i = 0; i < coral.getAttribute('position').count; i++)
					tint.push(colour.r, colour.g, colour.b);
				coral.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
				const stem = new THREE.Mesh(coral, rockMaterial);
				stem.position.set(
					x + (random() - 0.5) * size * 1.4,
					FLOOR + size * 0.55 + height * 0.3,
					z + (random() - 0.3) * size
				);
				stem.rotation.z = (random() - 0.5) * 0.7;
				this.rocks!.add(stem);
			}
		};
		for (const side of [-1, 1]) {
			addRock(side * (halfWidth(-2) - 0.8), -2.5, 1.3);
			addRock(side * (halfWidth(-9) * 0.75), -9, 2.2);
		}
		addRock(halfWidth(-14) * 0.15, -14, 2.8);
		addRock(-halfWidth(-16) * 0.45, -16, 3.2);
		this.group.add(this.rocks);

		// Shafts of light from the surface.
		this.shafts = new THREE.Group();
		for (let i = 0; i < 6; i++) {
			const material = make(shaft, {
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				side: THREE.DoubleSide
			});
			material.uniforms = { ...this.uniforms, uSeed: { value: random() } };
			const z = -9 + random() * 8;
			const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + random() * 1.4, 16), material);
			plane.position.set((random() * 2 - 1) * halfWidth(z) * 0.9, SURFACE - 6.5, z);
			plane.rotation.z = -0.28 + random() * 0.1;
			this.shafts.add(plane);
		}
		this.group.add(this.shafts);
	}

	update(dt: number) {
		this.current.x *= Math.exp(-dt * 0.9);
	}

	dispose() {
		this.group.traverse((child) => (child as THREE.Mesh).geometry?.dispose());
		for (const material of [...this.materials, ...this.laid]) material.dispose();
	}
}
