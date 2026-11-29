// The homography: how points on the paper (mm) map to points in the photo (px) when the paper is held at an
// angle to the camera. A normalised DLT, solved by least squares over every corner of every marker found.

import type { Pt } from './art.ts';

/** A 3 × 3 matrix, row by row. */
export type Homography = number[];

function normaliser(points: Pt[]) {
	let cx = 0;
	let cy = 0;
	for (const [x, y] of points) {
		cx += x;
		cy += y;
	}
	cx /= points.length;
	cy /= points.length;
	let spread = 0;
	for (const [x, y] of points) spread += Math.hypot(x - cx, y - cy);
	const s = Math.SQRT2 / (spread / points.length || 1);
	return {
		forward: [s, 0, -s * cx, 0, s, -s * cy, 0, 0, 1],
		inverse: [1 / s, 0, cx, 0, 1 / s, cy, 0, 0, 1]
	};
}

function multiply(a: number[], b: number[]) {
	const out = new Array<number>(9).fill(0);
	for (let r = 0; r < 3; r++)
		for (let c = 0; c < 3; c++)
			for (let k = 0; k < 3; k++) out[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];
	return out;
}

/** Solves A·x = b (Gaussian elimination with partial pivoting). Returns undefined if the system is singular. */
function solve(a: number[][], b: number[]) {
	const n = b.length;
	for (let col = 0; col < n; col++) {
		let pivot = col;
		for (let row = col + 1; row < n; row++)
			if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
		if (Math.abs(a[pivot][col]) < 1e-12) return undefined;
		[a[col], a[pivot]] = [a[pivot], a[col]];
		[b[col], b[pivot]] = [b[pivot], b[col]];
		for (let row = col + 1; row < n; row++) {
			const f = a[row][col] / a[col][col];
			for (let k = col; k < n; k++) a[row][k] -= f * a[col][k];
			b[row] -= f * b[col];
		}
	}
	const x = new Array<number>(n).fill(0);
	for (let row = n - 1; row >= 0; row--) {
		let sum = b[row];
		for (let k = row + 1; k < n; k++) sum -= a[row][k] * x[k];
		x[row] = sum / a[row][row];
	}
	return x;
}

/** The homography that maps `from` onto `to` (at least 4 pairs of points). */
export function homography(from: Pt[], to: Pt[]): Homography | undefined {
	if (from.length < 4) return undefined;
	const nf = normaliser(from);
	const nt = normaliser(to);
	const ata = Array.from({ length: 8 }, () => new Array<number>(8).fill(0));
	const atb = new Array<number>(8).fill(0);
	for (let i = 0; i < from.length; i++) {
		const [x, y] = apply(nf.forward, from[i]);
		const [u, v] = apply(nt.forward, to[i]);
		const rows: [number[], number][] = [
			[[x, y, 1, 0, 0, 0, -u * x, -u * y], u],
			[[0, 0, 0, x, y, 1, -v * x, -v * y], v]
		];
		for (const [row, value] of rows) {
			for (let r = 0; r < 8; r++) {
				atb[r] += row[r] * value;
				for (let c = 0; c < 8; c++) ata[r][c] += row[r] * row[c];
			}
		}
	}
	const h = solve(ata, atb);
	if (!h || h.some((value) => !Number.isFinite(value))) return undefined;
	const result = multiply(nt.inverse, multiply([...h, 1], nf.forward));
	const scale = result[8] || 1;
	return result.map((value) => value / scale);
}

export function apply(h: Homography, [x, y]: Pt): Pt {
	const w = h[6] * x + h[7] * y + h[8];
	return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}
