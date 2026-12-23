// A creature's 3D body from the outline on its colouring sheet, like an inflated paper cut-out: the outline's
// mask → its edge (marching squares) → triangles (Delaunay, constrained to keep the edge) → height from
// Poisson's equation (a circle becomes a hemisphere) → front and back faces that meet at the edge. The UV is
// the spot on the sheet, so the child's drawing is the texture. One geometry per species, kept for as long as the
// page is open; creatures of the same species differ only in their texture. Browser-only.

import Constrainautor from '@kninnug/constrainautor';
import Delaunator from 'delaunator';
import * as THREE from 'three';
import { DRAWING, maskSvg, type Pt } from '#lib/paper/art.ts';
import type { Figure as Species } from '#lib/worlds/types.ts';

export type Shape = {
	geometry: THREE.BufferGeometry;
	/** Drawing units (u, v) to local coordinates: x right, y up, and the outline's longer side is 1. */
	toLocal: (u: number, v: number) => Pt;
	/** The outline's box in local coordinates: [minX, minY, maxX, maxY]. */
	box: [number, number, number, number];
	/** The outline's mask, 1000 × 560 (1 inside), for fake colouring and for cleaning up a scan's edge. */
	mask: Uint8Array;
};

/** How far apart the points are on the edge and inside (drawing units). */
const EDGE = 6;
const GRID = 14;

/** A drawing's pixels, 1000 × 560. */
export async function rasterize(svg: string): Promise<ImageData> {
	const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
	const image = new Image();
	image.src = url;
	try {
		await image.decode();
	} finally {
		URL.revokeObjectURL(url);
	}
	const canvas = document.createElement('canvas');
	canvas.width = DRAWING.w;
	canvas.height = DRAWING.h;
	const context = canvas.getContext('2d', { willReadFrequently: true })!;
	context.drawImage(image, 0, 0, DRAWING.w, DRAWING.h);
	return context.getImageData(0, 0, DRAWING.w, DRAWING.h);
}

/**
 * Closed lines between what's more than half in and what isn't (marching squares), with points between pixels.
 * Beyond the image is outside.
 */
export function contours(value: Float32Array, width: number, height: number): Pt[][] {
	const level = 0.5;
	const v = (i: number, j: number) =>
		i < 0 || j < 0 || i >= width || j >= height ? 0 : value[j * width + i];
	const stride = width + 2;
	const points = new Map<number, Pt>();
	const links = new Map<number, number[]>();
	const edgeH = (i: number, j: number) => ((j + 1) * stride + (i + 1)) * 2;
	const edgeV = (i: number, j: number) => ((j + 1) * stride + (i + 1)) * 2 + 1;
	const cross = (
		key: number,
		ax: number,
		ay: number,
		av: number,
		bx: number,
		by: number,
		bv: number
	) => {
		if (!points.has(key)) {
			const t = (level - av) / (bv - av);
			points.set(key, [ax + (bx - ax) * t + 0.5, ay + (by - ay) * t + 0.5]);
		}
		return key;
	};
	const connect = (a: number, b: number) => {
		(links.get(a) ?? links.set(a, []).get(a)!).push(b);
		(links.get(b) ?? links.set(b, []).get(b)!).push(a);
	};
	for (let j = -1; j < height; j++) {
		for (let i = -1; i < width; i++) {
			const a = v(i, j);
			const b = v(i + 1, j);
			const c = v(i + 1, j + 1);
			const d = v(i, j + 1);
			const index =
				(a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
			if (index === 0 || index === 15) continue;
			const top = () => cross(edgeH(i, j), i, j, a, i + 1, j, b);
			const right = () => cross(edgeV(i + 1, j), i + 1, j, b, i + 1, j + 1, c);
			const bottom = () => cross(edgeH(i, j + 1), i, j + 1, d, i + 1, j + 1, c);
			const left = () => cross(edgeV(i, j), i, j, a, i, j + 1, d);
			const centre = (a + b + c + d) / 4 > level;
			switch (index) {
				case 1:
				case 14:
					connect(left(), top());
					break;
				case 2:
				case 13:
					connect(top(), right());
					break;
				case 3:
				case 12:
					connect(left(), right());
					break;
				case 4:
				case 11:
					connect(right(), bottom());
					break;
				case 6:
				case 9:
					connect(top(), bottom());
					break;
				case 7:
				case 8:
					connect(left(), bottom());
					break;
				case 5:
					if (centre) {
						connect(top(), right());
						connect(bottom(), left());
					} else {
						connect(left(), top());
						connect(right(), bottom());
					}
					break;
				case 10:
					if (centre) {
						connect(left(), top());
						connect(right(), bottom());
					} else {
						connect(top(), right());
						connect(bottom(), left());
					}
					break;
			}
		}
	}
	const loops: Pt[][] = [];
	const seen = new Set<number>();
	for (const start of links.keys()) {
		if (seen.has(start)) continue;
		const loop: Pt[] = [];
		let previous = -1;
		let current = start;
		while (!seen.has(current)) {
			seen.add(current);
			loop.push(points.get(current)!);
			const [n0, n1] = links.get(current)!;
			const next = n0 !== previous ? n0 : n1;
			previous = current;
			current = next;
		}
		if (loop.length > 8) loops.push(loop);
	}
	return loops;
}

/** Points along a closed line, evenly spaced about `spacing` apart. */
function resample(loop: Pt[], spacing: number): Pt[] {
	let total = 0;
	for (let i = 0; i < loop.length; i++) {
		const a = loop[i];
		const b = loop[(i + 1) % loop.length];
		total += Math.hypot(b[0] - a[0], b[1] - a[1]);
	}
	const count = Math.max(8, Math.round(total / spacing));
	const step = total / count;
	const out: Pt[] = [];
	let carried = 0;
	for (let i = 0; i < loop.length && out.length < count; i++) {
		const a = loop[i];
		const b = loop[(i + 1) % loop.length];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
		while (carried <= length && out.length < count) {
			const t = length ? carried / length : 0;
			out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
			carried += step;
		}
		carried -= length;
	}
	return out;
}

/** The area inside a closed line: negative when it goes round the other way. */
export function area(loop: Pt[]) {
	let sum = 0;
	for (let i = 0; i < loop.length; i++) {
		const a = loop[i];
		const b = loop[(i + 1) % loop.length];
		sum += a[0] * b[1] - b[0] * a[1];
	}
	return sum / 2;
}

/** How far each pixel inside is from the nearest pixel outside (a 3-4 chamfer, close to Euclidean). */
function distanceInside(inside: Uint8Array, width: number, height: number) {
	const far = 1e9;
	const d = new Float32Array(width * height);
	for (let i = 0; i < d.length; i++) d[i] = inside[i] ? far : 0;
	const at = (x: number, y: number) =>
		x < 0 || y < 0 || x >= width || y >= height ? 0 : d[y * width + x];
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const i = y * width + x;
			if (!d[i]) continue;
			d[i] = Math.min(
				d[i],
				at(x - 1, y) + 3,
				at(x, y - 1) + 3,
				at(x - 1, y - 1) + 4,
				at(x + 1, y - 1) + 4
			);
		}
	}
	for (let y = height - 1; y >= 0; y--) {
		for (let x = width - 1; x >= 0; x--) {
			const i = y * width + x;
			if (!d[i]) continue;
			d[i] = Math.min(
				d[i],
				at(x + 1, y) + 3,
				at(x, y + 1) + 3,
				at(x + 1, y + 1) + 4,
				at(x - 1, y + 1) + 4
			);
		}
	}
	for (let i = 0; i < d.length; i++) d[i] /= 3;
	return d;
}

/** Drawing units to local coordinates: the outline's middle is the origin, and its longer side, `scale` long, is 1. */
const localFrom =
	(cu: number, cv: number, scale: number) =>
	(u: number, v: number): Pt => [(u - cu) / scale, (cv - v) / scale];

/** Every body made so far, by its species' id. */
const shapes = new Map<string, Promise<Shape>>();

/** A species' body: made the first time it's asked for, and kept, so its world opens faster the next time. */
export function shapeOf(species: Species) {
	const made = shapes.get(species.id);
	if (made) return made;
	const shape = buildShape(species);
	shapes.set(species.id, shape);
	// One that couldn't be made is tried again the next time.
	shape.catch(() => shapes.delete(species.id));
	return shape;
}

async function buildShape(species: Species): Promise<Shape> {
	const { w: width, h: height } = DRAWING;
	const image = await rasterize(maskSvg(species));
	const value = new Float32Array(width * height);
	const inside = new Uint8Array(width * height);
	for (let i = 0; i < value.length; i++) {
		value[i] = image.data[i * 4 + 3] / 255;
		inside[i] = value[i] > 0.5 ? 1 : 0;
	}
	const isInside = (u: number, v: number) => {
		const x = Math.round(u - 0.5);
		const y = Math.round(v - 0.5);
		return x >= 0 && y >= 0 && x < width && y < height && inside[y * width + x] === 1;
	};

	// The edge: every closed line (the outline and any holes in it), leaving out tiny specks.
	const loops = contours(value, width, height)
		.filter((loop) => Math.abs(area(loop)) > 150)
		.map((loop) => resample(loop, EDGE));
	const points: Pt[] = [];
	const edges: [number, number][] = [];
	for (const loop of loops) {
		const first = points.length;
		for (let i = 0; i < loop.length; i++) {
			points.push(loop[i]);
			edges.push([first + i, first + ((i + 1) % loop.length)]);
		}
	}
	const boundaryCount = points.length;

	// Inside: a hexagonal grid, far enough from the edge.
	const distance = distanceInside(inside, width, height);
	const rowHeight = (GRID * Math.sqrt(3)) / 2;
	for (let row = 0, v = GRID / 2; v < height; row++, v += rowHeight) {
		for (let u = (row % 2 ? GRID / 2 : 0) + GRID / 2; u < width; u += GRID) {
			const x = Math.round(u);
			const y = Math.round(v);
			if (x < width && y < height && distance[y * width + x] >= GRID * 0.55) points.push([u, v]);
		}
	}

	// Triangles that must keep the edge as sides; only those whose centroid is inside the outline are kept.
	const delaunay = Delaunator.from(points);
	try {
		new Constrainautor(delaunay, edges);
	} catch (error) {
		console.warn(
			`BubbleZoo: the ${species.id}'s outline isn't clean, so its triangles may not follow the edge.`,
			error
		);
	}
	const triangles: number[] = [];
	const t = delaunay.triangles;
	for (let i = 0; i < t.length; i += 3) {
		const [a, b, c] = [points[t[i]], points[t[i + 1]], points[t[i + 2]]];
		if (isInside((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3))
			triangles.push(t[i], t[i + 1], t[i + 2]);
	}

	// Height: Poisson's equation on the mesh (0 at the edge), then its square root, as in Teddy/Monster Mash.
	const neighbours: number[][] = points.map(() => []);
	for (let i = 0; i < triangles.length; i += 3) {
		for (let k = 0; k < 3; k++) {
			const a = triangles[i + k];
			const b = triangles[i + ((k + 1) % 3)];
			if (!neighbours[a].includes(b)) neighbours[a].push(b);
			if (!neighbours[b].includes(a)) neighbours[b].push(a);
		}
	}
	const h = new Float64Array(points.length);
	for (let i = boundaryCount; i < points.length; i++) {
		const [u, v] = points[i];
		const d = distance[Math.round(v) * width + Math.round(u)] / GRID;
		h[i] = (d * d) / 4;
	}
	for (let iteration = 0; iteration < 1500; iteration++) {
		let change = 0;
		for (let i = boundaryCount; i < points.length; i++) {
			const list = neighbours[i];
			if (!list.length) continue;
			let sum = 1;
			for (const j of list) sum += h[j];
			const next = h[i] + 1.85 * (sum / list.length - h[i]);
			change = Math.max(change, Math.abs(next - h[i]));
			h[i] = next;
		}
		if (change < 1e-4) break;
	}

	// Local coordinates, from the outline's box.
	let minU = Infinity,
		minV = Infinity,
		maxU = -Infinity,
		maxV = -Infinity;
	for (let i = 0; i < boundaryCount; i++) {
		const [u, v] = points[i];
		minU = Math.min(minU, u);
		maxU = Math.max(maxU, u);
		minV = Math.min(minV, v);
		maxV = Math.max(maxV, v);
	}
	const scale = Math.max(maxU - minU, maxV - minV);
	const toLocal = localFrom((minU + maxU) / 2, (minV + maxV) / 2, scale);

	const interior = points.length - boundaryCount;
	const vertexCount = points.length + interior;
	const position = new Float32Array(vertexCount * 3);
	const uv = new Float32Array(vertexCount * 2);
	const back = (i: number) => (i < boundaryCount ? i : points.length + (i - boundaryCount));
	for (let i = 0; i < points.length; i++) {
		const [u, v] = points[i];
		const [x, y] = toLocal(u, v);
		const z = (species.thickness * GRID * Math.sqrt(6 * Math.max(0, h[i]))) / scale;
		for (const [index, sign] of i < boundaryCount
			? [[i, 0]]
			: [
					[i, 1],
					[back(i), -1]
				]) {
			position.set([x, y, z * sign], index * 3);
			uv.set([u / width, 1 - v / height], index * 2);
		}
	}
	const index: number[] = [];
	for (let i = 0; i < triangles.length; i += 3) {
		let [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]];
		const [ax, ay] = toLocal(...points[a]);
		const [bx, by] = toLocal(...points[b]);
		const [cx, cy] = toLocal(...points[c]);
		if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0) [b, c] = [c, b];
		index.push(a, b, c, back(a), back(c), back(b));
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
	geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	geometry.computeBoundingSphere();
	geometry.computeBoundingBox();

	const [x0, y0] = toLocal(minU, maxV);
	const [x1, y1] = toLocal(maxU, minV);
	return { geometry, toLocal, box: [x0, y0, x1, y1], mask: inside };
}
