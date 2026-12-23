import { expect, it } from 'vitest';
import type { Pt } from './art.ts';
import { AR } from './aruco/aruco.js';
import { apply, homography } from './homography.ts';
import { extract, findPage, type Frame } from './scan.ts';
import { ART, DICTIONARY, MARKER, MARKER_AT, markerId, NAME, PAGE } from './sheet.ts';

// A photo of a sheet, drawn here pixel by pixel: the paper at an angle on a dark table, a little grey as under
// a lamp, with its four markers, a red patch where a child coloured, and a stroke on the name's line. The camera
// and the browser aren't needed to check that the sheet is found and flattened.

const { codeList } = new AR.Dictionary(DICTIONARY) as unknown as { codeList: string[] };
const species = 2;
const corners: Pt[] = [
	[150, 80],
	[820, 50],
	[858, 500],
	[110, 470]
];
const red: Pt = [ART.x + 500 * ART.mm, ART.y + 280 * ART.mm];

type Paint = [number, number, number];

/** The colour of a point of the sheet, in millimetres; `hidden` is a marker a hand covers. */
function sheetAt(x: number, y: number, hidden?: number): Paint {
	for (let corner = 0; corner < 4; corner++) {
		const [mx, my] = MARKER_AT[corner];
		if (x < mx || y < my || x >= mx + MARKER || y >= my + MARKER) continue;
		if (corner === hidden) return [214, 160, 130];
		const col = Math.floor(((x - mx) / MARKER) * 8);
		const row = Math.floor(((y - my) / MARKER) * 8);
		if (row === 0 || col === 0 || row === 7 || col === 7) return [20, 20, 20];
		const code = codeList[markerId(species, corner)];
		return code[(row - 1) * 6 + (col - 1)] === '1' ? [222, 220, 212] : [20, 20, 20];
	}
	if (Math.hypot(x - red[0], y - red[1]) < 30) return [200, 40, 50];
	// The child's name: a stroke along the line.
	if (x > NAME.x + 8 && x < NAME.x + 50 && Math.abs(y - (NAME.y + NAME.h - 6)) < 1.2)
		return [30, 50, 150];
	return [222, 220, 212];
}

function photo(hidden?: number): Frame {
	const width = 960;
	const height = 540;
	const data = new Uint8ClampedArray(width * height * 4);
	const toSheet = homography(corners, [
		[0, 0],
		[PAGE.w, 0],
		[PAGE.w, PAGE.h],
		[0, PAGE.h]
	])!;
	for (let py = 0; py < height; py++) {
		for (let px = 0; px < width; px++) {
			// Four samples a pixel, so edges are soft, as a camera's are.
			const sum = [0, 0, 0];
			for (const [dx, dy] of [
				[0.25, 0.25],
				[0.75, 0.25],
				[0.25, 0.75],
				[0.75, 0.75]
			]) {
				const [x, y] = apply(toSheet, [px + dx, py + dy]);
				const inside = x >= 0 && y >= 0 && x < PAGE.w && y < PAGE.h;
				const paint: Paint = inside ? sheetAt(x, y, hidden) : [70, 52, 38];
				for (let c = 0; c < 3; c++) sum[c] += paint[c] / 4;
			}
			const i = (py * width + px) * 4;
			data[i] = sum[0];
			data[i + 1] = sum[1];
			data[i + 2] = sum[2];
			data[i + 3] = 255;
		}
	}
	return { width, height, data };
}

const known = (speciesIndex: number) => speciesIndex < 6;

const pixel = (frame: Frame, x: number, y: number) => {
	const i = (Math.round(y) * frame.width + Math.round(x)) * 4;
	return [frame.data[i], frame.data[i + 1], frame.data[i + 2]];
};

it('finds a sheet at an angle, knows its species, and sees where its corners are', () => {
	const found = findPage(photo(), known)!;
	expect(found).toBeDefined();
	expect(found.speciesIndex).toBe(species);
	expect(found.markers).toBe(4);
	found.quad.forEach(([x, y], i) => {
		expect(Math.hypot(x - corners[i][0], y - corners[i][1])).toBeLessThan(3);
	});
});

it('still finds it when a hand covers a marker', () => {
	const found = findPage(photo(3), known)!;
	expect(found.speciesIndex).toBe(species);
	expect(found.markers).toBe(3);
	found.quad.forEach(([x, y], i) => {
		expect(Math.hypot(x - corners[i][0], y - corners[i][1])).toBeLessThan(4);
	});
});

it('flattens the drawing as if scanned: the paper white, the colouring bright, and the name cut out', () => {
	const frame = photo();
	const { picture, name } = extract(frame, findPage(frame, known)!);
	expect([picture.width, picture.height]).toEqual([ART.w, ART.h]);
	const [r, g, b] = pixel(picture, 500, 280);
	expect(r).toBeGreaterThan(170);
	expect(g).toBeLessThan(90);
	expect(b).toBeLessThan(110);
	// Grey paper under the lamp comes out white.
	for (const [x, y] of [
		[60, 60],
		[940, 500],
		[300, 450]
	])
		for (const channel of pixel(picture, x, y)) expect(channel).toBeGreaterThan(235);
	expect(name).toBeDefined();
});

it('finds nothing where there’s no sheet', () => {
	const width = 320;
	const height = 180;
	const data = new Uint8ClampedArray(width * height * 4).fill(90);
	expect(findPage({ width, height, data }, known)).toBeUndefined();
});
