// The northern lights (polarna svjetlost), when the whole group taps. Every tap that counts sends a little spark
// from the finger up into the sky, with a tiny high note, where it twinkles and fades; as the group keeps on,
// dusk falls and a faint green shimmer shows high in the sky. When they're enough, night falls, the stars come
// out, and great rippling curtains of light, green with violet and a little pink, unfurl across the sky behind
// the hills with a soft chord of bells, and drift slowly along it; the snow below glows green with them. A
// child touching the lights makes them brighten and ripple where they touched, with a bell. After about twenty
// seconds they fade, dawn comes back, and the world is as it was.

import * as THREE from 'three';
import type { Gathering } from '#lib/worlds/together.ts';
import type { Critter } from '../critter.ts';
import { between, glow, onPlane, ramp, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';
import { lights, shimmer, spark } from './winter-sounds.ts';

const MOOD = 'winter-aurora';

/** The burst: when night is full, when the lights are up, when they start to fade, and when dawn is back. */
const DUSK = 3;
const UP = [1.5, 6] as const;
const FADE = [18, 22] as const;
const DAWN = [20, 25] as const;
const LENGTH = 25;
/** How dark: a dusk while the group gathers, and the night of the lights. */
const GATHER_NIGHT = 0.5;
const NIGHT = 1;
/** How bright the shimmer high in the sky gets while the group gathers, as a share of the lights. */
const SHIMMER = 0.4;
/** How much the clouds clear away while the lights are up, so the sky is starry. */
const CLEAR = 0.8;
/** How bright the green glow on the snow under the lights is. */
const SNOW_GLOW = 0.14;
/** How many ripples the lights hold at once, and how long one lasts. */
const RIPPLES = 4;
const RIPPLE_LIFE = 4;
/** Sparks: at most so many at once, seconds to rise, and the least gap between their notes. */
const SPARKS = 40;
const SPARK_TIME = [1.5, 1.9] as const;
const SPARK_NOTE = 0.22;
const SPARK_COLOURS = ['#21e08c', '#38d6ff', '#9a6bff', '#ff62c4'];
/** How far off the sparks fly, and the twinkles of a touch on the lights show: near enough not to fade in the fog. */
const SKY = -14;

/**
 * The curtains, each a big plane far behind the hills: depth, size, where its hem hangs (in its own units, up from
 * its foot), how tall its light reaches, its colours, how bright, and how fast it drifts along the sky.
 */
const CURTAINS = [
	{
		z: -49,
		width: 130,
		height: 20,
		foot: -1.5,
		hem: 8.8,
		tall: 4.4,
		low: '#3dffc4',
		high: '#a46bff',
		hemColour: '#ff7ad1',
		bright: 0.6,
		drift: -0.15,
		seed: 4.1
	},
	{
		z: -46,
		width: 130,
		height: 18,
		foot: -2,
		hem: 5.8,
		tall: 5.2,
		low: '#3dff96',
		high: '#8a6bff',
		hemColour: '#ff5fb4',
		bright: 1,
		drift: 0.22,
		seed: 1.3
	},
	{
		z: -43.5,
		width: 64,
		height: 16,
		foot: -2,
		hem: 4.8,
		tall: 3.8,
		low: '#62ff86',
		high: '#6f86ff',
		hemColour: '#ff6fae',
		bright: 0.8,
		drift: 0.85,
		seed: 7.7
	}
];

// A curtain of the northern lights: a hem that waves slowly along, light rising from it in rays that bunch into
// folds and fade upwards, green low and violet high, with a pink fringe at the hem; brighter stretches drift
// along it. A touch brightens it there and sends a ripple along the hem and out.

const curtainVertex = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const curtainFragment = /* glsl */ `
uniform float uTime;
uniform float uStrength;
uniform float uSeed;
uniform float uHem;
uniform float uTall;
uniform vec2 uSize;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uHemColour;
uniform vec4 uRipples[${RIPPLES}];
varying vec2 vUv;

float hash(float n) {
	return fract(sin(n) * 43758.5453);
}

float noise(float x) {
	float i = floor(x);
	float f = fract(x);
	f = f * f * (3.0 - 2.0 * f);
	return mix(hash(i), hash(i + 1.0), f);
}

void main() {
	vec2 p = vUv * uSize;
	float t = uTime;
	float hem = uHem
		+ 1.6 * sin(p.x * 0.055 + t * 0.16 + uSeed)
		+ 0.7 * sin(p.x * 0.16 - t * 0.27 + uSeed * 1.7)
		+ 0.22 * sin(p.x * 0.5 + t * 0.7);
	// Where a child touched: a wave runs along the hem both ways with a bright pulse, and the light glows softly
	// right there.
	float pulse = 0.0;
	float halo = 0.0;
	for (int i = 0; i < ${RIPPLES}; i++) {
		vec4 r = uRipples[i];
		if (r.w <= 0.0) continue;
		float front = abs(p.x - r.x) - r.z * 7.0;
		float fade = exp(-r.z * 0.8) * r.w;
		hem += sin(front * 0.8) * exp(-front * front * 0.02) * fade * 1.3;
		pulse += exp(-front * front * 0.06) * fade * 1.4;
		vec2 d = (p - r.xy) * vec2(0.8, 1.0);
		halo += exp(-dot(d, d) * 0.05) * exp(-r.z * 1.6) * r.w;
	}
	float h = p.y - hem;
	// Rays, bunched into folds that sway.
	float x = p.x + 2.4 * sin(p.x * 0.13 + t * 0.22 + uSeed);
	float rays = (0.4 + 0.6 * noise(x * 1.3 + t * 0.35)) * (0.6 + 0.4 * noise(x * 4.1 - t * 0.8 + 17.0));
	float lower = smoothstep(-0.4, 0.3, h);
	float upper = exp(-max(h, 0.0) / (uTall * (0.7 + 0.6 * noise(x * 0.35 + t * 0.1 + uSeed))));
	float along = 0.15 + 0.85 * smoothstep(0.2, 0.8, noise(p.x * 0.05 + t * 0.12 + uSeed * 3.0));
	float edges = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x) * smoothstep(1.0, 0.8, vUv.y);
	vec3 colour = mix(uLow, uHigh, smoothstep(0.6, uTall * 1.3, h));
	colour = mix(colour, uHemColour, smoothstep(0.7, -0.3, h) * 0.65);
	colour = mix(colour, vec3(1.0), clamp(pulse * 0.15 + halo * 0.25, 0.0, 0.35));
	float curtain = lower * upper * rays * (along + pulse * 0.5) * (1.0 + pulse * 0.7);
	float alpha = (curtain + halo * 0.35) * edges * uStrength;
	gl_FragColor = vec4(colour, clamp(alpha, 0.0, 1.0));
	#include <colorspace_fragment>
}
`;

type Curtain = {
	mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
	config: (typeof CURTAINS)[number];
	/** Where it hangs across the sky when it starts, to drift from. */
	x: number;
	/** Where it was touched, in its own units, how long ago, and whether it was (w). */
	ripples: THREE.Vector4[];
};

/** The curtains of light and the green glow on the snow under them, in the scene only while they show. */
class Curtains {
	private readonly list: Curtain[];
	private readonly group = new THREE.Group();
	private readonly snow = glow('#3dff9a', 1, 0);
	private next = 0;
	private time = 0;
	/** Whether they're hung for this time they show. */
	hung = false;

	constructor(private readonly host: Host) {
		const plane = new THREE.PlaneGeometry(1, 1);
		this.list = CURTAINS.map((config) => {
			const ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4());
			const mesh = new THREE.Mesh(
				plane,
				new THREE.ShaderMaterial({
					vertexShader: curtainVertex,
					fragmentShader: curtainFragment,
					uniforms: {
						uTime: { value: 0 },
						uStrength: { value: 0 },
						uSeed: { value: config.seed },
						uHem: { value: config.hem },
						uTall: { value: config.tall },
						uSize: { value: new THREE.Vector2(config.width, config.height) },
						uLow: { value: new THREE.Color(config.low) },
						uHigh: { value: new THREE.Color(config.high) },
						uHemColour: { value: new THREE.Color(config.hemColour) },
						uRipples: { value: ripples }
					},
					transparent: true,
					depthWrite: false,
					blending: THREE.AdditiveBlending
				})
			);
			mesh.scale.set(config.width, config.height, 1);
			mesh.frustumCulled = false;
			this.group.add(mesh);
			return { mesh, config, x: 0, ripples };
		});
		this.snow.position.set(0, GROUND + 0.4, -20);
		this.group.add(this.snow);
	}

	/** Hangs the curtains afresh, the small one coming in from one side, to cross the sky. */
	hang() {
		const side = Math.random() < 0.5 ? -1 : 1;
		for (const [i, curtain] of this.list.entries()) {
			const config = CURTAINS[i];
			const small = config.width < 100;
			curtain.x = small ? -side * this.host.halfWidth(config.z) * 0.6 : between(-10, 10);
			curtain.config = { ...config, drift: config.drift * (small ? side : 1) };
			for (const ripple of curtain.ripples) ripple.set(0, 0, 0, 0);
		}
		this.time = 0;
		this.hung = true;
	}

	/**
	 * Shows them as bright as `strength`, of which `high` is how far up their hems hang: 1 high in the sky, as a
	 * shimmer, 0 where they hang.
	 */
	show(dt: number, strength: number, high = 0) {
		const on = strength > 0.003;
		if (on && !this.group.parent) this.host.scene.add(this.group);
		if (!on && this.group.parent) {
			this.group.removeFromParent();
			this.clear(0);
		}
		if (!on) return;
		this.time += dt;
		for (const { mesh, config, x, ripples } of this.list) {
			for (const ripple of ripples) {
				if (ripple.w > 0) ripple.z += dt;
				if (ripple.z > RIPPLE_LIFE) ripple.set(0, 0, 0, 0);
			}
			const u = mesh.material.uniforms;
			u.uTime.value = this.time + config.seed * 10;
			u.uStrength.value = strength * config.bright;
			u.uHem.value = config.hem + (config.height - config.hem - 1) * high * 0.8;
			mesh.position.set(x + config.drift * this.time, config.foot + config.height / 2, config.z);
		}
		this.snow.material.opacity = SNOW_GLOW * strength * (1 - high);
		this.snow.scale.set(this.host.halfWidth(-20) * 2.4, 12, 1);
		// The clouds clear away for the lights, and come back after them.
		this.clear(CLEAR * strength * (1 - high));
	}

	/** A touch at (x, y) on the screen: the lights brighten and ripple there. */
	ripple(x: number, y: number) {
		for (const { mesh, config, ripples } of this.list) {
			const at = onPlane(this.host, x, y, config.z);
			ripples[this.next].set(at.x - mesh.position.x + config.width / 2, at.y - config.foot, 0, 1);
		}
		this.next = (this.next + 1) % RIPPLES;
	}

	/** The clouds as clear as `amount`, 0 as they are. */
	private clear(amount: number) {
		for (const cloud of this.host.clouds?.group.children ?? [])
			((cloud as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 1 - amount;
	}

	dispose() {
		this.clear(0);
		this.list[0].mesh.geometry.dispose();
		for (const { mesh } of this.list) mesh.material.dispose();
		this.snow.material.dispose();
		this.group.removeFromParent();
	}
}

// Sparks: one for every counted tap, a streak of light rising from the finger into the sky, all of them one
// drawing. Each is drawn out along its way, bright at its head.

const sparkVertex = /* glsl */ `
attribute float aAlpha;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
void main() {
	vUv = uv;
	vAlpha = aAlpha;
	vColour = instanceColor;
	gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const sparkFragment = /* glsl */ `
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColour;
void main() {
	float t = vUv.x;
	float y = abs(vUv.y - 0.5) * 2.0;
	float width = mix(0.25, 1.0, t);
	float alpha = smoothstep(width, width * 0.3, y) * pow(t, 1.6);
	vec3 colour = mix(vColour, vec3(1.0), smoothstep(0.7, 1.0, t) * (1.0 - y));
	gl_FragColor = vec4(colour, alpha * vAlpha);
	#include <colorspace_fragment>
}
`;

type Spark = {
	path: THREE.QuadraticBezierCurve3;
	time: number;
	length: number;
	colour: THREE.Color;
};

class Sparks {
	readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
	private readonly alpha: THREE.InstancedBufferAttribute;
	private readonly list: Spark[] = [];
	private readonly matrix = new THREE.Matrix4();
	private readonly at = new THREE.Vector3();
	private readonly ahead = new THREE.Vector3();
	private readonly size = new THREE.Vector3();
	private readonly turn = new THREE.Quaternion();
	private readonly z = new THREE.Vector3(0, 0, 1);

	constructor(private readonly host: Host) {
		const geometry = new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0);
		this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(SPARKS), 1);
		this.alpha.setUsage(THREE.DynamicDrawUsage);
		geometry.setAttribute('aAlpha', this.alpha);
		this.mesh = new THREE.InstancedMesh(
			geometry,
			new THREE.ShaderMaterial({
				vertexShader: sparkVertex,
				fragmentShader: sparkFragment,
				transparent: true,
				depthTest: false,
				depthWrite: false
			}),
			SPARKS
		);
		this.mesh.setColorAt(0, new THREE.Color());
		this.mesh.count = 0;
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
	}

	/** A spark from (x, y) on the screen, rising into the sky. */
	add(x: number, y: number) {
		if (this.list.length >= SPARKS) this.list.shift();
		const { width, height } = this.host.screen();
		const from = onPlane(this.host, x, y, 3);
		const to = onPlane(
			this.host,
			x + (width / 2 - x) * 0.15 + between(-0.05, 0.05) * width,
			height * between(0.06, 0.2),
			SKY
		);
		const bend = from.clone().lerp(to, 0.3);
		bend.y = from.y + (to.y - from.y) * 0.7;
		const colour = new THREE.Color(SPARK_COLOURS[Math.floor(Math.random() * SPARK_COLOURS.length)]);
		// A little flash where the finger is, so the child sees the spark is theirs.
		this.host.particles.add(Kind.Sparkle, from, colour, { size: 0.55, life: 0.5 });
		this.list.push({
			path: new THREE.QuadraticBezierCurve3(from, bend, to),
			time: 0,
			length: between(...SPARK_TIME),
			colour
		});
		if (!this.mesh.parent) this.host.scene.add(this.mesh);
	}

	update(dt: number) {
		if (!this.mesh.parent) return;
		for (let i = this.list.length - 1; i >= 0; i--) {
			const spark = this.list[i];
			spark.time += dt;
			if (spark.time < spark.length) continue;
			// It reaches the sky, and twinkles there as it fades.
			this.host.particles.add(Kind.Sparkle, spark.path.v2, spark.colour, { size: 1, life: 1.2 });
			this.list.splice(i, 1);
		}
		for (const [i, spark] of this.list.entries()) {
			const t = spark.time / spark.length;
			const eased = 1 - (1 - t) ** 1.7;
			spark.path.getPoint(eased, this.at);
			spark.path.getTangent(eased, this.ahead);
			const angle = Math.atan2(this.ahead.y, this.ahead.x);
			this.turn.setFromAxisAngle(this.z, angle);
			// It shrinks a little as it goes off into the sky.
			const far = Math.sqrt(this.at.distanceTo(this.host.camera.position) / 11);
			this.size.set(1.6 * far * (1.2 - 0.8 * eased), 0.26 * far, 1);
			this.matrix.compose(this.at, this.turn, this.size);
			this.mesh.setMatrixAt(i, this.matrix);
			this.mesh.setColorAt(i, spark.colour);
			this.alpha.setX(i, smooth(t / 0.08) * (1 - smooth((t - 0.7) / 0.3)));
		}
		this.mesh.count = this.list.length;
		this.mesh.instanceMatrix.needsUpdate = true;
		if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
		this.alpha.needsUpdate = true;
		if (!this.list.length && this.mesh.parent) this.mesh.removeFromParent();
	}

	clear() {
		this.list.length = 0;
		this.mesh.count = 0;
		this.mesh.removeFromParent();
	}

	dispose() {
		this.clear();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.dispose();
	}
}

export class Aurora implements Gathering {
	private readonly curtains: Curtains;
	private readonly sparks: Sparks;
	private level = 0;
	/** Whether it darkens the world now, so it lets go once when it stops. */
	private darkening = false;
	private time = 0;
	/** How dark it was when it burst, to go on from there. */
	private from = 0;
	private shimmering = 0;
	private note = 0;
	private chimed = false;
	private joys: { at: number; critter: Critter }[] = [];
	private strength = 0;

	constructor(private readonly host: Host) {
		this.curtains = new Curtains(host);
		this.sparks = new Sparks(host);
	}

	gather(dt: number, level: number) {
		this.level = level;
		this.note = Math.max(0, this.note - dt);
		this.sparks.update(dt);
		if (level <= 0) {
			this.shimmering = 0;
			this.curtains.show(dt, 0);
			this.curtains.hung = false;
			if (this.darkening) this.still();
			return;
		}
		this.darkening = true;
		this.host.mood.set(MOOD, { night: GATHER_NIGHT * level });
		if (!this.curtains.hung) this.curtains.hang();
		this.shimmering = SHIMMER * smooth((level - 0.15) / 0.85);
		this.curtains.show(dt, this.shimmering, 1);
	}

	/** A tap that counted: a spark rises from it into the sky. */
	touched(x: number, y: number) {
		this.sparks.add(x, y);
		if (this.note > 0) return;
		this.note = SPARK_NOTE;
		const level = this.level;
		this.host.hear(() => spark(level));
	}

	burst() {
		this.time = 0;
		this.from = this.host.mood.night;
		if (!this.curtains.hung) this.curtains.hang();
		this.chimed = false;
		this.darkening = true;
		const live = this.host.critters.filter((c) => c.mode === 'live');
		this.joys = live
			.sort(() => Math.random() - 0.5)
			.slice(0, 3)
			.map((critter, i) => ({ at: UP[0] + 1 + i * 0.6, critter }));
	}

	update(dt: number) {
		this.time += dt;
		const t = this.time;
		this.note = Math.max(0, this.note - dt);
		this.sparks.update(dt);
		const dark = this.from + (NIGHT - this.from) * smooth(t / DUSK);
		const night = dark * (1 - smooth((t - DAWN[0]) / (DAWN[1] - DAWN[0])));
		this.host.mood.set(MOOD, { night });
		this.strength = ramp(t, UP[0], UP[1], FADE[0], FADE[1]);
		// The shimmer high in the sky comes down into the curtains, and they unfurl.
		const shown = Math.max(this.strength, this.shimmering * (1 - smooth(t / UP[1])));
		const high = 1 - smooth((t - UP[0] * 0.5) / (UP[1] - UP[0] * 0.5));
		this.curtains.show(dt, shown, high);
		if (!this.chimed && t > UP[0]) {
			this.chimed = true;
			this.host.hear(() => lights(FADE[1] - UP[0], 0.07));
		}
		// A few creatures jump for joy as the lights come.
		for (const joy of this.joys)
			if (joy.at >= 0 && t >= joy.at) {
				joy.at = -1;
				joy.critter.startle();
			}
		if (t < LENGTH) return true;
		this.shimmering = 0;
		this.strength = 0;
		this.curtains.show(dt, 0);
		this.curtains.hung = false;
		this.still();
		return false;
	}

	/** Whether a touch is on the lights: the sky above the hills, while they're bright. */
	hits(_x: number, y: number) {
		if (this.strength < 0.3) return false;
		const { height } = this.host.screen();
		const horizon = ((1 - this.host.sky.uniforms.uHorizonY.value) / 2) * height;
		return y < horizon + height * 0.03;
	}

	touch(x: number, y: number) {
		this.curtains.ripple(x, y);
		const { width } = this.host.screen();
		this.host.hear(() => shimmer(x / width));
		const at = onPlane(this.host, x, y, SKY);
		this.host.particles.burst(Kind.Sparkle, at, ['#7dffc0', '#c49bff', '#ff9ad8'], 10, {
			size: 0.8,
			speed: 2.2,
			life: 1.4
		});
	}

	private still() {
		this.darkening = false;
		this.host.mood.clear(MOOD);
	}

	dispose() {
		this.still();
		this.curtains.dispose();
		this.sparks.dispose();
	}
}
