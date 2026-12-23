// Flat shapes cut out of paper, for what's drawn far off or stands in a world without being a child's creature: the
// sleigh, a jumping fish, a whale, a frog, an owl. Each is cut from a few points made smooth, painted, and placed;
// a figure of many parts is baked into one shape with its colours in its corners, so it's one drawing for the
// graphics, not one for each part.

import * as THREE from 'three';
import { spline, type Pt } from '#lib/paper/art.ts';

/** Paints by colour, for the parts of a figure; they only carry their colours until it's baked (`bake`). */
export function painter(tint?: { colour: THREE.Color; amount: number }) {
	const paints = new Map<string, THREE.MeshBasicMaterial>();
	return (colour: string) => {
		let paint = paints.get(colour);
		if (!paint) {
			const c = new THREE.Color(colour);
			if (tint) c.lerp(tint.colour, tint.amount);
			paint = new THREE.MeshBasicMaterial({ color: c });
			paints.set(colour, paint);
		}
		return paint;
	};
}

/** A shape cut along an outline. */
export function shapeMesh(outline: Pt[], material: THREE.Material, z = 0) {
	const points = outline.map(([x, y]) => new THREE.Vector2(x, y));
	const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points)), material);
	mesh.position.z = z;
	return mesh;
}

/** A smooth closed shape through the points. */
export const blobMesh = (points: Pt[], material: THREE.Material, z = 0) =>
	shapeMesh(spline(points, true, 6), material, z);

/** The outline of a line of a width through the points, with square ends. */
export function stroke(line: Pt[], width: number): Pt[] {
	const left: Pt[] = [];
	const right: Pt[] = [];
	for (let i = 0; i < line.length; i++) {
		const a = line[Math.max(0, i - 1)];
		const b = line[Math.min(line.length - 1, i + 1)];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const [nx, ny] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
		left.push([line[i][0] + (nx * width) / 2, line[i][1] + (ny * width) / 2]);
		right.push([line[i][0] - (nx * width) / 2, line[i][1] - (ny * width) / 2]);
	}
	return [...left, ...right.reverse()];
}

/** A line of a width, smooth through the points, with square ends. */
export const strokeMesh = (points: Pt[], width: number, material: THREE.Material, z = 0) =>
	shapeMesh(stroke(points.length > 2 ? spline(points, false, 6) : points, width), material, z);

export function discMesh(x: number, y: number, r: number, material: THREE.Material, z = 0) {
	const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 16), material);
	mesh.position.set(x, y, z);
	return mesh;
}

/** A part to bake with others: a shape of a colour, placed. */
export function part(
	geometry: THREE.BufferGeometry,
	colour: string,
	x: number,
	y: number,
	z: number
) {
	const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour }));
	mesh.position.set(x, y, z);
	return mesh;
}

/**
 * Bakes parts, each placed and painted, into one shape with their colours in its corners: a part's paint's, or its own
 * corners' where it has any. The parts are used up: their own shapes go, and their paints, which were never drawn
 * with, need no freeing.
 */
export function bake(parts: THREE.Mesh[]) {
	const positions: number[] = [];
	const normals: number[] = [];
	const colours: number[] = [];
	const index: number[] = [];
	const point = new THREE.Vector3();
	const turn = new THREE.Matrix3();
	for (const part of parts) {
		part.updateMatrix();
		turn.getNormalMatrix(part.matrix);
		const { geometry } = part;
		const { color } = part.material as THREE.MeshBasicMaterial;
		const position = geometry.getAttribute('position');
		const normal = geometry.getAttribute('normal');
		const corners = geometry.getAttribute('color');
		const base = positions.length / 3;
		for (let i = 0; i < position.count; i++) {
			point.fromBufferAttribute(position, i).applyMatrix4(part.matrix);
			positions.push(point.x, point.y, point.z);
			point.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
			normals.push(point.x, point.y, point.z);
			if (corners) color.fromBufferAttribute(corners, i);
			colours.push(color.r, color.g, color.b);
		}
		const order = geometry.getIndex();
		for (let i = 0; i < (order ? order.count : position.count); i++)
			index.push(base + (order ? order.getX(i) : i));
		geometry.dispose();
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
	geometry.setIndex(index);
	return geometry;
}

/**
 * Bakes a group's own meshes, or `which` of them, into one, in `material`, which takes its colours from the corners.
 */
export function flatten(
	group: THREE.Object3D,
	material: THREE.Material,
	which: (part: THREE.Mesh) => boolean = () => true
) {
	const parts = group.children.filter(
		(child): child is THREE.Mesh => child instanceof THREE.Mesh && which(child)
	);
	if (!parts.length) return;
	group.remove(...parts);
	group.add(new THREE.Mesh(bake(parts), material));
}

/**
 * Takes something out of its world and frees its shapes and paints. A picture on a paint isn't freed with it: it may
 * be shared.
 */
export function free(root: THREE.Object3D) {
	const done = new Set<{ dispose(): void }>();
	root.traverse((object) => {
		const { geometry, material } = object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
		if (geometry) done.add(geometry);
		if (material) done.add(material);
		if (object instanceof THREE.InstancedMesh) done.add(object);
	});
	for (const thing of done) thing.dispose();
	root.removeFromParent();
}
