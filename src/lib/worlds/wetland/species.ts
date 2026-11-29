// Kopački rit's creatures, in units of the 1000 × 560 drawing area: their
// drawings for the sheets and bodies, how each moves, and what it does when touched. Numbers 12 to 17.

import { blob, circle, line, mirror, tube, tubeRings, type Pt } from '#lib/paper/art.ts';
import type { LandSpecies } from '../types.ts';

// Frog: sitting, facing right, with a bulging eye on top of its head, a wide smile, spots, and a big folded hind
// leg (also drawn as a line, so it's a part of its own) with its foot in front; it gets around in hops.
const frogThigh: Pt[] = [
	[300, 440],
	[318, 366],
	[380, 324],
	[470, 320],
	[556, 360],
	[604, 430],
	[590, 492],
	[500, 522],
	[380, 524],
	[318, 496]
];

const frog: LandSpecies = {
	id: 'frog',
	index: 12,
	view: 'side',
	shapes: [
		blob([
			[868, 318],
			[856, 262],
			[812, 222],
			[740, 206],
			[640, 222],
			[540, 262],
			[450, 312],
			[392, 372],
			[400, 452],
			[480, 494],
			[600, 500],
			[712, 478],
			[800, 432],
			[850, 378]
		]),
		circle(740, 200, 64),
		blob(frogThigh),
		blob([
			[480, 504],
			[580, 496],
			[660, 498],
			[704, 512],
			[698, 532],
			[640, 538],
			[520, 538],
			[470, 526]
		]),
		tube(
			[
				[764, 436],
				[772, 478],
				[776, 510]
			],
			52,
			46
		),
		blob([
			[746, 504],
			[804, 500],
			[836, 518],
			[810, 538],
			[746, 538]
		])
	],
	details: [
		blob(frogThigh),
		line([
			[862, 330],
			[812, 352],
			[744, 354],
			[694, 334],
			[678, 314]
		]),
		circle(836, 258, 9),
		circle(612, 282, 26),
		circle(530, 300, 18)
	],
	eyes: [{ x: 748, y: 192, r: 30 }],
	mouth: [864, 334],
	size: 1.7,
	thickness: 0.62,
	speed: 0.8,
	zone: [0, 0],
	rig: {},
	motion: { way: 'hop', rate: 1.2, head: [700, 300], facesRight: true },
	reactions: ['jump', 'wiggle'],
	surprise: 'bounce'
};

// Duck: a mallard paddling on the pond, facing right, with a round head, a flat beak, a ring round its neck, a
// wing on its side and a pointed tail that wags.
const duck: LandSpecies = {
	id: 'duck',
	index: 13,
	view: 'side',
	shapes: [
		blob([
			[250, 300],
			[340, 284],
			[460, 288],
			[560, 296],
			[612, 270],
			[626, 220],
			[700, 210],
			[748, 250],
			[746, 320],
			[762, 380],
			[740, 440],
			[660, 490],
			[530, 510],
			[400, 504],
			[290, 470],
			[232, 410],
			[224, 350]
		]),
		circle(690, 186, 98),
		blob([
			[774, 162],
			[836, 156],
			[884, 170],
			[902, 196],
			[886, 222],
			[832, 232],
			[776, 226]
		]),
		blob([
			[270, 330],
			[210, 286],
			[150, 240],
			[162, 300],
			[236, 372]
		])
	],
	details: [
		// The wing.
		blob([
			[610, 350],
			[560, 410],
			[460, 434],
			[350, 418],
			[306, 380],
			[390, 352],
			[500, 336]
		]),
		line([
			[788, 198],
			[846, 200],
			[898, 196]
		]),
		// The ring round its neck.
		line([
			[600, 284],
			[672, 300],
			[752, 288]
		])
	],
	eyes: [{ x: 716, y: 168, r: 24 }],
	mouth: [898, 198],
	size: 2.2,
	thickness: 0.6,
	speed: 0.6,
	zone: [0, 0],
	rig: {},
	motion: { way: 'paddle', rate: 1.4, tail: [250, 330], head: [640, 280], facesRight: true },
	reactions: ['wiggle', 'spin'],
	surprise: 'dance'
};

// White stork: walking, facing right, on long red legs, with a long red beak, a long neck, and black feathers at
// the back of its wing. The engine steps the legs on either side of the outline's middle (u 515, halfway from the
// tail to the beak's tip), so the legs and feet keep clear of it.
const storkLeg = (x: number): Pt[] => [
	[x, 344],
	[x - 8, 444],
	[x, 512]
];
const storkFoot = (x: number): Pt[] => [
	[x - 28, 508],
	[x + 18, 502],
	[x + 46, 518],
	[x + 32, 538],
	[x - 28, 538]
];

const stork: LandSpecies = {
	id: 'stork',
	index: 14,
	view: 'side',
	shapes: [
		blob([
			[200, 288],
			[250, 226],
			[350, 186],
			[470, 172],
			[570, 184],
			[636, 226],
			[654, 280],
			[630, 330],
			[560, 356],
			[440, 362],
			[330, 346],
			[240, 320]
		]),
		blob([
			[250, 262],
			[166, 292],
			[148, 326],
			[250, 318]
		]),
		tube(
			[
				[590, 236],
				[612, 160],
				[648, 108]
			],
			96,
			80
		),
		circle(666, 90, 62),
		tube(
			[
				[712, 102],
				[790, 136],
				[868, 172]
			],
			52,
			30
		),
		tube(storkLeg(444), 32, 30),
		tube(storkLeg(584), 32, 30),
		blob(storkFoot(444)),
		blob(storkFoot(584))
	],
	details: [
		// The black flight feathers at the back of the wing.
		blob([
			[566, 250],
			[494, 300],
			[384, 326],
			[268, 312],
			[302, 272],
			[414, 246]
		]),
		line([
			[722, 118],
			[792, 148],
			[862, 176]
		])
	],
	eyes: [{ x: 682, y: 78, r: 26 }],
	mouth: [868, 172],
	size: 2.9,
	thickness: 0.5,
	speed: 0.7,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.2,
		legs: 372,
		head: [604, 236],
		tail: [244, 296],
		facesRight: true
	},
	reactions: ['jump', 'wiggle'],
	surprise: 'soar'
};

// Dragonfly: flying, seen from above, with a round head and big eyes, four long wings and a long striped tail.
// Its head and body stay between the wings' roots, so only the wings flap.
const foreWing: Pt[] = [
	[450, 196],
	[330, 152],
	[206, 120],
	[104, 122],
	[60, 164],
	[96, 206],
	[210, 218],
	[332, 226],
	[450, 232]
];
const hindWing: Pt[] = [
	[450, 262],
	[330, 274],
	[208, 288],
	[106, 304],
	[66, 346],
	[104, 380],
	[214, 364],
	[334, 326],
	[450, 292]
];
const abdomen: Pt[] = [
	[500, 300],
	[500, 410],
	[500, 506]
];

const dragonfly: LandSpecies = {
	id: 'dragonfly',
	index: 15,
	view: 'front',
	shapes: [
		circle(500, 100, 68),
		blob([
			[500, 150],
			[552, 172],
			[566, 240],
			[548, 300],
			[500, 320],
			[452, 300],
			[434, 240],
			[448, 172]
		]),
		tube(abdomen, 62, 38),
		blob(foreWing),
		blob(mirror(foreWing)),
		blob(hindWing),
		blob(mirror(hindWing))
	],
	details: [
		line([
			[478, 140],
			[500, 152],
			[522, 140]
		]),
		line([
			[446, 160],
			[500, 172],
			[554, 160]
		]),
		...tubeRings(abdomen, 62, 38, [0.3, 0.55, 0.8])
	],
	eyes: [
		{ x: 470, y: 96, r: 28 },
		{ x: 530, y: 96, r: 28 }
	],
	mouth: [500, 150],
	size: 2.4,
	thickness: 0.45,
	speed: 1.0,
	zone: [0.1, 0.55],
	rig: {},
	motion: { way: 'fly', rate: 3, wings: [424, 576] },
	reactions: ['spin', 'dash'],
	surprise: 'loop'
};

// European pond turtle: walking slowly, facing right, with a high round shell, a smiling head, two stubby legs and
// a little pointed tail. The shell's outline is drawn as a line too, so the shell and the skin are parts of their
// own.
const shell: Pt[] = [
	[210, 340],
	[240, 240],
	[320, 160],
	[440, 124],
	[560, 132],
	[660, 186],
	[728, 270],
	[752, 340],
	[700, 370],
	[480, 376],
	[260, 370]
];

const pondTurtle: LandSpecies = {
	id: 'pond-turtle',
	index: 16,
	view: 'side',
	shapes: [
		blob(shell),
		tube(
			[
				[690, 340],
				[770, 320]
			],
			80,
			74
		),
		blob([
			[756, 262],
			[830, 232],
			[900, 248],
			[936, 296],
			[924, 344],
			[868, 368],
			[790, 362],
			[750, 330]
		]),
		blob([
			[600, 360],
			[690, 360],
			[700, 440],
			[712, 488],
			[680, 506],
			[620, 504],
			[598, 470]
		]),
		blob([
			[290, 360],
			[380, 360],
			[388, 460],
			[372, 500],
			[320, 506],
			[282, 490],
			[286, 440]
		]),
		tube(
			[
				[240, 340],
				[180, 352],
				[136, 356]
			],
			44,
			28
		)
	],
	details: [
		blob(shell),
		line([
			[214, 330],
			[400, 340],
			[580, 340],
			[748, 326]
		]),
		line([
			[400, 128],
			[380, 236],
			[400, 340]
		]),
		line([
			[580, 136],
			[600, 236],
			[580, 340]
		]),
		line([
			[886, 332],
			[908, 346],
			[930, 330]
		])
	],
	eyes: [{ x: 858, y: 284, r: 24 }],
	mouth: [932, 322],
	size: 2.3,
	thickness: 0.6,
	speed: 0.32,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 0.9,
		legs: 386,
		head: [720, 330],
		tail: [236, 350],
		facesRight: true
	},
	reactions: ['wiggle', 'jump'],
	surprise: 'hide'
};

// Mosquito: the rit's best-known neighbour, made friendly. Flying, facing right, with a big round head and eye, a
// smile, a long thin nose, a feeler with a fluffy tip, a striped body, and three thin legs hanging down. Only its
// wing is higher than the wing's root (u 500, v 196), so only the wing buzzes.
const mosquitoBody: Pt[] = [
	[470, 312],
	[360, 348],
	[236, 384]
];
const mosquitoWing: Pt[] = [
	[526, 238],
	[536, 186],
	[508, 126],
	[452, 76],
	[392, 56],
	[358, 76],
	[368, 124],
	[410, 178],
	[468, 226]
];
const mosquitoLeg = (from: Pt, knee: Pt, foot: Pt) => tube([from, knee, foot], 22, 18);

const mosquito: LandSpecies = {
	id: 'mosquito',
	index: 17,
	view: 'side',
	shapes: [
		blob([
			[470, 246],
			[540, 226],
			[604, 248],
			[630, 300],
			[606, 352],
			[540, 372],
			[474, 356],
			[446, 304]
		]),
		circle(706, 300, 92),
		tube(mosquitoBody, 100, 48),
		tube(
			[
				[790, 318],
				[870, 340],
				[950, 356]
			],
			26,
			14
		),
		tube(
			[
				[770, 246],
				[812, 222],
				[846, 208]
			],
			16,
			12
		),
		circle(852, 204, 18),
		blob(mosquitoWing),
		mosquitoLeg([590, 350], [646, 430], [664, 516]),
		mosquitoLeg([540, 366], [548, 446], [532, 524]),
		mosquitoLeg([486, 352], [444, 430], [418, 506])
	],
	details: [
		...tubeRings(mosquitoBody, 100, 48, [0.28, 0.52, 0.76]),
		// A vein along the wing, and a smile.
		line([
			[500, 200],
			[452, 140],
			[404, 92]
		]),
		line([
			[690, 346],
			[720, 366],
			[754, 352]
		])
	],
	eyes: [{ x: 730, y: 276, r: 40 }],
	mouth: [950, 356],
	size: 2.3,
	thickness: 0.5,
	speed: 1.15,
	zone: [0.25, 0.75],
	rig: {},
	motion: { way: 'fly', rate: 5, wing: [500, 196], facesRight: true },
	reactions: ['dash', 'spin'],
	surprise: 'buzz'
};

export const species: LandSpecies[] = [frog, duck, stork, dragonfly, pondTurtle, mosquito];
