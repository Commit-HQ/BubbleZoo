import { expect, it } from 'vitest';
import type { Pt } from './art.ts';
import { apply, homography } from './homography.ts';

const page: Pt[] = [
	[0, 0],
	[297, 0],
	[297, 210],
	[0, 210]
];
const photo: Pt[] = [
	[152.5, 81],
	[821, 48.25],
	[858, 503],
	[109, 468.5]
];

it('maps a sheet’s corners to where the camera sees them', () => {
	const h = homography(page, photo)!;
	page.forEach((point, i) => {
		const [x, y] = apply(h, point);
		expect(x).toBeCloseTo(photo[i][0], 6);
		expect(y).toBeCloseTo(photo[i][1], 6);
	});
});

it('fits many slightly misread points closely', () => {
	const truth = homography(page, photo)!;
	const from: Pt[] = [];
	for (let x = 0; x <= 297; x += 99) for (let y = 0; y <= 210; y += 70) from.push([x, y]);
	// Half a pixel of misreading, alternating, as a detector's corners are.
	const to = from.map((point, i): Pt => {
		const [x, y] = apply(truth, point);
		return [x + (i % 2 ? 0.5 : -0.5), y + (i % 3 ? -0.5 : 0.5)];
	});
	const h = homography(from, to)!;
	for (const point of from) {
		const [x, y] = apply(h, point);
		const [tx, ty] = apply(truth, point);
		expect(Math.hypot(x - tx, y - ty)).toBeLessThan(0.75);
	}
});

it('needs four points', () => {
	expect(homography(page.slice(0, 3), photo.slice(0, 3))).toBeUndefined();
});
