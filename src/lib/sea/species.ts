// The sea creatures: their drawings (shapes, lines, eyes), in units of the 1000 × 560 drawing area, and how
// they move in the sea. The same drawing goes on the colouring sheet (`src/lib/paper/sheet.ts`), into the 3D
// body's mask (mesh.ts) and into the sample creatures' fake colouring (paint.ts). Their names, on screen and
// on the sheets, come from the interface copy in `src/lib/i18n`.

import { blob, circle, line, mirror, poly, tube, tubeRings, type Pt } from '#lib/paper/art.ts';

export type SpeciesId = 'fish' | 'dolphin' | 'octopus' | 'jellyfish' | 'turtle' | 'seahorse';

export type Eye = { x: number; y: number; r: number };

export type Species = {
	id: SpeciesId;
	/**
	 * The species' number: the markers on its sheet have the ids 4·index … 4·index + 3. Printed sheets carry it,
	 * so it never changes, and a new species takes the next one (docs/adr/0002-a-sheet-that-names-itself.md).
	 */
	index: number;
	/** A side view swims head first and turns round; a front view always faces the children. */
	view: 'side' | 'front';
	/** The union of these shapes is the creature's outline. */
	shapes: string[];
	/** Lines inside the outline: stripes, gills, scutes, a smile. */
	details: string[];
	eyes: Eye[];
	/** Where the mouth is, for feeding (drawing units). */
	mouth: Pt;
	/** Its size in the sea: the body's longer side, in scene units. */
	size: number;
	/** How inflated the body is, from 0 (flat paper) to 1 (round as a balloon). */
	thickness: number;
	/** Cruising speed, in scene units per second. */
	speed: number;
	/** The heights it likes to swim at: 0 is the bottom, 1 the surface. */
	zone: [number, number];
	/** Points, or heights, for moving parts in the shader, such as the root of a fin (drawing units). */
	rig: Record<string, Pt | number>;
};

// Fish: a chubby little tropical fish with stripes, facing right.
const fishTail: Pt[] = [
	[365, 250],
	[300, 205],
	[232, 150],
	[172, 108],
	[128, 100],
	[148, 180],
	[160, 285],
	[148, 390],
	[128, 462],
	[172, 455],
	[232, 410],
	[300, 358],
	[365, 312]
];

const fish: Species = {
	id: 'fish',
	index: 0,
	view: 'side',
	shapes: [
		blob([
			[900, 290],
			[882, 215],
			[832, 160],
			[752, 126],
			[652, 113],
			[552, 121],
			[462, 146],
			[392, 186],
			[347, 232],
			[347, 330],
			[397, 385],
			[472, 425],
			[562, 448],
			[662, 448],
			[762, 425],
			[842, 385],
			[887, 340]
		]),
		blob(fishTail),
		blob([
			[705, 128],
			[662, 62],
			[600, 32],
			[530, 30],
			[470, 55],
			[430, 100],
			[420, 165],
			[560, 150]
		]),
		blob([
			[560, 435],
			[538, 498],
			[588, 528],
			[642, 502],
			[652, 438]
		])
	],
	details: [
		line([
			[742, 168],
			[712, 250],
			[720, 335],
			[752, 400]
		]),
		line([
			[565, 121],
			[540, 285],
			[562, 446]
		]),
		line([
			[470, 144],
			[448, 285],
			[468, 428]
		]),
		blob([
			[675, 330],
			[618, 352],
			[588, 392],
			[634, 400],
			[678, 370]
		]),
		line([
			[708, 124],
			[652, 113],
			[552, 121],
			[462, 146],
			[428, 166]
		]),
		line([
			[620, 116],
			[606, 56]
		]),
		line([
			[520, 126],
			[504, 66]
		]),
		line([
			[556, 446],
			[605, 450],
			[652, 446]
		]),
		line([
			[352, 236],
			[342, 282],
			[352, 328]
		]),
		line([
			[322, 272],
			[212, 178]
		]),
		line([
			[322, 287],
			[196, 287]
		]),
		line([
			[322, 302],
			[212, 398]
		]),
		line([
			[842, 348],
			[868, 360],
			[892, 342]
		])
	],
	eyes: [{ x: 790, y: 232, r: 40 }],
	mouth: [902, 300],
	size: 2.0,
	thickness: 0.42,
	speed: 0.95,
	zone: [0.15, 0.9],
	rig: { head: [840, 290], tail: [140, 285] }
};

// Dolphin: long and smiling, facing right, with a fin on its back and a tail fin like a crescent moon.
const dolphin: Species = {
	id: 'dolphin',
	index: 1,
	view: 'side',
	shapes: [
		blob([
			[968, 318],
			[940, 300],
			[895, 292],
			[870, 258],
			[835, 218],
			[780, 192],
			[710, 180],
			[620, 182],
			[530, 195],
			[440, 215],
			[350, 240],
			[260, 265],
			[195, 287],
			[195, 322],
			[270, 346],
			[370, 368],
			[480, 385],
			[590, 390],
			[700, 385],
			[800, 370],
			[872, 350],
			[928, 338],
			[960, 330]
		]),
		blob([
			[662, 192],
			[630, 150],
			[582, 105],
			[522, 75],
			[470, 66],
			[485, 105],
			[490, 152],
			[468, 208],
			[560, 205]
		]),
		blob([
			[232, 300],
			[172, 270],
			[112, 226],
			[62, 196],
			[40, 206],
			[76, 262],
			[100, 304],
			[76, 346],
			[42, 402],
			[64, 412],
			[114, 382],
			[174, 337],
			[232, 318]
		]),
		blob([
			[648, 378],
			[612, 428],
			[566, 478],
			[520, 505],
			[512, 485],
			[544, 440],
			[574, 388]
		])
	],
	details: [
		line([
			[905, 338],
			[785, 342],
			[645, 350],
			[505, 346],
			[365, 326],
			[250, 306]
		]),
		line([
			[664, 188],
			[620, 182],
			[530, 195],
			[468, 209]
		]),
		line([
			[650, 386],
			[612, 390],
			[572, 389]
		]),
		line([
			[214, 286],
			[206, 304],
			[214, 322]
		]),
		line([
			[963, 323],
			[905, 331],
			[862, 318]
		])
	],
	eyes: [{ x: 795, y: 248, r: 28 }],
	mouth: [968, 322],
	size: 3.2,
	thickness: 0.62,
	speed: 1.6,
	zone: [0.35, 0.95],
	rig: { head: [900, 300], tail: [60, 300] }
};

// Octopus: a big round head and six tentacles with curled tips, from the front.
const tentacle1: Pt[] = [
	[352, 292],
	[282, 332],
	[217, 372],
	[172, 422],
	[166, 478],
	[203, 498],
	[230, 476]
];
const tentacle2: Pt[] = [
	[402, 330],
	[362, 390],
	[322, 448],
	[292, 500],
	[254, 524],
	[226, 510]
];
const tentacle3: Pt[] = [
	[460, 345],
	[446, 420],
	[422, 478],
	[388, 518],
	[352, 528]
];

const octopus: Species = {
	id: 'octopus',
	index: 2,
	view: 'front',
	shapes: [
		blob([
			[500, 18],
			[612, 32],
			[688, 92],
			[712, 182],
			[692, 272],
			[640, 332],
			[560, 356],
			[500, 360],
			[440, 356],
			[360, 332],
			[308, 272],
			[288, 182],
			[312, 92],
			[388, 32]
		]),
		...[
			tentacle1,
			tentacle2,
			tentacle3,
			mirror(tentacle3),
			mirror(tentacle2),
			mirror(tentacle1)
		].map((points) => tube(points, 56, 22))
	],
	details: [
		line([
			[455, 272],
			[500, 298],
			[545, 272]
		]),
		circle(500, 86, 24),
		circle(418, 112, 15),
		circle(584, 108, 17),
		...[
			[222, 375, 9],
			[178, 438, 8],
			[350, 408, 9],
			[306, 474, 8],
			[440, 438, 9],
			[410, 490, 8],
			[560, 438, 9],
			[590, 490, 8],
			[650, 408, 9],
			[694, 474, 8],
			[778, 375, 9],
			[822, 438, 8]
		].map(([x, y, r]) => circle(x, y, r))
	],
	eyes: [
		{ x: 432, y: 190, r: 42 },
		{ x: 568, y: 190, r: 42 }
	],
	mouth: [500, 290],
	size: 2.2,
	thickness: 0.8,
	speed: 0.45,
	zone: [0.05, 0.6],
	rig: { headBottom: 330, tips: 525 }
};

// Jellyfish: a bell with a face, four thin tentacles and two wide wavy arms in the middle, from the front.
const jellyfishTentacle = (x: number, side: 1 | -1): Pt[] => [
	[x, 268],
	[x + 24 * side, 330],
	[x - 18 * side, 392],
	[x + 20 * side, 452],
	[x - 12 * side, 508],
	[x + 4 * side, 536]
];
const jellyfishArm: Pt[] = [
	[462, 285],
	[446, 350],
	[470, 415],
	[448, 470],
	[466, 520]
];

const jellyfish: Species = {
	id: 'jellyfish',
	index: 3,
	view: 'front',
	shapes: [
		blob([
			[500, 25],
			[602, 40],
			[682, 96],
			[722, 180],
			[728, 250],
			[692, 288],
			[652, 272],
			[612, 296],
			[566, 276],
			[522, 300],
			[478, 300],
			[434, 276],
			[388, 296],
			[348, 272],
			[308, 288],
			[272, 250],
			[278, 180],
			[318, 96],
			[398, 40]
		]),
		tube(jellyfishTentacle(305, 1), 18, 8),
		tube(jellyfishTentacle(380, 1), 18, 8),
		tube(jellyfishTentacle(620, -1), 18, 8),
		tube(jellyfishTentacle(695, -1), 18, 8),
		tube(jellyfishArm, 42, 16),
		tube(mirror(jellyfishArm), 42, 16)
	],
	details: [
		line([
			[320, 236],
			[370, 132],
			[500, 82],
			[630, 132],
			[680, 236]
		]),
		line([
			[470, 226],
			[500, 244],
			[530, 226]
		]),
		circle(372, 214, 12),
		circle(628, 214, 12),
		circle(500, 124, 11)
	],
	eyes: [
		{ x: 446, y: 178, r: 30 },
		{ x: 554, y: 178, r: 30 }
	],
	mouth: [500, 236],
	size: 1.9,
	thickness: 0.85,
	speed: 0.3,
	zone: [0.45, 1],
	rig: { bellBottom: 290, tips: 536 }
};

// Turtle: a shell with scutes, a smiling head, a big front flipper and a small back one, facing right.
const turtle: Species = {
	id: 'turtle',
	index: 4,
	view: 'side',
	shapes: [
		blob([
			[180, 320],
			[200, 240],
			[260, 160],
			[350, 105],
			[460, 85],
			[570, 95],
			[660, 135],
			[720, 195],
			[745, 270],
			[740, 330],
			[650, 355],
			[480, 365],
			[320, 358],
			[220, 345]
		]),
		blob([
			[715, 252],
			[770, 215],
			[840, 200],
			[905, 215],
			[945, 255],
			[952, 300],
			[920, 336],
			[860, 346],
			[790, 336],
			[730, 318]
		]),
		blob([
			[618, 332],
			[682, 342],
			[694, 380],
			[652, 430],
			[582, 480],
			[502, 520],
			[452, 526],
			[472, 490],
			[542, 430],
			[582, 372]
		]),
		blob([
			[262, 338],
			[302, 358],
			[292, 410],
			[242, 450],
			[196, 462],
			[202, 420],
			[232, 370]
		]),
		blob([
			[198, 318],
			[142, 338],
			[118, 356],
			[160, 362],
			[205, 350]
		])
	],
	details: [
		line([
			[208, 322],
			[232, 250],
			[290, 177],
			[380, 127],
			[470, 111],
			[570, 119],
			[650, 156],
			[704, 211],
			[722, 280],
			[718, 326]
		]),
		poly(
			[
				[410, 165],
				[515, 160],
				[575, 230],
				[525, 305],
				[405, 305],
				[350, 235]
			],
			true
		),
		poly([
			[410, 165],
			[382, 126]
		]),
		poly([
			[515, 160],
			[546, 117]
		]),
		poly([
			[575, 230],
			[703, 212]
		]),
		poly([
			[525, 305],
			[552, 356]
		]),
		poly([
			[405, 305],
			[372, 356]
		]),
		poly([
			[350, 235],
			[228, 262]
		]),
		line([
			[898, 306],
			[922, 318],
			[946, 303]
		]),
		circle(800, 245, 12),
		circle(835, 302, 9),
		circle(585, 430, 14),
		circle(525, 478, 10)
	],
	eyes: [{ x: 872, y: 254, r: 24 }],
	mouth: [952, 292],
	size: 2.7,
	thickness: 0.5,
	speed: 0.55,
	zone: [0.1, 0.75],
	rig: { front: [650, 345], rear: [270, 350], head: [760, 275] }
};

// Seahorse: upright and facing right, with a crown, a ringed belly, a fin on its back and a curled tail.
const seahorseTail: Pt[] = [
	[560, 430],
	[556, 484],
	[576, 522],
	[614, 540],
	[656, 532],
	[676, 504],
	[664, 480],
	[638, 478],
	[628, 496]
];

const seahorse: Species = {
	id: 'seahorse',
	index: 5,
	view: 'side',
	shapes: [
		blob([
			[520, 48],
			[575, 36],
			[625, 60],
			[650, 104],
			[640, 152],
			[602, 182],
			[546, 188],
			[502, 164],
			[486, 114],
			[496, 72]
		]),
		tube(
			[
				[626, 112],
				[676, 126],
				[718, 144]
			],
			44,
			30
		),
		tube(
			[
				[530, 56],
				[522, 22]
			],
			26,
			10
		),
		tube(
			[
				[566, 46],
				[572, 16]
			],
			24,
			10
		),
		tube(
			[
				[602, 58],
				[622, 28]
			],
			22,
			9
		),
		blob([
			[502, 152],
			[562, 172],
			[622, 212],
			[662, 282],
			[672, 352],
			[642, 412],
			[592, 442],
			[532, 447],
			[482, 422],
			[452, 372],
			[442, 302],
			[457, 232],
			[472, 182]
		]),
		blob([
			[458, 282],
			[402, 266],
			[362, 286],
			[352, 322],
			[372, 352],
			[422, 362],
			[452, 346]
		]),
		tube(seahorseTail, 74, 22)
	],
	details: [
		line([
			[482, 252],
			[562, 240],
			[640, 256]
		]),
		line([
			[462, 312],
			[562, 302],
			[666, 318]
		]),
		line([
			[468, 372],
			[562, 366],
			[656, 376]
		]),
		line([
			[452, 298],
			[374, 292]
		]),
		line([
			[452, 322],
			[362, 322]
		]),
		line([
			[452, 344],
			[382, 350]
		]),
		...tubeRings(seahorseTail, 74, 22, [0.2, 0.36, 0.52, 0.68]),
		circle(552, 150, 10)
	],
	eyes: [{ x: 584, y: 108, r: 26 }],
	mouth: [726, 146],
	size: 1.8,
	thickness: 0.6,
	speed: 0.28,
	zone: [0.05, 0.55],
	rig: { fin: [400, 312], tail: [560, 440] }
};

export const species: Species[] = [fish, dolphin, octopus, jellyfish, turtle, seahorse];

export const speciesById = Object.fromEntries(species.map((s) => [s.id, s])) as Record<
	SpeciesId,
	Species
>;
