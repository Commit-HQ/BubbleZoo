// The forest's creatures, in units of the 1000 × 560 drawing area: their
// drawings for the sheets and bodies, how each moves, and what it does when touched. Numbers 24 to 29.

import { blob, circle, line, mirror, tube, type Pt } from '#lib/paper/art.ts';
import type { LandSpecies } from '../types.ts';

/** An ellipse: its centre, and its radii across and up. */
type Ellipse = [cx: number, cy: number, rx: number, ry: number];

/** The point on an ellipse at an angle (degrees, anticlockwise: 0 points right, 90 up), `out` further out. */
function onEllipse([cx, cy, rx, ry]: Ellipse, degrees: number, out = 0): Pt {
	const angle = (degrees * Math.PI) / 180;
	return [cx + (rx + out) * Math.cos(angle), cy - (ry + out) * Math.sin(angle)];
}

/** Points along an ellipse from `from` to `to` degrees, every other one `out` further out: soft spikes. */
const spikes = (e: Ellipse, from: number, to: number, count: number, out: number): Pt[] =>
	Array.from({ length: count * 2 + 1 }, (_, i) =>
		onEllipse(e, from + ((to - from) * i) / (count * 2), i % 2 ? out : 0)
	);

/** Points along an ellipse between `from` and `to` degrees, leaving out both ends, smooth. */
const arc = (e: Ellipse, from: number, to: number, count: number): Pt[] =>
	Array.from({ length: count - 1 }, (_, i) => onEllipse(e, from + ((to - from) * (i + 1)) / count));

// Hedgehog: a round back of soft spikes, a pointy face with a button nose and a round ear, and four short legs;
// facing right. The spikes are one part to colour, the face, belly and feet another.
const hedgehogBack: Ellipse = [470, 290, 290, 170];
const hedgehogLeg = (x: number): Pt[] => [
	[x - 28, 404],
	[x + 28, 404],
	[x + 32, 484],
	[x + 24, 506],
	[x - 2, 510],
	[x - 26, 506],
	[x - 32, 484]
];

const hedgehog: LandSpecies = {
	id: 'hedgehog',
	index: 24,
	view: 'side',
	shapes: [
		blob([...spikes(hedgehogBack, 52, 200, 9, 62), ...arc(hedgehogBack, 200, 412, 11)]),
		blob([
			[640, 190],
			[730, 196],
			[800, 238],
			[858, 296],
			[892, 336],
			[892, 378],
			[852, 400],
			[770, 414],
			[680, 428],
			[620, 396],
			[600, 300]
		]),
		circle(888, 358, 26),
		circle(704, 196, 30),
		blob(hedgehogLeg(300)),
		blob(hedgehogLeg(372)),
		blob(hedgehogLeg(580)),
		blob(hedgehogLeg(650))
	],
	details: [
		// Where the spikes end: down behind the face, and along the belly to the back.
		line([
			[648, 157],
			[640, 220],
			[636, 300],
			[648, 372],
			[610, 414],
			[510, 428],
			[400, 424],
			[290, 400],
			[198, 348]
		]),
		circle(888, 358, 15),
		circle(704, 196, 14)
	],
	eyes: [{ x: 778, y: 292, r: 24 }],
	mouth: [872, 392],
	size: 1.8,
	thickness: 0.7,
	speed: 0.45,
	zone: [0, 0],
	rig: {},
	motion: { way: 'walk', rate: 2.6, legs: 462, facesRight: true },
	reactions: ['roll', 'jump'],
	surprise: 'twirl'
};

// Squirrel: sitting up, facing right, with tufted ears, an acorn in its paw, a big hind foot, and a huge bushy
// tail; it gets around in hops.
const acornNut: Pt[] = [
	[698, 356],
	[754, 356],
	[758, 386],
	[742, 418],
	[726, 428],
	[710, 418],
	[694, 386]
];
const acornCap: Pt[] = [
	[690, 360],
	[692, 334],
	[710, 318],
	[726, 314],
	[742, 318],
	[760, 334],
	[762, 360],
	[726, 366]
];

const squirrel: LandSpecies = {
	id: 'squirrel',
	index: 25,
	view: 'side',
	shapes: [
		// The tail: a big plume curling up behind.
		blob([
			[450, 470],
			[380, 486],
			[296, 460],
			[214, 400],
			[156, 310],
			[134, 210],
			[150, 124],
			[204, 70],
			[276, 58],
			[334, 90],
			[350, 152],
			[338, 228],
			[364, 318],
			[418, 392]
		]),
		blob([
			[470, 250],
			[540, 222],
			[600, 236],
			[640, 276],
			[660, 340],
			[662, 420],
			[632, 478],
			[560, 504],
			[470, 500],
			[420, 450],
			[410, 360],
			[430, 290]
		]),
		blob([
			[566, 176],
			[604, 124],
			[664, 104],
			[724, 112],
			[774, 150],
			[806, 196],
			[800, 238],
			[762, 266],
			[702, 280],
			[632, 272],
			[584, 240]
		]),
		blob([
			[594, 150],
			[596, 100],
			[614, 58],
			[636, 98],
			[642, 140]
		]),
		blob([
			[628, 134],
			[634, 84],
			[660, 34],
			[686, 80],
			[690, 130]
		]),
		blob([
			[488, 478],
			[600, 482],
			[662, 498],
			[668, 520],
			[622, 532],
			[502, 530],
			[470, 508]
		]),
		tube(
			[
				[604, 330],
				[652, 350],
				[690, 362]
			],
			46,
			40
		),
		blob(acornNut),
		blob(acornCap)
	],
	details: [
		// Where the tail goes behind the body.
		line([
			[410, 372],
			[413, 410],
			[422, 450],
			[440, 484]
		]),
		// The hind leg.
		line([
			[474, 512],
			[466, 440],
			[488, 386],
			[540, 366],
			[594, 384],
			[622, 430],
			[636, 478]
		]),
		// The acorn: its cap, and the nut under it.
		blob(acornCap),
		line([
			[694, 362],
			[694, 386],
			[710, 418],
			[726, 428],
			[742, 418],
			[758, 386],
			[758, 362]
		]),
		circle(800, 214, 12),
		line([
			[652, 120],
			[660, 70]
		])
	],
	eyes: [{ x: 716, y: 178, r: 22 }],
	mouth: [796, 236],
	size: 1.8,
	thickness: 0.6,
	speed: 0.9,
	zone: [0, 0],
	rig: {},
	motion: { way: 'hop', rate: 1.6, tail: [452, 440], head: [600, 260], facesRight: true },
	reactions: ['flip', 'jump'],
	surprise: 'soar'
};

// Fox: walking, facing right, with a big head, pointed ears, a white cheek, dark socks, and a bushy tail that
// sweeps up to a white tip.
const foxLeg = (x: number): Pt[] => [
	[x, 336],
	[x - 2, 400],
	[x, 462]
];
const foxEar = (x: number): Pt[] => [
	[x - 38, 170],
	[x - 30, 106],
	[x - 6, 46],
	[x + 22, 96],
	[x + 36, 156]
];
const foxLegs = [380, 446, 588, 652];

const fox: LandSpecies = {
	id: 'fox',
	index: 26,
	view: 'side',
	shapes: [
		blob([
			[330, 262],
			[400, 230],
			[500, 222],
			[600, 226],
			[668, 246],
			[704, 290],
			[696, 338],
			[646, 366],
			[530, 374],
			[420, 372],
			[352, 352],
			[318, 306]
		]),
		blob([
			[680, 190],
			[712, 150],
			[762, 128],
			[820, 132],
			[866, 160],
			[906, 200],
			[942, 238],
			[948, 262],
			[926, 282],
			[878, 296],
			[812, 306],
			[748, 300],
			[700, 276],
			[676, 236]
		]),
		blob(foxEar(736)),
		blob(foxEar(806)),
		blob([
			[330, 318],
			[270, 340],
			[196, 336],
			[130, 300],
			[88, 240],
			[74, 172],
			[90, 112],
			[130, 84],
			[170, 96],
			[178, 140],
			[196, 196],
			[240, 238],
			[300, 254],
			[336, 262]
		]),
		...foxLegs.map((x) => tube(foxLeg(x), 58, 52))
	],
	details: [
		// The white cheek, and the tail's white tip.
		line([
			[924, 250],
			[884, 242],
			[834, 248],
			[792, 268],
			[766, 302]
		]),
		line([
			[78, 162],
			[128, 150],
			[180, 146]
		]),
		circle(938, 254, 15),
		...foxLegs.map((x) =>
			line([
				[x - 30, 428],
				[x + 30, 428]
			])
		)
	],
	eyes: [{ x: 820, y: 204, r: 21 }],
	mouth: [922, 284],
	size: 2.7,
	thickness: 0.55,
	speed: 0.85,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.6,
		legs: 382,
		tail: [322, 290],
		head: [690, 256],
		facesRight: true
	},
	reactions: ['dash', 'jump'],
	surprise: 'pounce'
};

// Tawny owl: flying, seen from the front, round-headed with no ear tufts, a heart-shaped face, wings raised
// with round feather tips, and a pale belly.
const tawnyWing: Pt[] = [
	[430, 250],
	[370, 196],
	[296, 146],
	[214, 104],
	[136, 82],
	[84, 92],
	[66, 128],
	[96, 154],
	[72, 190],
	[104, 214],
	[94, 250],
	[138, 264],
	[148, 298],
	[210, 308],
	[280, 320],
	[350, 336],
	[426, 344]
];
// Where the wing goes behind the body, and the line between its small feathers and its long ones.
const tawnyWingRoot: Pt[] = [
	[378, 196],
	[386, 250],
	[380, 300],
	[374, 342]
];
const tawnyWingBar: Pt[] = [
	[226, 110],
	[204, 170],
	[198, 240],
	[212, 308]
];
const tawnyFoot: Pt[] = [
	[440, 452],
	[482, 446],
	[498, 470],
	[488, 498],
	[452, 504],
	[428, 486]
];

const tawnyOwl: LandSpecies = {
	id: 'tawny-owl',
	index: 27,
	view: 'front',
	shapes: [
		circle(500, 190, 122),
		blob([
			[500, 220],
			[580, 236],
			[620, 290],
			[628, 370],
			[600, 436],
			[500, 474],
			[400, 436],
			[372, 370],
			[380, 290],
			[420, 236]
		]),
		blob(tawnyWing),
		blob(mirror(tawnyWing)),
		blob(tawnyFoot),
		blob(mirror(tawnyFoot))
	],
	details: [
		// The heart-shaped face, and the beak.
		blob([
			[500, 128],
			[546, 106],
			[598, 116],
			[620, 176],
			[598, 236],
			[500, 282],
			[402, 236],
			[380, 176],
			[402, 116],
			[454, 106]
		]),
		blob([
			[484, 232],
			[516, 232],
			[500, 266]
		]),
		// The belly.
		blob([
			[500, 300],
			[556, 318],
			[580, 380],
			[556, 436],
			[500, 456],
			[444, 436],
			[420, 380],
			[444, 318]
		]),
		line(tawnyWingRoot),
		line(mirror(tawnyWingRoot)),
		line(tawnyWingBar),
		line(mirror(tawnyWingBar))
	],
	eyes: [
		{ x: 452, y: 186, r: 30 },
		{ x: 548, y: 186, r: 30 }
	],
	mouth: [500, 256],
	size: 2.5,
	thickness: 0.55,
	speed: 0.8,
	zone: [0.4, 0.95],
	rig: {},
	motion: { way: 'fly', rate: 1.2, wings: [380, 620] },
	reactions: ['spin', 'wiggle'],
	surprise: 'loop'
};

// Deer (a roe deer): walking, facing right, a slender fawn with big ears, white spots on its back, a short tail,
// and long legs with dark hooves.
const deerLeg = (x: number): Pt[] => [
	[x, 300],
	[x - 2, 410],
	[x - 4, 500]
];

// The legs keep clear of the drawing's middle (x 576), where the engine splits front legs from back ones.
const deerLegs = [336, 392, 622, 664];

const deer: LandSpecies = {
	id: 'deer',
	index: 28,
	view: 'side',
	shapes: [
		blob([
			[300, 232],
			[380, 198],
			[500, 192],
			[610, 196],
			[672, 226],
			[690, 282],
			[660, 330],
			[560, 344],
			[430, 344],
			[330, 330],
			[286, 290]
		]),
		tube(
			[
				[620, 256],
				[676, 190],
				[716, 136]
			],
			116,
			84
		),
		blob([
			[686, 108],
			[724, 78],
			[778, 68],
			[832, 80],
			[874, 108],
			[900, 144],
			[892, 172],
			[852, 188],
			[790, 188],
			[734, 174],
			[700, 148]
		]),
		blob([
			[714, 104],
			[684, 62],
			[640, 34],
			[618, 46],
			[638, 88],
			[690, 124]
		]),
		blob([
			[744, 90],
			[738, 54],
			[716, 30],
			[700, 38],
			[704, 74],
			[724, 100]
		]),
		tube(
			[
				[302, 248],
				[270, 214]
			],
			46,
			36
		),
		...deerLegs.map((x) => tube(deerLeg(x), 44, 38))
	],
	details: [
		circle(890, 146, 14),
		circle(420, 244, 18),
		circle(492, 230, 18),
		circle(564, 240, 18),
		circle(456, 290, 15),
		...deerLegs.map((x) =>
			line([
				[x - 24, 482],
				[x + 20, 482]
			])
		)
	],
	eyes: [{ x: 786, y: 120, r: 22 }],
	mouth: [880, 172],
	size: 2.8,
	thickness: 0.5,
	speed: 0.8,
	zone: [0, 0],
	rig: {},
	motion: {
		way: 'walk',
		rate: 1.4,
		legs: 340,
		head: [694, 222],
		tail: [296, 262],
		facesRight: true
	},
	reactions: ['jump', 'flip'],
	surprise: 'bounce'
};

// Brown bear: standing up, seen from the front, with round ears, a muzzle and button nose, a round tummy, and
// paws held out for a hug; it waddles from foot to foot.
const bearArm: Pt[] = [
	[444, 330],
	[340, 356],
	[276, 392]
];
const bearLeg: Pt[] = [
	[392, 440],
	[468, 440],
	[478, 492],
	[470, 526],
	[428, 536],
	[386, 528],
	[376, 494]
];

const brownBear: LandSpecies = {
	id: 'brown-bear',
	index: 29,
	view: 'front',
	shapes: [
		circle(412, 74, 42),
		circle(588, 74, 42),
		circle(500, 176, 124),
		blob([
			[500, 262],
			[576, 278],
			[616, 334],
			[624, 404],
			[608, 456],
			[560, 482],
			[500, 488],
			[440, 482],
			[392, 456],
			[376, 404],
			[384, 334],
			[424, 278]
		]),
		tube(bearArm, 84, 76),
		tube(mirror(bearArm), 84, 76),
		blob(bearLeg),
		blob(mirror(bearLeg))
	],
	details: [
		circle(412, 74, 20),
		circle(588, 74, 20),
		// The muzzle and the nose.
		blob([
			[500, 190],
			[548, 198],
			[570, 228],
			[548, 258],
			[500, 268],
			[452, 258],
			[430, 228],
			[452, 198]
		]),
		blob([
			[476, 208],
			[524, 208],
			[500, 232]
		]),
		// The tummy.
		blob([
			[500, 320],
			[552, 336],
			[574, 392],
			[556, 440],
			[500, 458],
			[444, 440],
			[426, 392],
			[448, 336]
		]),
		line([
			[478, 246],
			[500, 254],
			[522, 246]
		])
	],
	eyes: [
		{ x: 452, y: 150, r: 20 },
		{ x: 548, y: 150, r: 20 }
	],
	mouth: [500, 250],
	size: 2.6,
	thickness: 0.7,
	speed: 0.45,
	zone: [0, 0],
	rig: {},
	motion: { way: 'walk', rate: 1.4, legs: 484, wings: [372, 628] },
	reactions: ['roar', 'wiggle'],
	surprise: 'dance'
};

export const species: LandSpecies[] = [hedgehog, squirrel, fox, tawnyOwl, deer, brownBear];
