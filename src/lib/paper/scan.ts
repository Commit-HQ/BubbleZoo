// From a photo of a colouring sheet to a texture: find the ArUco markers, work out the paper's homography, cut
// out the drawing area and the name flat, as if they'd been scanned, then even out the paper (a hand's shadow,
// a lamp off to one side, yellow light) so that white paper turns white and the crayons look vivid. No browser
// and no DOM: it runs in a Web Worker and in Node (for tests).

import { AR } from './aruco/aruco.js';
import type { Pt } from './art.ts';
import { apply, homography, type Homography } from './homography.ts';
import { ART, artToMm, DICTIONARY, markerCorners, NAME, PAGE } from './sheet.ts';

export type Frame = { width: number; height: number; data: Uint8ClampedArray };

export type Found = {
	speciesIndex: number;
	/** How many of the sheet's markers were found (1–4). */
	markers: number;
	/** Paper (mm) → image (px). */
	h: Homography;
	/** The paper's corners in the image (px): top left, top right, bottom right, bottom left. */
	quad: Pt[];
};

type Marker = { id: number; corners: { x: number; y: number }[]; hammingDistance: number };
type Detector = { detect(image: Frame): Marker[] };

let detector: Detector | undefined;

/** Finds a sheet in the image. `species` is the number of species (higher marker IDs are ignored). */
export function findPage(frame: Frame, species: number): Found | undefined {
	detector ??= new AR.Detector({
		dictionaryName: DICTIONARY,
		maxHammingDistance: 2
	}) as unknown as Detector;
	const markers = detector
		.detect(frame)
		.filter((m) => m.id < species * 4 && m.hammingDistance <= 2);
	if (!markers.length) return undefined;
	const groups = new Map<number, Map<number, Marker>>();
	for (const marker of markers) {
		const group = groups.get(marker.id >> 2) ?? new Map<number, Marker>();
		const corner = marker.id & 3;
		const known = group.get(corner);
		if (!known || known.hammingDistance > marker.hammingDistance) group.set(corner, marker);
		groups.set(marker.id >> 2, group);
	}
	const [speciesIndex, group] = [...groups.entries()].sort((a, b) => b[1].size - a[1].size)[0];
	let chosen = [...group.values()];
	let h = solve(chosen);
	// If one marker is far off (misread), drop it and solve again.
	while (h && chosen.length >= 3) {
		const errors = chosen.map((marker) => markerError(h!, marker));
		const worst = errors.indexOf(Math.max(...errors));
		if (errors[worst] < 0.08) break;
		chosen = chosen.filter((_, i) => i !== worst);
		h = solve(chosen);
	}
	if (!h) return undefined;
	const quad = (
		[
			[0, 0],
			[PAGE.w, 0],
			[PAGE.w, PAGE.h],
			[0, PAGE.h]
		] as Pt[]
	).map((p) => apply(h!, p));
	return { speciesIndex, markers: chosen.length, h, quad };
}

function solve(markers: Marker[]) {
	const from: Pt[] = [];
	const to: Pt[] = [];
	for (const marker of markers) {
		const corners = markerCorners(marker.id & 3);
		marker.corners.forEach((c, k) => {
			from.push(corners[k]);
			to.push([c.x, c.y]);
		});
	}
	return homography(from, to);
}

/** How far a marker's corners stray from the homography, as a fraction of the marker's size. */
function markerError(h: Homography, marker: Marker) {
	const corners = markerCorners(marker.id & 3);
	const size =
		Math.hypot(
			marker.corners[1].x - marker.corners[0].x,
			marker.corners[1].y - marker.corners[0].y
		) || 1;
	let worst = 0;
	marker.corners.forEach((c, k) => {
		const [x, y] = apply(h, corners[k]);
		worst = Math.max(worst, Math.hypot(x - c.x, y - c.y) / size);
	});
	return worst;
}

function sampler(frame: Frame) {
	const { width, height, data } = frame;
	return (x: number, y: number, out: number[]) => {
		x = Math.min(width - 1.001, Math.max(0, x - 0.5));
		y = Math.min(height - 1.001, Math.max(0, y - 0.5));
		const x0 = Math.floor(x);
		const y0 = Math.floor(y);
		const tx = x - x0;
		const ty = y - y0;
		const i00 = (y0 * width + x0) * 4;
		const i10 = i00 + 4;
		const i01 = i00 + width * 4;
		const i11 = i01 + 4;
		for (let c = 0; c < 3; c++) {
			const top = data[i00 + c] * (1 - tx) + data[i10 + c] * tx;
			const bottom = data[i01 + c] * (1 - tx) + data[i11 + c] * tx;
			out[c] += top * (1 - ty) + bottom * ty;
		}
	};
}

/** Cuts a rectangle of paper (mm) into a `w × hgt` px image, with more samples per pixel from a sharper photo. */
function warp(
	frame: Frame,
	h: Homography,
	mm: { x: number; y: number; w: number; h: number },
	w: number,
	hgt: number
): Frame {
	const sample = sampler(frame);
	const [ax, ay] = apply(h, [mm.x, mm.y]);
	const [bx, by] = apply(h, [mm.x + mm.w, mm.y]);
	const density = Math.hypot(bx - ax, by - ay) / w;
	const ss = Math.max(1, Math.min(3, Math.round(density / 1.2)));
	const out = new Uint8ClampedArray(w * hgt * 4);
	const acc = [0, 0, 0];
	for (let y = 0; y < hgt; y++) {
		for (let x = 0; x < w; x++) {
			acc[0] = acc[1] = acc[2] = 0;
			for (let j = 0; j < ss; j++) {
				for (let i = 0; i < ss; i++) {
					const px = mm.x + ((x + (i + 0.5) / ss) / w) * mm.w;
					const py = mm.y + ((y + (j + 0.5) / ss) / hgt) * mm.h;
					const [sx, sy] = apply(h, [px, py]);
					sample(sx, sy, acc);
				}
			}
			const o = (y * w + x) * 4;
			const n = ss * ss;
			out[o] = acc[0] / n;
			out[o + 1] = acc[1] / n;
			out[o + 2] = acc[2] / n;
			out[o + 3] = 255;
		}
	}
	return { width: w, height: hgt, data: out };
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/** The paper's colour, from strips by the sheet's left and right edges, where there's no drawing or text. */
function paperFromMargins(frame: Frame, h: Homography) {
	const sample = sampler(frame);
	const samples: number[][] = [];
	for (const x of [5, 9, 13, PAGE.w - 13, PAGE.w - 9, PAGE.w - 5]) {
		for (let y = 38; y <= 172; y += 4) {
			const [sx, sy] = apply(h, [x, y]);
			if (sx < 0 || sy < 0 || sx >= frame.width || sy >= frame.height) continue;
			const acc = [0, 0, 0];
			sample(sx, sy, acc);
			samples.push(acc);
		}
	}
	if (samples.length < 6) return undefined;
	samples.sort((a, b) => luma(b[0], b[1], b[2]) - luma(a[0], a[1], a[2]));
	const bright = samples.slice(0, Math.max(3, Math.floor(samples.length * 0.5)));
	return [0, 1, 2].map((c) => bright.reduce((sum, s) => sum + s[c], 0) / bright.length);
}

/**
 * Evens out the paper: finds the paper's colour cell by cell (bright pixels that aren't a printed line), gives
 * cells covered in crayon the paper of their neighbours, and divides every pixel by the paper's colour there.
 */
function flatten(picture: Frame, ink: Uint8Array | undefined, global: number[] | undefined) {
	const { width, height, data } = picture;
	const cell = 40;
	const gx = Math.ceil(width / cell);
	const gy = Math.ceil(height / cell);
	const grid: (number[] | undefined)[] = new Array(gx * gy).fill(undefined);
	const values: { l: number; r: number; g: number; b: number }[] = [];
	const reference = global ?? [235, 235, 235];
	const refLuma = luma(reference[0], reference[1], reference[2]);
	for (let cy = 0; cy < gy; cy++) {
		for (let cx = 0; cx < gx; cx++) {
			values.length = 0;
			for (let y = cy * cell; y < Math.min(height, (cy + 1) * cell); y += 2) {
				for (let x = cx * cell; x < Math.min(width, (cx + 1) * cell); x += 2) {
					const i = y * width + x;
					if (ink?.[i]) continue;
					const r = data[i * 4];
					const g = data[i * 4 + 1];
					const b = data[i * 4 + 2];
					values.push({ l: luma(r, g, b), r, g, b });
				}
			}
			if (values.length < 40) continue;
			values.sort((a, b) => b.l - a.l);
			const top = values.slice(0, Math.max(8, Math.floor(values.length * 0.2)));
			const r = top.reduce((s, v) => s + v.r, 0) / top.length;
			const g = top.reduce((s, v) => s + v.g, 0) / top.length;
			const b = top.reduce((s, v) => s + v.b, 0) / top.length;
			const l = luma(r, g, b);
			// Paper is bright, with little colour compared with the paper in the margins; anything else is crayon.
			const tint = Math.max(
				Math.abs(r / reference[0] - g / reference[1]),
				Math.abs(g / reference[1] - b / reference[2]),
				Math.abs(r / reference[0] - b / reference[2])
			);
			if (l > refLuma * 0.62 && tint < 0.14) grid[cy * gx + cx] = [r, g, b];
		}
	}
	// Fill the grid's holes from their neighbours; with no paper anywhere, use the paper from the sheet's margins.
	if (!grid.some(Boolean)) grid.fill(reference);
	for (let pass = 0; pass < gx + gy && grid.some((v) => !v); pass++) {
		const next = grid.slice();
		for (let cy = 0; cy < gy; cy++) {
			for (let cx = 0; cx < gx; cx++) {
				if (grid[cy * gx + cx]) continue;
				const around: number[][] = [];
				for (const [dx, dy] of [
					[1, 0],
					[-1, 0],
					[0, 1],
					[0, -1],
					[1, 1],
					[-1, -1],
					[1, -1],
					[-1, 1]
				]) {
					const v = grid[(cy + dy) * gx + (cx + dx)];
					if (cx + dx >= 0 && cy + dy >= 0 && cx + dx < gx && cy + dy < gy && v) around.push(v);
				}
				if (around.length)
					next[cy * gx + cx] = [0, 1, 2].map(
						(c) => around.reduce((s, v) => s + v[c], 0) / around.length
					);
			}
		}
		grid.splice(0, grid.length, ...next);
	}
	const paper = grid as number[][];
	const out = new Uint8ClampedArray(data.length);
	for (let y = 0; y < height; y++) {
		const fy = Math.min(gy - 1, Math.max(0, (y + 0.5) / cell - 0.5));
		const y0 = Math.floor(fy);
		const y1 = Math.min(gy - 1, y0 + 1);
		const ty = fy - y0;
		for (let x = 0; x < width; x++) {
			const fx = Math.min(gx - 1, Math.max(0, (x + 0.5) / cell - 0.5));
			const x0 = Math.floor(fx);
			const x1 = Math.min(gx - 1, x0 + 1);
			const tx = fx - x0;
			const i = (y * width + x) * 4;
			let r = 0;
			let g = 0;
			let b = 0;
			for (let c = 0; c < 3; c++) {
				const p =
					(paper[y0 * gx + x0][c] * (1 - tx) + paper[y0 * gx + x1][c] * tx) * (1 - ty) +
					(paper[y1 * gx + x0][c] * (1 - tx) + paper[y1 * gx + x1][c] * tx) * ty;
				const v = Math.min(1, data[i + c] / Math.max(30, p));
				if (c === 0) r = v;
				else if (c === 1) g = v;
				else b = v;
			}
			// Slightly stronger colours and a deeper black, as from a good scanner.
			const l = 0.299 * r + 0.587 * g + 0.114 * b;
			const boost = 1.3;
			r = l + (r - l) * boost;
			g = l + (g - l) * boost;
			b = l + (b - l) * boost;
			const curve = (v: number) => Math.min(1, Math.max(0, (v - 0.06) / 0.92));
			out[i] = curve(r) * 247;
			out[i + 1] = curve(g) * 247;
			out[i + 2] = curve(b) * 244;
			out[i + 3] = 255;
		}
	}
	return { width, height, data: out };
}

/** The name as ink on transparent, trimmed to what was written; undefined if the name line was left empty. */
function nameOf(crop: Frame): Frame | undefined {
	const { width, height, data } = crop;
	const lumas: number[] = [];
	for (let i = 0; i < width * height; i++)
		lumas.push(luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]));
	const sorted = [...lumas].sort((a, b) => a - b);
	const paper = sorted[Math.floor(sorted.length * 0.9)] || 255;
	let ink = 0;
	let x0 = width,
		y0 = height,
		x1 = -1,
		y1 = -1;
	const out = new Uint8ClampedArray(data.length);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const i = y * width + x;
			const l = lumas[i] / paper;
			const alpha = Math.min(1, Math.max(0, (0.72 - l) / 0.3));
			if (alpha > 0.5) {
				ink++;
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				y0 = Math.min(y0, y);
				y1 = Math.max(y1, y);
			}
			for (let c = 0; c < 3; c++)
				out[i * 4 + c] = Math.min(255, (data[i * 4 + c] / paper) * 255 * 0.55);
			out[i * 4 + 3] = alpha * 255;
		}
	}
	if (ink < width * height * 0.004 || x1 - x0 < 8) return undefined;
	const pad = 6;
	x0 = Math.max(0, x0 - pad);
	y0 = Math.max(0, y0 - pad);
	x1 = Math.min(width - 1, x1 + pad);
	y1 = Math.min(height - 1, y1 + pad);
	const w = x1 - x0 + 1;
	const h = y1 - y0 + 1;
	const trimmed = new Uint8ClampedArray(w * h * 4);
	for (let y = 0; y < h; y++)
		trimmed.set(
			out.subarray(((y + y0) * width + x0) * 4, ((y + y0) * width + x0 + w) * 4),
			y * w * 4
		);
	return { width: w, height: h, data: trimmed };
}

export type Extracted = { picture: Frame; name?: Frame };

/** Makes the creature's texture (1000 × 560) and the name's picture from a photo and the sheet found in it. */
export function extract(frame: Frame, found: Found, ink?: Uint8Array): Extracted {
	const global = paperFromMargins(frame, found.h);
	const raw = warp(
		frame,
		found.h,
		{ x: ART.x, y: ART.y, w: ART.w * ART.mm, h: ART.h * ART.mm },
		ART.w,
		ART.h
	);
	const picture = flatten(raw, ink, global);
	const nameCrop = warp(
		frame,
		found.h,
		{ x: NAME.x, y: NAME.y, w: NAME.w, h: NAME.h - 1.4 },
		440,
		Math.round(((NAME.h - 1.4) / NAME.w) * 440)
	);
	return { picture, name: nameOf(nameCrop) };
}

/** Where a point of the drawing area lands in the photo (for tests). */
export function artOnPhoto(found: Found, u: number, v: number) {
	return apply(found.h, artToMm(u, v));
}
