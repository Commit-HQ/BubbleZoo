// What happens now and then in the sea, far off, while the children play: a whale swims slowly by, singing,
// and a school of little fish darts past. When is decided in src/lib/worlds/happenings.ts, as for every
// world. Touched, the whale sings and blows bubbles, and the school scatters, then gathers again. Both melt into
// the water's colour with distance, as everything in the sea does (water.ts).

import * as THREE from 'three';
import { blobMesh, free, shapeMesh } from '#lib/engine/cutouts.ts';
import { near, type View } from '#lib/engine/view.ts';
import { between } from '#lib/maths.ts';
import { splash, whaleSong } from '#lib/media/sound.ts';
import { spline, type Pt } from '#lib/paper/art.ts';
import { Happenings, type Act, type HappeningKind } from '#lib/worlds/happenings.ts';
import type { Effects } from './fx.ts';
import { water, waterGlsl } from './water.ts';

const random = Math.random;

/** What a happening needs of the sea it's in. */
export interface Host extends View {
	readonly scene: THREE.Scene;
	readonly effects: Effects;
	/** The sea's clock, in seconds. */
	readonly time: number;
	halfWidth(z: number): number;
	/** Does something in a while, in the sea's seconds. */
	later(seconds: number, run: () => void): void;
	hear(sound: () => void): void;
}

const tmp = new THREE.Vector3();

// A whale, from the side, facing +x: a big round head, a body that tapers to its tail, and its flukes. Its
// tail beats up and down as it swims (the vertex shader), and its belly is pale and grooved.

const WHALE: Pt[] = [
	[0.5, 0.0],
	[0.46, 0.1],
	[0.36, 0.155],
	[0.18, 0.16],
	[0.0, 0.13],
	[-0.18, 0.08],
	[-0.34, 0.035],
	[-0.43, 0.06],
	[-0.53, 0.15],
	[-0.57, 0.12],
	[-0.51, 0.02],
	[-0.57, -0.08],
	[-0.53, -0.11],
	[-0.43, -0.04],
	[-0.34, -0.03],
	[-0.18, -0.07],
	[0.0, -0.12],
	[0.2, -0.15],
	[0.38, -0.12],
	[0.47, -0.06]
];

const FIN: Pt[] = [
	[0.0, 0.0],
	[0.06, -0.01],
	[0.02, -0.09],
	[-0.04, -0.13],
	[-0.05, -0.1]
];

const whaleVertex = /* glsl */ `
uniform float uTime;
varying vec2 vLocal;
varying vec3 vWorld;
void main() {
	vec3 p = position;
	// From nothing at the head to the most at the flukes.
	float t = clamp((0.2 - p.x) / 0.75, 0.0, 1.0);
	p.y += sin(uTime * 1.8 - p.x * 5.0) * 0.07 * t * t;
	vLocal = position.xy;
	vec4 world = modelMatrix * vec4(p, 1.0);
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const whaleFragment = /* glsl */ `
${waterGlsl}
uniform vec3 uBack;
uniform vec3 uBelly;
varying vec2 vLocal;
varying vec3 vWorld;
void main() {
	vec2 p = vLocal;
	float line = -0.03 + 0.08 * (p.x - 0.05);
	float belly = smoothstep(line + 0.008, line - 0.008, p.y) * step(-0.36, p.x);
	vec3 colour = mix(uBack, uBelly, belly);
	colour *= 1.0 - belly * 0.12 * step(0.55, fract(p.y * 55.0));
	float eye = smoothstep(0.024, 0.018, length(p - vec2(0.37, 0.005)));
	float glint = smoothstep(0.009, 0.004, length(p - vec2(0.375, 0.012)));
	colour = mix(colour, vec3(0.05, 0.06, 0.1), eye);
	colour = mix(colour, vec3(1.0), glint);
	float smile = smoothstep(0.008, 0.003, abs(p.y - (-0.045 - 0.6 * (p.x - 0.47) * (p.x - 0.47) * 4.0))) * step(0.33, p.x) * step(p.x, 0.48);
	colour = mix(colour, uBack * 0.6, smile);
	// Its side is upright, so the light's net falls across it in x and y.
	colour += caustic(vWorld.xy * 0.3, uTime * 0.6) * 0.12 * (1.0 - belly);
	gl_FragColor = vec4(underwater(colour, vWorld, 0.6), 1.0);
	#include <colorspace_fragment>
}
`;

/**
 * A whale swimming slowly by behind everything, its tail beating, now and then singing. Touched, it sings and
 * blows a stream of bubbles.
 */
class Whale implements Act {
	private readonly group = new THREE.Group();
	private readonly fin: THREE.Mesh;
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly from: number;
	private readonly length = 34;
	private readonly size = 11;
	private readonly y = between(-0.5, 1.2);
	private time = 0;
	private hello = 0;

	constructor(private readonly host: Host) {
		const z = -11;
		const material = new THREE.ShaderMaterial({
			vertexShader: whaleVertex,
			fragmentShader: whaleFragment,
			uniforms: {
				...water,
				uBack: { value: new THREE.Color('#24507f') },
				uBelly: { value: new THREE.Color('#b4cfe3') }
			},
			side: THREE.DoubleSide
		});
		this.fin = blobMesh(FIN, material);
		this.fin.position.set(0.18, -0.08, 0.01);
		this.group.add(shapeMesh(spline(WHALE, true, 8), material), this.fin);
		this.group.scale.set(this.size * this.way, this.size, 1);
		this.from = host.halfWidth(z) + this.size * 0.6;
		this.group.position.set(-this.way * this.from, this.y, z);
		host.scene.add(this.group);
		// It sings once, about when it's in the middle.
		host.later(this.length * 0.35, () => host.hear(() => whaleSong(0.05)));
	}

	update(dt: number) {
		this.time += dt;
		this.hello = Math.max(0, this.hello - dt);
		const t = this.time / this.length;
		this.group.position.x = -this.way * this.from + this.way * 2 * this.from * t;
		this.group.position.y = this.y + Math.sin(this.time * 0.35) * 0.5;
		this.group.rotation.z = Math.cos(this.time * 0.35) * 0.05 * this.way;
		this.fin.rotation.z = Math.sin(this.time * 1.4) * 0.25;
		return t < 1;
	}

	private blowhole() {
		return this.group.localToWorld(new THREE.Vector3(0.3, 0.16, 0));
	}

	hits(x: number, y: number) {
		return near(this.host, this.group.position, this.size * 0.4, x, y);
	}

	touch() {
		if (this.hello > 0) return;
		this.hello = 5;
		this.host.hear(() => whaleSong(0.13));
		this.host.effects.bubbles(this.blowhole(), 26, 0.6);
		this.host.effects.sparkles(this.blowhole(), 10, 'heart');
	}

	dispose() {
		free(this.group);
	}
}

// A school of little fish, all in one drawing (an instanced mesh), silver, flicking their tails.

const SCHOOL = 22;

const FISH: Pt[] = [
	[0.5, 0],
	[0.3, 0.14],
	[0.0, 0.16],
	[-0.28, 0.06],
	[-0.5, 0.18],
	[-0.43, 0],
	[-0.5, -0.18],
	[-0.28, -0.06],
	[0.0, -0.14],
	[0.3, -0.11]
];

const schoolVertex = /* glsl */ `
uniform float uTime;
attribute float aPhase;
varying vec2 vLocal;
varying vec3 vWorld;
void main() {
	vec3 p = position;
	float tail = clamp(-p.x * 2.0, 0.0, 1.0);
	p.y += sin(uTime * 14.0 + aPhase) * 0.08 * tail;
	vLocal = position.xy;
	vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
	vWorld = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const schoolFragment = /* glsl */ `
${waterGlsl}
varying vec2 vLocal;
varying vec3 vWorld;
void main() {
	vec3 back = vec3(0.32, 0.5, 0.66);
	vec3 belly = vec3(0.92, 0.96, 1.0);
	vec3 colour = mix(belly, back, smoothstep(-0.04, 0.08, vLocal.y));
	colour = mix(colour, vec3(1.0, 0.85, 0.4), smoothstep(0.02, 0.0, abs(vLocal.y - 0.01)) * 0.6);
	float eye = smoothstep(0.05, 0.035, length(vLocal - vec2(0.3, 0.03)));
	colour = mix(colour, vec3(0.05), eye);
	gl_FragColor = vec4(underwater(colour, vWorld, 0.8), 1.0);
	#include <colorspace_fragment>
}
`;

/**
 * A school of little silver fish darting past together, weaving up and down. Touched, it scatters, every fish
 * away from the finger, and gathers again.
 */
class School implements Act {
	private readonly mesh: THREE.InstancedMesh;
	private readonly fish: {
		place: THREE.Vector3;
		push: THREE.Vector3;
		phase: number;
		size: number;
	}[] = [];
	private readonly way = random() < 0.5 ? -1 : 1;
	private readonly from: number;
	private readonly centre = new THREE.Vector3();
	private readonly length = 14;
	private readonly y = between(-2, 2);
	private readonly z = -5.5;
	private time = 0;
	private readonly matrix = new THREE.Matrix4();
	private readonly turn = new THREE.Quaternion();
	private readonly scale = new THREE.Vector3();

	constructor(private readonly host: Host) {
		const { geometry, material } = shapeMesh(
			spline(FISH, true, 5),
			new THREE.ShaderMaterial({
				vertexShader: schoolVertex,
				fragmentShader: schoolFragment,
				uniforms: { ...water },
				side: THREE.DoubleSide
			})
		);
		const phases = new Float32Array(SCHOOL);
		for (let i = 0; i < SCHOOL; i++) {
			const place = new THREE.Vector3(
				between(-1, 1),
				between(-1, 1),
				between(-1, 1)
			).multiplyScalar(1.8);
			this.fish.push({
				place,
				push: new THREE.Vector3(),
				phase: random() * 6,
				size: between(0.7, 0.9)
			});
			phases[i] = random() * 6;
		}
		geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
		this.mesh = new THREE.InstancedMesh(geometry, material, SCHOOL);
		this.mesh.frustumCulled = false;
		this.from = host.halfWidth(this.z) + 3;
		this.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.way > 0 ? 0 : Math.PI);
		host.scene.add(this.mesh);
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time / this.length;
		this.centre.set(
			-this.way * this.from + this.way * 2 * this.from * t,
			this.y + Math.sin(this.time * 0.9) * 1.2,
			this.z
		);
		for (const [i, f] of this.fish.entries()) {
			f.push.multiplyScalar(Math.exp(-dt * 1.4));
			const wobble = Math.sin(this.time * 1.7 + f.phase) * 0.3;
			tmp.copy(this.centre).add(f.place).add(f.push);
			tmp.y += wobble;
			this.scale.setScalar(f.size);
			this.matrix.compose(tmp, this.turn, this.scale);
			this.mesh.setMatrixAt(i, this.matrix);
		}
		this.mesh.instanceMatrix.needsUpdate = true;
		return t < 1;
	}

	hits(x: number, y: number) {
		return near(this.host, this.centre, 2, x, y);
	}

	touch() {
		for (const f of this.fish) {
			const away = f.place.clone().add(f.push);
			if (away.lengthSq() < 0.01) away.set(random() - 0.5, random() - 0.5, 0);
			f.push.add(away.normalize().multiplyScalar(between(3, 5)));
		}
		this.host.effects.bubbles(this.centre, 10, 1);
		this.host.hear(() => splash(true, 0.08));
	}

	dispose() {
		free(this.mesh);
	}
}

/** The sea's happenings: the whale and the school of fish, each when its time comes. */
export class SeaHappenings extends Happenings<Host> {
	constructor(host: Host) {
		super(host, ['whale', 'school']);
	}

	protected make(kind: HappeningKind, host: Host) {
		if (kind === 'whale') return new Whale(host);
		if (kind === 'school') return new School(host);
	}
}
