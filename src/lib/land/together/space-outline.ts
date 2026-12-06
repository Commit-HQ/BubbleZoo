// A creature's outline as a constellation's stars: a dozen or two points on the edge of its body, where the
// edge turns most (the tips of its ears, fins, tail and feet), so that joined by lines they still look like it.
// Found from the outline's mask (src/lib/sea/mesh.ts), made smaller first, so it's quick.

import type { Pt } from '#lib/paper/art.ts';
import { contours, type Shape } from '#lib/sea/mesh.ts';

/** The mask's size (drawing units) and how much smaller it's looked at. */
const MASK = { width: 1000, height: 560, shrink: 5 };

/** The fewest and the most stars an outline gets. */
export const STARS = { least: 12, most: 24 };

function area(loop: Pt[]) {
	let sum = 0;
	for (let i = 0; i < loop.length; i++) {
		const [ax, ay] = loop[i];
		const [bx, by] = loop[(i + 1) % loop.length];
		sum += ax * by - bx * ay;
	}
	return sum / 2;
}

/** How far a point is from the line through two others. */
function off([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt) {
	const dx = bx - ax;
	const dy = by - ay;
	const length = Math.hypot(dx, dy);
	if (length < 1e-9) return Math.hypot(px - ax, py - ay);
	return Math.abs(dx * (ay - py) - dy * (ax - px)) / length;
}

/** The points of an open line that matter, Douglas and Peucker's way: those further than `tolerance` off it. */
function keep(line: Pt[], tolerance: number): Pt[] {
	const kept = new Uint8Array(line.length);
	kept[0] = kept[line.length - 1] = 1;
	const stack: [number, number][] = [[0, line.length - 1]];
	while (stack.length) {
		const [a, b] = stack.pop()!;
		let far = -1;
		let most = tolerance;
		for (let i = a + 1; i < b; i++) {
			const d = off(line[i], line[a], line[b]);
			if (d > most) {
				most = d;
				far = i;
			}
		}
		if (far < 0) continue;
		kept[far] = 1;
		stack.push([a, far], [far, b]);
	}
	return line.filter((_, i) => kept[i]);
}

/** A closed line's points that matter: split at the point furthest from its first, each half kept as a line. */
function simplify(loop: Pt[], tolerance: number): Pt[] {
	let far = 0;
	let most = 0;
	for (let i = 1; i < loop.length; i++) {
		const d = Math.hypot(loop[i][0] - loop[0][0], loop[i][1] - loop[0][1]);
		if (d > most) {
			most = d;
			far = i;
		}
	}
	const first = keep(loop.slice(0, far + 1), tolerance);
	const second = keep([...loop.slice(far), loop[0]], tolerance);
	return [...first, ...second.slice(1, -1)];
}

/** Adds a point in the middle of the longest side until there are `count`. */
function fill(points: Pt[], count: number) {
	const out = [...points];
	while (out.length < count) {
		let longest = 0;
		let at = 0;
		for (let i = 0; i < out.length; i++) {
			const [ax, ay] = out[i];
			const [bx, by] = out[(i + 1) % out.length];
			const d = Math.hypot(bx - ax, by - ay);
			if (d > longest) {
				longest = d;
				at = i;
			}
		}
		const [ax, ay] = out[at];
		const [bx, by] = out[(at + 1) % out.length];
		out.splice(at + 1, 0, [(ax + bx) / 2, (ay + by) / 2]);
	}
	return out;
}

/** Leaves out points nearer than `gap` to the one before them, so no two stars sit on each other. */
function apart(points: Pt[], gap: number) {
	const out: Pt[] = [];
	for (const p of points) {
		const last = out[out.length - 1];
		if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= gap) out.push(p);
	}
	while (out.length > 3) {
		const [a, b] = [out[0], out[out.length - 1]];
		if (Math.hypot(a[0] - b[0], a[1] - b[1]) >= gap) break;
		out.pop();
	}
	return out;
}

/**
 * A creature's outline as a constellation's points, in its body's local units (x right, y up, its longer side
 * 1), going round it from its top; none if its mask has no outline.
 */
export function outline(shape: Shape): Pt[] {
	const { width, height, shrink } = MASK;
	const w = width / shrink;
	const h = height / shrink;
	const value = new Float32Array(w * h);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			let inside = 0;
			for (let dy = 0; dy < shrink; dy++)
				for (let dx = 0; dx < shrink; dx++)
					inside += shape.mask[(y * shrink + dy) * width + x * shrink + dx];
			value[y * w + x] = inside / (shrink * shrink);
		}
	const loops = contours(value, w, h);
	if (!loops.length) return [];
	const loop = loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
	const xs = loop.map(([x]) => x);
	const ys = loop.map(([, y]) => y);
	const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
	// The tolerance that leaves between the fewest and the most points.
	let tolerance = size * 0.03;
	let points = simplify(loop, tolerance);
	for (let i = 0; i < 16 && (points.length > STARS.most || points.length < STARS.least); i++) {
		tolerance *= points.length > STARS.most ? 1.25 : 0.8;
		points = simplify(loop, tolerance);
	}
	points = apart(points, size * 0.05);
	if (points.length > STARS.most) points = apart(points, size * 0.09);
	points = fill(points, STARS.least);
	// From its top, round the way it goes.
	let top = 0;
	for (let i = 1; i < points.length; i++) if (points[i][1] < points[top][1]) top = i;
	points = [...points.slice(top), ...points.slice(0, top)];
	return points.map(([x, y]) => shape.toLocal(x * shrink, y * shrink));
}

/** A five-pointed star's outline, for when there's no creature's to draw (local units, as `outline`). */
export function star(): Pt[] {
	return Array.from({ length: 10 }, (_, i) => {
		const angle = Math.PI / 2 + (i * Math.PI) / 5;
		const r = i % 2 ? 0.2 : 0.5;
		return [Math.cos(angle) * r, Math.sin(angle) * r] as Pt;
	});
}
