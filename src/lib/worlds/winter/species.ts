// Winter's creatures, in units of the 1000 × 560 drawing area: their
// drawings for the sheets and bodies, how each moves, and what it does when touched. Numbers 6 to 11.

import { blob, circle, line, mirror, tube, type Pt } from '#lib/paper/art.ts';
import type { LandSpecies } from '../types.ts';

// Penguin: seen from the front, waddling, with a white belly, flippers that flap, and orange feet.
const flipper: Pt[] = [
	[356, 228],
	[318, 262],
	[284, 318],
	[266, 382],
	[280, 410],
	[318, 382],
	[350, 330],
	[366, 280]
];
const penguinFoot: Pt[] = [
	[404, 492],
	[456, 494],
	[480, 520],
	[470, 545],
	[440, 548],
	[408, 546],
	[384, 532],
	[384, 508]
];

const penguin: LandSpecies = {
	id: 'penguin',
	index: 6,
	view: 'front',
	shapes: [
		blob([
			[500, 38],
			[574, 58],
			[626, 124],
			[650, 226],
			[666, 336],
			[660, 432],
			[620, 498],
			[500, 526],
			[380, 498],
			[340, 432],
			[334, 336],
			[350, 226],
			[374, 124],
			[426, 58]
		]),
		blob(flipper),
		blob(mirror(flipper)),
		blob(penguinFoot),
		blob(mirror(penguinFoot))
	],
	details: [
		// The white belly and face.
		blob([
			[500, 150],
			[548, 128],
			[590, 160],
			[604, 250],
			[608, 360],
			[584, 452],
			[500, 492],
			[416, 452],
			[392, 360],
			[396, 250],
			[410, 160],
			[452, 128]
		]),
		// The beak.
		blob([
			[500, 176],
			[536, 196],
			[500, 220],
			[464, 196]
		]),
		line([
			[426, 520],
			[436, 540]
		]),
		line([
			[574, 520],
			[564, 540]
		])
	],
	eyes: [
		{ x: 458, y: 150, r: 24 },
		{ x: 542, y: 150, r: 24 }
	],
	mouth: [500, 205],
	size: 1.7,
	thickness: 0.65,
	speed: 0.55,
	zone: [0, 0],
	rig: {},
	motion: { way: 'walk', rate: 2.4, legs: 494, wings: [362, 638] },
	reactions: ['dash', 'wiggle'],
	surprise: 'slide'
};

// Snowman: three snowballs, a bobble hat, a scarf, a carrot nose, and twig arms that wave as it hops.
const arm: Pt[] = [
	[428, 252],
	[352, 216],
	[284, 176]
];

const snowman: LandSpecies = {
	id: 'snowman',
	index: 7,
	view: 'front',
	shapes: [
		circle(500, 430, 118),
		circle(500, 262, 92),
		circle(500, 126, 66),
		blob([
			[436, 92],
			[450, 54],
			[500, 38],
			[550, 54],
			[564, 92],
			[500, 82]
		]),
		circle(500, 32, 20),
		tube(arm, 18, 10),
		tube(mirror(arm), 18, 10),
		tube(
			[
				[318, 198],
				[300, 154]
			],
			10,
			7
		),
		tube(
			mirror([
				[318, 198],
				[300, 154]
			]),
			10,
			7
		)
	],
	details: [
		// The scarf round the neck, and its end hanging down.
		blob([
			[440, 180],
			[500, 192],
			[560, 180],
			[572, 204],
			[500, 220],
			[428, 204]
		]),
		blob([
			[540, 210],
			[574, 212],
			[584, 290],
			[556, 296],
			[544, 250]
		]),
		// The carrot nose.
		blob([
			[500, 128],
			[566, 138],
			[500, 148]
		]),
		line([
			[470, 160],
			[500, 170],
			[530, 160]
		]),
		circle(500, 262, 11),
		circle(500, 306, 11),
		circle(500, 400, 12),
		circle(500, 452, 12),
		line([
			[440, 92],
			[500, 100],
			[560, 92]
		])
	],
	eyes: [
		{ x: 474, y: 110, r: 13 },
		{ x: 526, y: 110, r: 13 }
	],
	mouth: [500, 160],
	size: 2,
	thickness: 0.8,
	speed: 0.5,
	zone: [0, 0],
	rig: {},
	motion: { way: 'hop', rate: 1.1, wings: [410, 590] },
	reactions: ['grow', 'wiggle'],
	surprise: 'twirl'
};

// Polar bear: walking, facing right, with a round ear, a long snout, and four stocky legs.
const bearLeg = (x: number): Pt[] => [
	[x, 360],
	[x + 64, 360],
	[x + 70, 470],
	[x + 76, 500],
	[x + 46, 510],
	[x - 2, 506],
	[x - 6, 470]
];

const polarBear: LandSpecies = {
	id: 'polar-bear',
	index: 8,
	view: 'side',
	shapes: [
		blob([
			[258, 252],
			[330, 192],
			[450, 170],
			[580, 178],
			[682, 204],
			[724, 252],
			[716, 332],
			[660, 382],
			[520, 396],
			[380, 392],
			[290, 370],
			[244, 320]
		]),
		blob([
			[690, 196],
			[742, 152],
			[800, 140],
			[860, 160],
			[904, 198],
			[924, 238],
			[904, 270],
			[852, 286],
			[780, 286],
			[720, 266]
		]),
		circle(768, 150, 26),
		blob(bearLeg(284)),
		blob(bearLeg(368)),
		blob(bearLeg(576)),
		blob(bearLeg(650)),
		circle(250, 262, 22)
	],
	details: [
		circle(916, 236, 13),
		line([
			[870, 262],
			[892, 272],
			[912, 262]
		]),
		line([
			[768, 140],
			[768, 160]
		]),
		line([
			[300, 500],
			[300, 486]
		]),
		line([
			[384, 500],
			[384, 486]
		]),
		line([
			[592, 500],
			[592, 486]
		]),
		line([
			[666, 500],
			[666, 486]
		])
	],
	eyes: [{ x: 838, y: 206, r: 16 }],
	mouth: [904, 262],
	size: 3.2,
	thickness: 0.55,
	speed: 0.55,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.0,
		legs: 392,
		head: [722, 232],
		tail: [262, 262],
		facesRight: true
	},
	reactions: ['roll', 'jump'],
	surprise: 'slide'
};

// Reindeer: walking, facing right, on long legs with dark hooves, with branching antlers and a short tail.
const reindeerLeg = (x: number): Pt[] => [
	[x, 318],
	[x - 4, 430],
	[x - 6, 506]
];
const hoof = (x: number): Pt[] => [
	[x - 30, 488],
	[x + 18, 488],
	[x + 22, 522],
	[x - 32, 524]
];

const reindeer: LandSpecies = {
	id: 'reindeer',
	index: 9,
	view: 'side',
	shapes: [
		blob([
			[290, 240],
			[360, 200],
			[480, 190],
			[610, 196],
			[676, 226],
			[688, 290],
			[648, 336],
			[500, 350],
			[370, 344],
			[300, 316],
			[272, 282]
		]),
		tube(
			[
				[614, 256],
				[676, 184],
				[714, 136]
			],
			124,
			88
		),
		blob([
			[690, 104],
			[760, 84],
			[840, 94],
			[890, 120],
			[900, 152],
			[868, 174],
			[800, 176],
			[730, 168],
			[694, 144]
		]),
		tube(
			[
				[742, 98],
				[732, 54],
				[716, 18]
			],
			16,
			11
		),
		tube(
			[
				[734, 64],
				[772, 42]
			],
			12,
			9
		),
		tube(
			[
				[782, 94],
				[796, 52],
				[806, 16]
			],
			16,
			11
		),
		tube(
			[
				[796, 58],
				[834, 42]
			],
			12,
			9
		),
		blob([
			[740, 112],
			[700, 96],
			[680, 116],
			[716, 130]
		]),
		tube(reindeerLeg(340), 42, 32),
		tube(reindeerLeg(402), 42, 32),
		tube(reindeerLeg(586), 42, 32),
		tube(reindeerLeg(640), 42, 32),
		blob(hoof(334)),
		blob(hoof(396)),
		blob(hoof(580)),
		blob(hoof(634)),
		blob([
			[292, 238],
			[254, 222],
			[244, 250],
			[276, 262]
		])
	],
	details: [
		circle(884, 142, 13),
		line([
			[840, 162],
			[866, 166]
		]),
		...[334, 396, 580, 634].map((x) =>
			line([
				[x - 28, 490],
				[x + 16, 490]
			])
		)
	],
	eyes: [{ x: 800, y: 124, r: 14 }],
	mouth: [878, 162],
	size: 3,
	thickness: 0.5,
	speed: 0.9,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.6,
		legs: 330,
		head: [650, 232],
		tail: [288, 246],
		facesRight: true
	},
	reactions: ['jump', 'flip'],
	surprise: 'soar'
};

// Snowy owl: flying, seen from the front, with its wings spread, ear tufts, and big round eyes.
const owlWing: Pt[] = [
	[402, 204],
	[330, 172],
	[232, 160],
	[140, 188],
	[86, 240],
	[130, 254],
	[108, 292],
	[168, 292],
	[156, 334],
	[226, 322],
	[300, 304],
	[394, 296]
];
const tuft: Pt[] = [
	[440, 116],
	[424, 70],
	[468, 102]
];
const talon: Pt[] = [
	[470, 424],
	[456, 456],
	[478, 462],
	[492, 430]
];

const snowyOwl: LandSpecies = {
	id: 'snowy-owl',
	index: 10,
	view: 'front',
	shapes: [
		blob([
			[500, 96],
			[562, 110],
			[602, 160],
			[616, 240],
			[610, 330],
			[580, 400],
			[500, 432],
			[420, 400],
			[390, 330],
			[384, 240],
			[398, 160],
			[438, 110]
		]),
		blob(owlWing),
		blob(mirror(owlWing)),
		blob(tuft),
		blob(mirror(tuft)),
		blob(talon),
		blob(mirror(talon))
	],
	details: [
		// The face's disc and the beak.
		blob([
			[500, 140],
			[562, 154],
			[584, 200],
			[558, 248],
			[500, 258],
			[442, 248],
			[416, 200],
			[438, 154]
		]),
		blob([
			[488, 220],
			[512, 220],
			[500, 248]
		]),
		line([
			[470, 300],
			[484, 316],
			[498, 300]
		]),
		line([
			[504, 330],
			[518, 346],
			[532, 330]
		]),
		line([
			[462, 356],
			[476, 372],
			[490, 356]
		]),
		line([
			[160, 230],
			[250, 214],
			[330, 228]
		]),
		line(
			mirror([
				[160, 230],
				[250, 214],
				[330, 228]
			])
		)
	],
	eyes: [
		{ x: 456, y: 196, r: 30 },
		{ x: 544, y: 196, r: 30 }
	],
	mouth: [500, 240],
	size: 2.6,
	thickness: 0.5,
	speed: 0.9,
	zone: [0.35, 0.95],
	rig: {},
	motion: { way: 'fly', rate: 1.4, wings: [396, 604] },
	reactions: ['spin', 'wiggle'],
	surprise: 'loop'
};

// Hare: sitting, facing right, with long ears, a big hind foot, and a fluffy tail; it gets around in hops.
const hare: LandSpecies = {
	id: 'hare',
	index: 11,
	view: 'side',
	shapes: [
		blob([
			[330, 330],
			[382, 270],
			[470, 246],
			[560, 254],
			[620, 300],
			[640, 370],
			[620, 440],
			[560, 480],
			[460, 490],
			[370, 470],
			[330, 420],
			[314, 370]
		]),
		blob([
			[580, 232],
			[622, 196],
			[682, 186],
			[736, 200],
			[762, 240],
			[750, 280],
			[710, 300],
			[650, 300],
			[600, 280]
		]),
		tube(
			[
				[642, 204],
				[622, 120],
				[606, 42]
			],
			46,
			32
		),
		tube(
			[
				[678, 198],
				[692, 116],
				[708, 38]
			],
			46,
			32
		),
		blob([
			[380, 452],
			[470, 470],
			[542, 480],
			[562, 502],
			[520, 516],
			[400, 512],
			[358, 494]
		]),
		blob([
			[600, 430],
			[640, 440],
			[656, 480],
			[630, 502],
			[600, 496],
			[590, 466]
		]),
		circle(318, 360, 34)
	],
	details: [
		line([
			[622, 190],
			[612, 120],
			[606, 70]
		]),
		line([
			[688, 186],
			[696, 120],
			[704, 70]
		]),
		circle(756, 244, 8),
		line([
			[748, 262],
			[790, 256]
		]),
		line([
			[748, 270],
			[788, 278]
		]),
		line([
			[540, 300],
			[520, 360],
			[530, 420]
		])
	],
	eyes: [{ x: 702, y: 230, r: 16 }],
	mouth: [752, 266],
	size: 1.9,
	thickness: 0.55,
	speed: 0.9,
	zone: [0, 0],
	rig: {},
	motion: { way: 'hop', rate: 1.5, tail: [334, 360], head: [600, 262], facesRight: true },
	reactions: ['flip', 'jump'],
	surprise: 'bounce'
};

export const species: LandSpecies[] = [penguin, snowman, polarBear, reindeer, snowyOwl, hare];
