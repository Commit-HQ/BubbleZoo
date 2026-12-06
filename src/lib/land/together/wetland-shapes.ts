// The shapes of Kopački rit's frogs' choir (wetland-choir.ts), cut out of paper like the jumping fish: a green
// frog sitting and looking at the children, with big eyes on top, a smile, pink cheeks and a dark edge so it
// stands out on the grass; its throat sac, which puffs out as it sings; a note, ♪, that floats up from a
// singer; and the full moon that rises over the pond. Each is baked into one shape with its colours in its
// corners (happenings.ts: `bake`), so a whole choir is one drawing for the graphics.

import * as THREE from 'three';
import type { Pt } from '#lib/paper/art.ts';
import { bake, blobMesh, strokeMesh } from '../happenings.ts';

/** How far the parts of a frog stand in front of each other, so they never flicker. */
const LAYER = 0.004;
/** The dark edge around a frog, in its own units (it is about one unit wide). */
const EDGE = 0.045;

const GREEN = '#72cc52';
const DARK = '#4f9e3e';
const EDGE_COLOUR = '#24502a';
const BELLY = '#c6ec8e';

/** Paints by colour, kept to free them once the parts are baked (bake only reads their colours). */
function paints() {
	const made = new Map<string, THREE.MeshBasicMaterial>();
	const paint = (colour: string) => {
		let material = made.get(colour);
		if (!material) {
			material = new THREE.MeshBasicMaterial({ color: colour });
			made.set(colour, material);
		}
		return material;
	};
	const free = () => {
		for (const material of made.values()) material.dispose();
	};
	return { paint, free };
}

/** An oval of radii `rx` and `ry` around (x, y), at depth `z`. */
function oval(x: number, y: number, rx: number, ry: number, material: THREE.Material, z: number) {
	const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 18), material);
	mesh.position.set(x, y, z);
	mesh.scale.set(rx, ry, 1);
	return mesh;
}

/** The points pushed out from `centre` by `by`, for a shape's dark edge. */
function grown(points: Pt[], centre: Pt, by: number): Pt[] {
	return points.map(([x, y]) => {
		const dx = x - centre[0];
		const dy = y - centre[1];
		const length = Math.hypot(dx, dy) || 1;
		return [x + (dx / length) * by, y + (dy / length) * by];
	});
}

// The frog's body seen from the front, sitting: wide at the bottom, its head rounded on top. Its feet are at
// y = 0, and it is about one unit wide.
const BODY: Pt[] = [
	[-0.46, 0.05],
	[-0.49, 0.2],
	[-0.43, 0.37],
	[-0.29, 0.49],
	[0, 0.53],
	[0.29, 0.49],
	[0.43, 0.37],
	[0.49, 0.2],
	[0.46, 0.05],
	[0.25, 0.0],
	[0, -0.01],
	[-0.25, 0.0]
];

/** Where its mouth is: the throat sac puffs out just under it. */
export const MOUTH = 0.355;
/** How big the throat sac gets, as its radius, puffed right out. */
export const SAC = 0.2;
/** How tall a frog is, with its eyes. */
export const HEIGHT = 0.74;

/** The frog: one shape, its colours in its corners. */
export function frogGeometry() {
	const { paint, free } = paints();
	const edge = paint(EDGE_COLOUR);
	const green = paint(GREEN);
	const dark = paint(DARK);
	const parts: THREE.Mesh[] = [];
	const eyes = [-0.22, 0.22];
	// The dark edge, behind everything: around the body, the eye bumps, the thighs and the feet.
	parts.push(blobMesh(grown(BODY, [0, 0.26], EDGE), edge, 0));
	for (const x of eyes) parts.push(oval(x, 0.56, 0.16 + EDGE, 0.15 + EDGE, edge, 0));
	for (const side of [-1, 1]) {
		parts.push(oval(side * 0.4, 0.1, 0.17 + EDGE, 0.11 + EDGE, edge, 0));
		parts.push(oval(side * 0.17, 0.01, 0.11 + EDGE, 0.05 + EDGE, edge, 0));
	}
	// The thighs, folded at the sides, then the body and the bumps the eyes sit in.
	for (const side of [-1, 1]) parts.push(oval(side * 0.4, 0.1, 0.17, 0.11, dark, LAYER));
	parts.push(blobMesh(BODY, green, LAYER * 2));
	for (const x of eyes) parts.push(oval(x, 0.56, 0.16, 0.15, green, LAYER * 2));
	// The belly, the spots on its head, and the front feet.
	parts.push(oval(0, 0.16, 0.26, 0.14, paint(BELLY), LAYER * 3));
	parts.push(oval(-0.08, 0.46, 0.04, 0.035, dark, LAYER * 3));
	parts.push(oval(0.1, 0.44, 0.03, 0.026, dark, LAYER * 3));
	for (const side of [-1, 1]) parts.push(oval(side * 0.17, 0.01, 0.11, 0.05, dark, LAYER * 3));
	// The face: eyes looking at the children, rosy cheeks, and a wide smile.
	for (const x of eyes) {
		parts.push(oval(x, 0.58, 0.115, 0.115, paint('#ffffff'), LAYER * 4));
		parts.push(oval(x, 0.57, 0.062, 0.068, paint('#1d1a18'), LAYER * 5));
		parts.push(oval(x + 0.03, 0.61, 0.022, 0.022, paint('#ffffff'), LAYER * 6));
		parts.push(oval(x * 1.38, 0.33, 0.05, 0.04, paint('#ff9fb5'), LAYER * 4));
	}
	parts.push(
		strokeMesh(
			[
				[-0.21, MOUTH + 0.05],
				[0, MOUTH],
				[0.21, MOUTH + 0.05]
			],
			0.028,
			edge,
			LAYER * 5
		)
	);
	const geometry = bake(parts);
	free();
	return geometry;
}

/** The throat sac, a pale bubble with a shine, one unit across its radius, around its middle. */
export function sacGeometry() {
	const { paint, free } = paints();
	const geometry = bake([
		oval(0, 0, 1.12, 1.12, paint('#b8862a'), 0),
		oval(0, 0, 1, 1, paint('#ffe98a'), LAYER * 2),
		oval(-0.32, 0.3, 0.26, 0.22, paint('#ffffff'), LAYER * 4)
	]);
	free();
	return geometry;
}

/** A note, ♪, about half a unit tall, white, for the colour of its pitch. */
export function noteGeometry() {
	const { paint, free } = paints();
	const white = paint('#ffffff');
	const head = oval(0, 0, 0.13, 0.095, white, 0);
	head.rotation.z = 0.35;
	const geometry = bake([
		head,
		strokeMesh(
			[
				[0.105, 0.02],
				[0.105, 0.46]
			],
			0.04,
			white
		),
		strokeMesh(
			[
				[0.105, 0.45],
				[0.2, 0.38],
				[0.25, 0.26]
			],
			0.05,
			white
		)
	]);
	free();
	return geometry;
}

/** The full moon, a unit across its radius, pale gold with a few soft craters. */
export function moonGeometry() {
	const { paint, free } = paints();
	const crater = paint('#efe0ae');
	const geometry = bake([
		oval(0, 0, 1, 1, paint('#fff7d9'), 0),
		oval(0.32, 0.3, 0.2, 0.18, crater, LAYER),
		oval(-0.3, -0.14, 0.25, 0.22, crater, LAYER),
		oval(0.22, -0.42, 0.13, 0.12, crater, LAYER),
		oval(-0.42, 0.42, 0.09, 0.08, crater, LAYER)
	]);
	free();
	return geometry;
}
