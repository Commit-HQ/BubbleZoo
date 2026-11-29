// Geometry for the colouring sheets: smooth shapes through a few points, tapering tubes for tentacles and
// tails, and circles. Everything is in drawing units (the drawing area is 1000 × 560, y grows downwards). The
// same SVG path goes onto the paper and into the mask of the 3D figure, so the outline on the paper and the
// figure's edge in the sea always line up. Needs no browser, so it also runs in Node (scripts/fake-camera.mjs).

export type Pt = [number, number];

const round = (value: number) => Math.round(value * 10) / 10;

/** An SVG path through the points in straight lines (the points are dense anyway). */
export function pathOf(points: Pt[], closed: boolean) {
	const body = points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L');
	return `M${body}${closed ? 'Z' : ''}`;
}

/**
 * A centripetal Catmull-Rom spline through the points: a smooth line that passes exactly through the given
 * points and makes no loops or cusps, even when the points are unevenly spaced.
 */
export function spline(points: Pt[], closed: boolean, perSegment = 12): Pt[] {
	const n = points.length;
	const at = (i: number): Pt => {
		if (closed) return points[((i % n) + n) % n];
		if (i < 0) return [2 * points[0][0] - points[1][0], 2 * points[0][1] - points[1][1]];
		if (i >= n)
			return [2 * points[n - 1][0] - points[n - 2][0], 2 * points[n - 1][1] - points[n - 2][1]];
		return points[i];
	};
	const lerp = (a: Pt, b: Pt, ta: number, tb: number, t: number): Pt => {
		const w = (t - ta) / (tb - ta);
		return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
	};
	const knot = (a: Pt, b: Pt) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
	const out: Pt[] = [];
	const segments = closed ? n : n - 1;
	for (let i = 0; i < segments; i++) {
		const p0 = at(i - 1);
		const p1 = at(i);
		const p2 = at(i + 1);
		const p3 = at(i + 2);
		const t0 = 0;
		const t1 = t0 + knot(p0, p1);
		const t2 = t1 + knot(p1, p2);
		const t3 = t2 + knot(p2, p3);
		for (let s = 0; s < perSegment; s++) {
			const t = t1 + ((t2 - t1) * s) / perSegment;
			const a1 = lerp(p0, p1, t0, t1, t);
			const a2 = lerp(p1, p2, t1, t2, t);
			const a3 = lerp(p2, p3, t2, t3, t);
			const b1 = lerp(a1, a2, t0, t2, t);
			const b2 = lerp(a2, a3, t1, t3, t);
			out.push(lerp(b1, b2, t1, t2, t));
		}
	}
	if (!closed) out.push(points[n - 1]);
	return out;
}

/** A smooth closed shape through the points (a body, a fin, a head). */
export const blob = (points: Pt[]) => pathOf(spline(points, true), true);

/** A smooth open line through the points (gills, stripes, a smile). */
export const line = (points: Pt[]) => pathOf(spline(points, false), false);

/** Straight lines between the points (the plates of a shell). */
export const poly = (points: Pt[], closed = false) => pathOf(points, closed);

/** A circle as an SVG path. */
export const circle = (cx: number, cy: number, r: number) =>
	`M${round(cx - r)} ${round(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

type Centre = { points: Pt[]; lengths: number[]; total: number };

function centreline(points: Pt[]): Centre {
	const dense = spline(points, false, 14);
	const lengths = [0];
	for (let i = 1; i < dense.length; i++) {
		lengths.push(
			lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1])
		);
	}
	return { points: dense, lengths, total: lengths[lengths.length - 1] };
}

function frame(c: Centre, i: number) {
	const a = c.points[Math.max(0, i - 1)];
	const b = c.points[Math.min(c.points.length - 1, i + 1)];
	const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
	return { tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l };
}

/**
 * A tube that tapers from a width of `w0` to `w1` along a smooth line through the points, with a round tip. Its
 * start is cut off straight, since it's always hidden inside the body.
 */
export function tube(points: Pt[], w0: number, w1: number) {
	const c = centreline(points);
	const left: Pt[] = [];
	const right: Pt[] = [];
	for (let i = 0; i < c.points.length; i++) {
		const { tx, ty } = frame(c, i);
		const w = (w0 + (w1 - w0) * (c.lengths[i] / c.total)) / 2;
		const [x, y] = c.points[i];
		left.push([x - ty * w, y + tx * w]);
		right.push([x + ty * w, y - tx * w]);
	}
	const last = c.points.length - 1;
	const { tx, ty } = frame(c, last);
	const [x, y] = c.points[last];
	const cap: Pt[] = [];
	for (let k = 1; k < 10; k++) {
		const angle = (k / 10) * Math.PI;
		const w = w1 / 2;
		cap.push([
			x + w * (-ty * Math.cos(angle) + tx * Math.sin(angle)),
			y + w * (tx * Math.cos(angle) + ty * Math.sin(angle))
		]);
	}
	return pathOf([...left, ...cap, ...right.reverse()], true);
}

/** Short lines across a tube (the rings on a tail), at the given fractions of its length. */
export function tubeRings(points: Pt[], w0: number, w1: number, at: number[]) {
	const c = centreline(points);
	return at.map((fraction) => {
		const target = fraction * c.total;
		const i = Math.max(
			0,
			c.lengths.findIndex((length) => length >= target)
		);
		const { tx, ty } = frame(c, i);
		const w = ((w0 + (w1 - w0) * fraction) / 2) * 1.1;
		const [x, y] = c.points[i];
		return pathOf(
			[
				[x - ty * w, y + tx * w],
				[x + ty * w, y - tx * w]
			],
			false
		);
	});
}

/** The same shape mirrored about the vertical axis x = `axis` (an octopus's left and right tentacles). */
export function mirror(points: Pt[], axis = 500): Pt[] {
	return points.map(([x, y]) => [2 * axis - x, y]);
}
