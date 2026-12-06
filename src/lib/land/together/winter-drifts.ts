// The snow a blizzard leaves behind: soft white drifts piled along the bottom of the screen, higher at the sides
// than in the middle, so the creatures stay in view; little heaps against the pines, the igloo and the rocks on
// the side the wind came from; and a cap of snow on each rock. They grow while the blizzard blows, unevenly, as
// snow piles up, stay a while after it, glinting in the sun, and then slowly melt away until the world is as it
// was. The drifts in front are a paper cut-out, as the sleigh is; the heaps are low-poly domes, lit as the
// props are, all of them in one drawing.

import * as THREE from 'three';
import { between, smooth, type Host } from '../happenings.ts';
import { Kind } from '../particles.ts';
import { GROUND } from '../scenery.ts';

/**
 * The drifts in front, back row and front row, just in front of where the creatures walk: their depths, how deep
 * the snow lies between the mounds and how high the highest mound gets, and how many mounds there are.
 */
const ROWS = [
	{ z: 4.3, low: 0.08, high: 0.95, mounds: 8, shade: '#c3d7ee' },
	{ z: 5.0, low: 0.04, high: 0.55, mounds: 10, shade: '#dce9f6' }
];
/** Columns across each row of drifts. */
const COLUMNS = 96;
/** How far the drifts reach below the ground, so they cover the bottom edge of the screen. */
const BELOW = 1.8;
/** How much lower the drifts are in the middle than at the sides, as a share. */
const MIDDLE = 0.5;
/** The bright rim along a drift's crest, in the world's units. */
const RIM = 0.07;
/** How unevenly the snow piles up: the share of the pile some places wait before they grow. */
const LAG = 0.4;
/** Seconds the drifts stay once the blizzard is over, and how long they take to melt. */
const STAY = 5;
const MELT = 20;
/** Glints of sunshine on the snow, a second, when the drifts are full and the sky clear. */
const GLINTS = 3;

/** The world's colour at night for unlit paper, as the stage darkens the hills (stage.ts). */
const NIGHT_TINT = new THREE.Color('#27325f');
const WHITE = new THREE.Color('#ffffff');
const LIT = new THREE.Color('#f7fbff');

/** A smooth wavy line from a few random waves, about −1 to 1, the same for one blizzard. */
function waves(count: number) {
	const list = Array.from({ length: count }, (_, i) => ({
		k: (i + 1) * between(2.2, 3.4),
		phase: between(0, Math.PI * 2),
		amount: 1 / (i + 1)
	}));
	const total = list.reduce((sum, w) => sum + w.amount, 0);
	return (x: number) =>
		list.reduce((sum, w) => sum + Math.sin(x * w.k + w.phase) * w.amount, 0) / total;
}

/** A row of rounded mounds side by side across −1 to 1, each its own width and height, from 0 to 1. */
function mounds(count: number) {
	const list = Array.from({ length: count }, (_, i) => ({
		at: -1.05 + ((i + between(0.25, 0.75)) * 2.1) / count,
		width: between(1.1, 1.9) / count,
		height: between(0.55, 1)
	}));
	return (x: number) => {
		let high = 0;
		for (const mound of list) {
			const u = (x - mound.at) / mound.width;
			if (Math.abs(u) < 1) high = Math.max(high, mound.height * (1 - u * u) ** 1.2);
		}
		return high;
	};
}

type Heap = { at: THREE.Vector3; size: THREE.Vector3; lag: number };

export class Drifts {
	/** How much snow has piled up, 0 none to 1 all it will. */
	private piled = 0;
	/** Seconds since the snow last fell on them, for when they start to melt. */
	private since = 0;
	private readonly front: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
	private readonly heights: { full: number; lag: number; now: number }[][] = [];
	private readonly heaps: Heap[] = [];
	private readonly domes: THREE.InstancedMesh;
	private glint = 0;
	private shown = -1;

	/** `way` is the way the wind blew: snow heaps up on the side of things it came from. */
	constructor(
		private readonly host: Host,
		way: number
	) {
		// The drifts in front: for each row, a column of four points at each step across, from −1 to 1 (below the
		// screen's edge, on the ground, the body under the crest, and the crest), made as wide as the screen as it's
		// drawn.
		const positions: number[] = [];
		const index: number[] = [];
		for (const [r, row] of ROWS.entries()) {
			const shape = mounds(row.mounds);
			const lag = waves(2);
			const column: { full: number; lag: number; now: number }[] = [];
			for (let i = 0; i <= COLUMNS; i++) {
				const x = (i / COLUMNS) * 2 - 1;
				const sides = 1 - MIDDLE * Math.cos((x * Math.PI) / 2) ** 2;
				const full = Math.max(row.low, row.high * shape(x)) * sides;
				column.push({ full, lag: (0.5 + 0.5 * lag(x + r)) * LAG, now: 0 });
				const base = positions.length / 3;
				for (let k = 0; k < 4; k++) positions.push(x, k ? GROUND : GROUND - BELOW, row.z);
				if (i < COLUMNS)
					for (const k of [0, 1, 2])
						index.push(
							base + k,
							base + 4 + k,
							base + 1 + k,
							base + 1 + k,
							base + 4 + k,
							base + 5 + k
						);
			}
			this.heights.push(column);
		}
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute(
			'position',
			new THREE.Float32BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
		);
		geometry.setAttribute(
			'color',
			new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3).setUsage(
				THREE.DynamicDrawUsage
			)
		);
		geometry.setIndex(index);
		this.front = new THREE.Mesh(
			geometry,
			new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
		);
		this.front.frustumCulled = false;

		// Heaps against the props, on the side the wind came from, and a cap on each rock.
		const kinds = (host.world.scene.props ?? []).flatMap((prop) =>
			Array(prop.count).fill(prop.kind)
		);
		for (const [i, object] of host.props.group.children.entries()) {
			const kind = kinds[i];
			const s = object.scale.x;
			const at = object.position.clone();
			const lag = between(0, LAG);
			if (kind === 'pine') {
				at.x -= way * 0.2 * s;
				this.heaps.push({ at, size: new THREE.Vector3(0.8, 0.36, 0.7).multiplyScalar(s), lag });
			} else if (kind === 'igloo') {
				at.x -= way * 1.15 * s;
				this.heaps.push({ at, size: new THREE.Vector3(0.75, 0.6, 0.9).multiplyScalar(s), lag });
			} else if (kind === 'rock') {
				this.heaps.push({
					at: at.clone().setX(at.x - way * 0.62 * s),
					size: new THREE.Vector3(0.5, 0.3, 0.55).multiplyScalar(s),
					lag
				});
				this.heaps.push({
					at: at.setY(at.y + 0.58 * s),
					size: new THREE.Vector3(0.52, 0.2, 0.42).multiplyScalar(s),
					lag: lag * 0.5
				});
			}
		}
		this.domes = new THREE.InstancedMesh(
			new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2),
			new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }),
			Math.max(1, this.heaps.length)
		);
		this.domes.count = this.heaps.length;
		this.domes.frustumCulled = false;
		this.show(0);
		host.scene.add(this.front, this.domes);
	}

	/** Snow falls on them: `amount` more of all they'll hold. */
	pile(amount: number) {
		this.piled = Math.min(1, this.piled + amount);
		this.since = 0;
	}

	/** Every frame: they stay a while after the snow stops, then melt. False once they've melted away. */
	update(dt: number) {
		this.since += dt;
		if (this.since > STAY) this.piled = Math.max(0, this.piled - dt / MELT);
		this.show(this.piled);
		this.tint();
		this.sparkle(dt);
		return this.piled > 0 || this.since < STAY;
	}

	/** How high each place has grown when `piled` has fallen: the places that wait grow last and melt first. */
	private grown(piled: number, lag: number) {
		return smooth((piled - lag) / (1 - LAG));
	}

	private show(piled: number) {
		const { host } = this;
		// As wide as the screen, whatever its shape.
		this.front.scale.x = host.halfWidth(ROWS[0].z) * 1.06;
		if (piled === this.shown) return;
		this.shown = piled;
		const position = this.front.geometry.getAttribute('position') as THREE.BufferAttribute;
		const colour = this.front.geometry.getAttribute('color') as THREE.BufferAttribute;
		const paint = new THREE.Color();
		for (const [r, column] of this.heights.entries()) {
			for (const place of column) place.now = place.full * this.grown(piled, place.lag);
			const shade = new THREE.Color(ROWS[r].shade);
			for (const [i, { now }] of column.entries()) {
				const base = (r * (COLUMNS + 1) + i) * 4;
				position.setY(base + 2, GROUND + Math.max(0, now - RIM));
				position.setY(base + 3, GROUND + now);
				// The sun is to the right: slopes facing it are bright, slopes facing away in a soft blue shade.
				const slope = (column[Math.min(COLUMNS, i + 1)].now - column[Math.max(0, i - 1)].now) * 5;
				paint.copy(LIT).lerp(shade, THREE.MathUtils.clamp(0.35 + slope, 0, 1));
				colour.setXYZ(base, shade.r, shade.g, shade.b);
				colour.setXYZ(base + 1, shade.r, shade.g, shade.b);
				colour.setXYZ(base + 2, paint.r, paint.g, paint.b);
				colour.setXYZ(base + 3, WHITE.r, WHITE.g, WHITE.b);
			}
		}
		colour.needsUpdate = true;
		position.needsUpdate = true;
		const matrix = new THREE.Matrix4();
		const size = new THREE.Vector3();
		const grow = new THREE.Vector3();
		const turn = new THREE.Quaternion();
		for (const [i, heap] of this.heaps.entries()) {
			// A heap spreads a little as it grows, and grows up most.
			const grown = this.grown(piled, heap.lag);
			grow.set(0.55 + 0.45 * grown, Math.max(0.001, grown), 0.55 + 0.45 * grown);
			matrix.compose(heap.at, turn, size.copy(heap.size).multiply(grow));
			this.domes.setMatrixAt(i, matrix);
		}
		this.domes.instanceMatrix.needsUpdate = true;
		this.domes.visible = this.front.visible = piled > 0;
	}

	/** The cut-out isn't lit, so it darkens with the world by its colour, as the hills do. */
	private tint() {
		const { dim, night } = this.host.mood;
		this.front.material.color.setScalar(1 - 0.12 * dim).lerp(NIGHT_TINT, night * 0.9);
	}

	/** Now and then the sun glints on the crest of a drift, once the sky has cleared. */
	private sparkle(dt: number) {
		const { dim, night } = this.host.mood;
		const clear = Math.max(0, 1 - dim * 3 - night * 3);
		this.glint -= dt * GLINTS * clear * this.piled;
		while (this.glint < 0) {
			this.glint += 1;
			const r = Math.random() < 0.6 ? 0 : 1;
			const column = this.heights[r];
			const i = Math.floor(Math.random() * column.length);
			const height = column[i].now;
			if (height < 0.15) continue;
			const x = ((i / COLUMNS) * 2 - 1) * this.front.scale.x;
			this.host.particles.add(
				Kind.Sparkle,
				new THREE.Vector3(x, GROUND + height - 0.04, ROWS[r].z + 0.05),
				Math.random() < 0.5 ? '#ffffff' : '#fff4c2',
				{ size: between(0.14, 0.22), life: between(0.6, 1) }
			);
		}
	}

	dispose() {
		this.front.geometry.dispose();
		this.front.material.dispose();
		this.front.removeFromParent();
		this.domes.geometry.dispose();
		(this.domes.material as THREE.Material).dispose();
		this.domes.dispose();
		this.domes.removeFromParent();
	}
}
