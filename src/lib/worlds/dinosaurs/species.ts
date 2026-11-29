// The dinosaurs, in units of the 1000 × 560 drawing area: their
// drawings for the sheets and bodies, how each moves, and what it does when touched. Numbers 30 to 35.

import { blob, circle, line, mirror, pathOf, poly, spline, tube, type Pt } from '#lib/paper/art.ts';
import type { LandSpecies } from '../types.ts';

/** The points of a blob's edge from its point `from` to its point `to`, round past the last if need be. */
function stretch(points: Pt[], from: number, to: number): Pt[] {
	const curve = spline(points, true);
	const per = curve.length / points.length;
	const last = (to < from ? to + points.length : to) * per;
	const out: Pt[] = [];
	for (let i = from * per; i <= last; i++) out.push(curve[i % curve.length]);
	return out;
}

/** An inner line along a stretch of a blob's own edge: where it lies over another part, or a horn's root. */
const edge = (points: Pt[], from: number, to: number) => poly(stretch(points, from, to));

/** A plate or a spike on (x, y), `w` wide at its foot, `h` tall, leaning by `tilt` (radians; + is right). */
function plate(x: number, y: number, tilt: number, w: number, h: number): Pt[] {
	const c = Math.cos(tilt);
	const s = Math.sin(tilt);
	const at = (u: number, v: number): Pt => [x + u * c + v * s, y + u * s - v * c];
	return [
		at(-w / 2, 6),
		at(-w * 0.4, h * 0.55),
		at(0, h),
		at(w * 0.4, h * 0.55),
		at(w / 2, 6),
		at(0, -26)
	];
}

/** A stocky leg from inside the body at `top`, `w` wide from x, down to a flat foot on the ground. */
function stump(x: number, top: number, w: number): Pt[] {
	const middle = top + (540 - top) * 0.55;
	return [
		[x, top],
		[x + w, top],
		[x + w + 2, middle],
		[x + w + 10, 521],
		[x + w - 2, 540],
		[x + w / 2, 543],
		[x + 2, 540],
		[x - 10, 521],
		[x - 2, middle]
	];
}

/** Straight lines between the points, except where they pass under the circles [x, y, r] (hands, say). */
function under(points: Pt[], circles: [number, number, number][]) {
	const runs: Pt[][] = [[]];
	for (let i = 0; i < points.length - 1; i++) {
		const [ax, ay] = points[i];
		const [bx, by] = points[i + 1];
		const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
		for (let k = i ? 1 : 0; k <= steps; k++) {
			const p: Pt = [ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps];
			const run = runs[runs.length - 1];
			const hidden = circles.some(([x, y, r]) => Math.hypot(p[0] - x, p[1] - y) < r);
			if (!hidden) run.push(p);
			else if (run.length) runs.push([]);
		}
	}
	return runs
		.filter((run) => run.length > 1)
		.map((run) => poly(run))
		.join('');
}

/** Two short lines between the toes at the bottom of a foot from x, `w` wide. */
const toes = (x: number, w: number) =>
	[0.36, 0.64].map((k) =>
		line([
			[x + w * k, 544],
			[x + w * k, 524]
		])
	);

/** Points round (cx, cy) from angle `from` to `to` (degrees; 0 is right, 90 down), bumping out and in. */
function fan(cx: number, cy: number, from: number, to: number, r: number, bumps: number): Pt[] {
	const points: Pt[] = [];
	for (let i = 0; i <= bumps * 2; i++) {
		const angle = ((from + ((to - from) * i) / (bumps * 2)) * Math.PI) / 180;
		const radius = i % 2 ? r * 0.85 : r;
		points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
	}
	return points;
}

// T-rex: walking, facing right, with a big friendly head, tiny arms, strong legs on big feet, a long tail.
const rexFoot = (x: number): Pt[] => [
	[x - 52, 511],
	[x + 6, 497],
	[x + 66, 503],
	[x + 96, 521],
	[x + 90, 539],
	[x, 541],
	[x - 58, 539],
	[x - 68, 525]
];

const tRex: LandSpecies = {
	id: 't-rex',
	index: 30,
	view: 'side',
	shapes: [
		// The tail, the body, and the head, in one outline.
		blob([
			[54, 222],
			[140, 212],
			[240, 208],
			[330, 194],
			[420, 168],
			[500, 150],
			[566, 140],
			[606, 96],
			[676, 54],
			[770, 40],
			[862, 48],
			[928, 80],
			[956, 132],
			[950, 190],
			[912, 226],
			[840, 246],
			[756, 250],
			[696, 264],
			[672, 316],
			[668, 372],
			[630, 424],
			[540, 454],
			[440, 454],
			[360, 420],
			[300, 360],
			[210, 300],
			[130, 264],
			[64, 254]
		]),
		tube(
			[
				[380, 420],
				[378, 462],
				[376, 498]
			],
			96,
			86
		),
		tube(
			[
				[592, 420],
				[596, 462],
				[598, 498]
			],
			100,
			88
		),
		blob(rexFoot(376)),
		blob(rexFoot(598)),
		// The tiny arms: the far one a little higher, behind the near one.
		tube(
			[
				[644, 330],
				[690, 304],
				[722, 296]
			],
			38,
			32
		),
		tube(
			[
				[646, 352],
				[698, 362],
				[722, 394]
			],
			42,
			34
		)
	],
	details: [
		// The chest, from the throat down to the front leg.
		line([
			[696, 264],
			[648, 302],
			[624, 354],
			[626, 394],
			[644, 412]
		]),
		line([
			[948, 196],
			[900, 214],
			[840, 218],
			[790, 204],
			[774, 186]
		]),
		circle(926, 104, 9),
		circle(470, 216, 26),
		circle(384, 230, 20),
		circle(310, 240, 16)
	],
	eyes: [{ x: 800, y: 118, r: 30 }],
	mouth: [946, 200],
	size: 2.8,
	thickness: 0.6,
	speed: 0.6,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.2,
		legs: 452,
		tail: [330, 290],
		head: [600, 200],
		facesRight: true
	},
	reactions: ['roar', 'wiggle'],
	surprise: 'quake'
};

// Triceratops: walking, facing right, with a big bumpy frill behind its head, two long horns over its eye,
// and a short one on its nose. The frill lies over the shoulders and the head over the frill, so the lines
// between them are their edges exactly.
const triHead: Pt[] = [
	[722, 238],
	[790, 222],
	[860, 226],
	[912, 254],
	[946, 294],
	[958, 330],
	[936, 362],
	[884, 382],
	[800, 392],
	[726, 382],
	[684, 346],
	[676, 290]
];
// The frill's edge, from the back of the head (the head's point 10) over its bumps to the top of the head's
// back (the head's point 0); from there the frill goes back down along the head's own edge.
const triFrillEdge = spline(
	[
		[684, 346],
		[604, 350],
		[536, 312],
		[504, 250],
		...fan(660, 220, 200, 310, 170, 4),
		[774, 164],
		[722, 238]
	],
	false
);

const triceratops: LandSpecies = {
	id: 'triceratops',
	index: 31,
	view: 'side',
	shapes: [
		// The tail and the body.
		blob([
			[56, 344],
			[130, 320],
			[210, 286],
			[272, 234],
			[362, 198],
			[462, 184],
			[556, 192],
			[636, 224],
			[690, 282],
			[706, 350],
			[684, 414],
			[604, 452],
			[480, 464],
			[350, 456],
			[256, 426],
			[186, 392],
			[116, 376],
			[60, 376]
		]),
		pathOf([...triFrillEdge, ...stretch(triHead, 10, 0).slice(1, -1).reverse()], true),
		blob(triHead),
		tube(
			[
				[806, 248],
				[828, 206],
				[852, 174],
				[878, 152]
			],
			50,
			28
		),
		tube(
			[
				[864, 256],
				[894, 226],
				[922, 204],
				[944, 192]
			],
			52,
			28
		),
		tube(
			[
				[926, 300],
				[940, 274],
				[946, 256]
			],
			44,
			28
		),
		blob(stump(232, 400, 156)),
		blob(stump(540, 400, 140))
	],
	details: [
		// The head's edge over the frill and the neck, and across the roots of its horns.
		edge(triHead, 9, 5),
		// The frill's edge over the shoulders: its first 4 stretches of 12 points each, up to its first bump.
		poly(triFrillEdge.slice(0, 4 * 12 + 1)),
		line([
			[952, 344],
			[904, 360],
			[856, 352],
			[840, 336]
		]),
		circle(420, 290, 32),
		circle(318, 318, 22),
		circle(620, 150, 20),
		...toes(232, 156),
		...toes(540, 140)
	],
	eyes: [{ x: 820, y: 296, r: 24 }],
	mouth: [946, 344],
	size: 2.6,
	thickness: 0.6,
	speed: 0.7,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.3,
		legs: 440,
		tail: [232, 330],
		head: [700, 320],
		facesRight: true
	},
	reactions: ['dash', 'wiggle'],
	surprise: 'charge'
};

// Brachiosaurus: the biggest, walking slowly, facing right, its long neck holding a little head up high.
const brachiosaurus: LandSpecies = {
	id: 'brachiosaurus',
	index: 32,
	view: 'side',
	shapes: [
		// The tail and the body.
		blob([
			[52, 372],
			[124, 358],
			[200, 330],
			[262, 270],
			[350, 226],
			[460, 204],
			[560, 206],
			[640, 236],
			[688, 296],
			[696, 362],
			[676, 420],
			[580, 450],
			[420, 452],
			[296, 430],
			[220, 402],
			[140, 398],
			[58, 402]
		]),
		tube(
			[
				[600, 300],
				[656, 220],
				[708, 140],
				[752, 86]
			],
			150,
			92
		),
		blob([
			[714, 88],
			[728, 50],
			[784, 26],
			[846, 26],
			[896, 46],
			[930, 82],
			[924, 116],
			[884, 134],
			[812, 138],
			[750, 124]
		]),
		blob(stump(250, 400, 160)),
		blob(stump(526, 400, 150))
	],
	details: [
		line([
			[926, 104],
			[892, 118],
			[856, 116],
			[844, 104]
		]),
		circle(890, 60, 8),
		circle(430, 280, 36),
		circle(530, 262, 26),
		circle(340, 306, 26),
		circle(630, 300, 18),
		...toes(250, 160),
		...toes(526, 150)
	],
	eyes: [{ x: 810, y: 76, r: 22 }],
	mouth: [918, 112],
	size: 3.4,
	thickness: 0.55,
	speed: 0.45,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 0.9,
		legs: 448,
		tail: [236, 360],
		head: [612, 262],
		facesRight: true
	},
	reactions: ['grow', 'wiggle'],
	surprise: 'dance'
};

// Stegosaurus: walking, facing right, with big plates along its back and spikes at the end of its tail.
const stegoBody: Pt[] = [
	[230, 360],
	[262, 282],
	[338, 222],
	[446, 192],
	[556, 200],
	[644, 242],
	[700, 310],
	[698, 384],
	[664, 430],
	[486, 446],
	[344, 430],
	[262, 404]
];

const stegosaurus: LandSpecies = {
	id: 'stegosaurus',
	index: 33,
	view: 'side',
	shapes: [
		blob(stegoBody),
		blob(plate(300, 252, -0.8, 64, 64)),
		blob(plate(382, 210, -0.42, 84, 92)),
		blob(plate(474, 194, -0.06, 96, 106)),
		blob(plate(566, 206, 0.32, 88, 94)),
		blob(plate(642, 244, 0.7, 70, 72)),
		tube(
			[
				[290, 350],
				[210, 336],
				[140, 312],
				[70, 286]
			],
			130,
			46
		),
		blob(plate(160, 312, -0.35, 52, 104)),
		blob(plate(114, 296, -0.7, 48, 90)),
		blob([
			[690, 318],
			[736, 290],
			[800, 278],
			[862, 288],
			[908, 318],
			[920, 352],
			[892, 380],
			[820, 390],
			[748, 382],
			[704, 360]
		]),
		blob(stump(282, 390, 150)),
		blob(stump(556, 404, 128))
	],
	details: [
		// The back, under the plates.
		edge(stegoBody, 1, 6),
		line([
			[916, 342],
			[884, 358],
			[850, 354],
			[838, 340]
		]),
		circle(450, 300, 32),
		circle(552, 296, 22),
		circle(360, 322, 22),
		...toes(282, 150),
		...toes(556, 128)
	],
	eyes: [{ x: 826, y: 320, r: 22 }],
	mouth: [912, 348],
	size: 2.6,
	thickness: 0.55,
	speed: 0.5,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.2,
		legs: 440,
		tail: [270, 340],
		head: [700, 340],
		facesRight: true
	},
	reactions: ['wiggle', 'jump'],
	surprise: 'bounce'
};

// Pterodactyl: flying, seen from the front with its wings spread, its head turned to show beak and crest.
const pteroWing: Pt[] = [
	[440, 240],
	[380, 206],
	[300, 178],
	[230, 160],
	[150, 150],
	[80, 152],
	[48, 170],
	[72, 198],
	[130, 236],
	[176, 236],
	[230, 288],
	[282, 286],
	[340, 340],
	[392, 340],
	[440, 372]
];
const pteroLeg: Pt[] = [
	[474, 400],
	[462, 440],
	[452, 464]
];
const pteroFoot: Pt[] = [
	[418, 466],
	[452, 454],
	[482, 466],
	[476, 488],
	[446, 494],
	[416, 486]
];

const pterodactyl: LandSpecies = {
	id: 'pterodactyl',
	index: 34,
	view: 'front',
	shapes: [
		// The body, the wings, the head with its beak and crest, and the legs.
		blob([
			[500, 196],
			[546, 212],
			[574, 256],
			[580, 320],
			[562, 380],
			[530, 414],
			[500, 422],
			[470, 414],
			[438, 380],
			[420, 320],
			[426, 256],
			[454, 212]
		]),
		blob(pteroWing),
		blob(mirror(pteroWing)),
		blob([
			[420, 140],
			[436, 98],
			[474, 72],
			[524, 66],
			[566, 82],
			[588, 112],
			[586, 150],
			[556, 176],
			[500, 186],
			[448, 176]
		]),
		blob([
			[560, 104],
			[606, 112],
			[640, 126],
			[652, 140],
			[640, 154],
			[600, 160],
			[560, 160]
		]),
		blob([
			[480, 82],
			[430, 56],
			[376, 40],
			[360, 58],
			[392, 92],
			[440, 120]
		]),
		tube(pteroLeg, 34, 30),
		tube(mirror(pteroLeg), 34, 30),
		blob(pteroFoot),
		blob(mirror(pteroFoot))
	],
	details: [
		// The belly, the mouth along the beak, and a fold in each wing.
		blob([
			[500, 250],
			[538, 268],
			[552, 326],
			[534, 382],
			[500, 398],
			[466, 382],
			[448, 326],
			[462, 268]
		]),
		line([
			[646, 142],
			[604, 146],
			[566, 140]
		]),
		line([
			[230, 160],
			[244, 230],
			[282, 286]
		]),
		line(
			mirror([
				[230, 160],
				[244, 230],
				[282, 286]
			])
		)
	],
	eyes: [{ x: 520, y: 118, r: 24 }],
	mouth: [648, 142],
	size: 2.5,
	thickness: 0.5,
	speed: 0.9,
	zone: [0.4, 0.95],
	rig: {},
	motion: { way: 'fly', rate: 1.2, wings: [340, 660] },
	reactions: ['flip', 'spin'],
	surprise: 'loop'
};

// A baby dinosaur peeking out of its cracked egg, with a piece of the shell on its head. It hops about.
const eggCrack: Pt[] = [
	[676, 312],
	[632, 268],
	[588, 312],
	[544, 268],
	[500, 312],
	[456, 268],
	[412, 312],
	[368, 268],
	[324, 312]
];
const eggShell: Pt[] = [
	...spline(
		[
			[324, 312],
			[322, 372],
			[340, 440],
			[382, 500],
			[440, 533],
			[500, 543],
			[560, 533],
			[618, 500],
			[660, 440],
			[678, 372],
			[676, 312]
		],
		false
	),
	...eggCrack.slice(1, -1)
];
const capCrack: Pt[] = [
	[612, 92],
	[588, 120],
	[560, 96],
	[532, 124],
	[504, 100],
	[476, 128],
	[448, 104],
	[420, 132],
	[392, 108],
	[360, 130]
];
const capTop: Pt[] = [
	[360, 130],
	[370, 84],
	[412, 50],
	[470, 28],
	[536, 24],
	[588, 40],
	[614, 68],
	[612, 92]
];
// Two little hands holding on to the rim.
const eggHands: [number, number, number][] = [
	[390, 290, 30],
	[610, 290, 30]
];

const dinoEgg: LandSpecies = {
	id: 'dino-egg',
	index: 35,
	view: 'front',
	shapes: [
		pathOf(eggShell, true),
		blob([
			[500, 80],
			[588, 96],
			[638, 148],
			[652, 214],
			[632, 280],
			[580, 322],
			[500, 336],
			[420, 322],
			[368, 280],
			[348, 214],
			[362, 148],
			[412, 96]
		]),
		pathOf([...spline(capTop, false), ...capCrack.slice(1, -1)], true),
		...eggHands.map(([x, y, r]) => circle(x, y, r))
	],
	details: [
		// The rim, behind the hands; the cap's crack; the hands.
		under(eggCrack, eggHands),
		poly(capCrack),
		...eggHands.map(([x, y, r]) => circle(x, y, r)),
		line([
			[458, 234],
			[500, 254],
			[542, 234]
		]),
		circle(408, 430, 26),
		circle(566, 476, 30),
		circle(618, 386, 20)
	],
	eyes: [
		{ x: 450, y: 178, r: 28 },
		{ x: 550, y: 178, r: 28 }
	],
	mouth: [500, 248],
	size: 1.7,
	thickness: 0.7,
	speed: 0.5,
	zone: [0, 0],
	rig: {},
	motion: { way: 'hop', rate: 1.4 },
	reactions: ['jump', 'wiggle'],
	surprise: 'twirl'
};

export const species: LandSpecies[] = [
	tRex,
	triceratops,
	brachiosaurus,
	stegosaurus,
	pterodactyl,
	dinoEgg
];
