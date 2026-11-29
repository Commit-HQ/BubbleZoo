// Space's creatures, in units of the 1000 × 560 drawing area: their
// drawings for the sheets and bodies, how each floats, and what it does when touched. Numbers 18 to 23.

import { blob, circle, line, mirror, poly, spline, tube, type Pt } from '#lib/paper/art.ts';
import type { LandSpecies } from '../types.ts';

/** The same shape mirrored about the horizontal line y = `axis` (a rocket's upper and lower fins). */
const flip = (points: Pt[], axis = 280): Pt[] => points.map(([x, y]) => [x, 2 * axis - y]);

/** A point on an ellipse round (cx, cy) with half-axes rx and ry, its long axis turned by `tilt` (y points down). */
function onEllipse([cx, cy]: Pt, rx: number, ry: number, tilt: number, t: number): Pt {
	const [x, y] = [rx * Math.cos(t), ry * Math.sin(t)];
	return [
		cx + x * Math.cos(tilt) - y * Math.sin(tilt),
		cy + x * Math.sin(tilt) + y * Math.cos(tilt)
	];
}

/** Points along that ellipse, from angle `from` to angle `to`: with y down, 0 to π is its lower half. */
function arc(
	centre: Pt,
	rx: number,
	ry: number,
	tilt: number,
	from: number,
	to: number,
	steps = 48
): Pt[] {
	return Array.from({ length: steps + 1 }, (_, i) =>
		onEllipse(centre, rx, ry, tilt, from + ((to - from) * i) / steps)
	);
}

/** A five-pointed star round (cx, cy), one point up (turned by `turn`): blob() rounds its points. */
function star(cx: number, cy: number, outer: number, inner: number, turn = 0): Pt[] {
	return Array.from({ length: 10 }, (_, i) => {
		const angle = turn - Math.PI / 2 + (i * Math.PI) / 5;
		const r = i % 2 ? inner : outer;
		return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
	});
}

/** Where a closed outline (as dense points) crosses the height y, at its left and at its right. */
function across(outline: Pt[], y: number): [Pt, Pt] {
	let left: Pt = [Infinity, y];
	let right: Pt = [-Infinity, y];
	for (let i = 0; i < outline.length; i++) {
		const [ax, ay] = outline[i];
		const [bx, by] = outline[(i + 1) % outline.length];
		if ((ay - y) * (by - y) > 0 || ay === by) continue;
		const x = ax + ((y - ay) / (by - ay)) * (bx - ax);
		if (x < left[0]) left = [x, y];
		if (x > right[0]) right = [x, y];
	}
	return [left, right];
}

/** The part of a closed outline (as dense points) outside a circle, such as a body's edge below a helmet. */
function outside(outline: Pt[], [cx, cy]: Pt, r: number): Pt[] {
	const out = outline.map(([x, y]) => Math.hypot(x - cx, y - cy) > r);
	const start = out.findIndex((o, i) => o && !out[(i + out.length - 1) % out.length]);
	const run: Pt[] = [];
	for (let k = 0; k < outline.length && out[(start + k) % outline.length]; k++)
		run.push(outline[(start + k) % outline.length]);
	return run;
}

// Rocket: lying on its side, nose to the right, with two fins, a flame that flickers behind it, and a round
// window with a face looking out.
const hull: Pt[] = [
	[938, 280],
	[912, 226],
	[860, 188],
	[780, 166],
	[680, 158],
	[560, 158],
	[440, 162],
	[340, 170],
	[274, 186],
	[252, 230],
	[250, 280],
	[252, 330],
	[274, 374],
	[340, 390],
	[440, 398],
	[560, 402],
	[680, 402],
	[780, 394],
	[860, 372],
	[912, 334]
];
const fin: Pt[] = [
	[470, 182],
	[408, 128],
	[340, 86],
	[276, 66],
	[236, 80],
	[244, 132],
	[300, 190]
];

const rocket: LandSpecies = {
	id: 'rocket',
	index: 18,
	view: 'side',
	shapes: [
		blob(hull),
		blob(fin),
		blob(flip(fin)),
		// The flame: a big round puff with three bumps.
		blob([
			[282, 226],
			[226, 208],
			[170, 196],
			[128, 210],
			[126, 244],
			[84, 254],
			[56, 280],
			[84, 306],
			[126, 316],
			[128, 350],
			[170, 364],
			[226, 352],
			[282, 334]
		])
	],
	details: [
		// The hull in front of its fins and flame, its window, the nose cone, a stripe, and the flame's hot middle.
		blob(hull),
		circle(592, 280, 88),
		line([
			[772, 162],
			[796, 280],
			[772, 398]
		]),
		line([
			[356, 168],
			[342, 280],
			[356, 392]
		]),
		line([
			[251, 246],
			[196, 246],
			[124, 280],
			[196, 314],
			[251, 314]
		]),
		line([
			[566, 314],
			[592, 328],
			[618, 314]
		])
	],
	eyes: [
		{ x: 562, y: 266, r: 24 },
		{ x: 622, y: 266, r: 24 }
	],
	mouth: [592, 322],
	size: 3,
	thickness: 0.6,
	speed: 0.9,
	zone: [0.1, 0.9],
	rig: {},
	motion: { way: 'float', rate: 1, tail: [262, 280], facesRight: true },
	reactions: ['dash', 'spin'],
	surprise: 'launch'
};

// Astronaut: seen from the front in a chubby space suit, with a round helmet, a visor with a face behind it,
// and both arms up, waving.
const helmet: Pt = [500, 146];
const torso: Pt[] = [
	[500, 230],
	[580, 240],
	[626, 284],
	[634, 352],
	[618, 420],
	[560, 448],
	[500, 452],
	[440, 448],
	[382, 420],
	[366, 352],
	[374, 284],
	[420, 240]
];
const torsoEdge = spline(torso, true);
const arm: Pt[] = [
	[408, 292],
	[340, 276],
	[288, 230]
];
const boot: Pt[] = [
	[404, 420],
	[464, 420],
	[464, 474],
	[470, 502],
	[460, 526],
	[400, 528],
	[378, 516],
	[384, 482]
];

const astronaut: LandSpecies = {
	id: 'astronaut',
	index: 19,
	view: 'front',
	shapes: [
		circle(...helmet, 116),
		poly(torsoEdge, true),
		tube(arm, 70, 62),
		tube(mirror(arm), 70, 62),
		circle(278, 206, 44),
		circle(722, 206, 44),
		blob(boot),
		blob(mirror(boot))
	],
	details: [
		// The visor; the helmet's rim and the suit's edge, which part the helmet, the suit, the arms and the boots;
		// a panel on the chest, and a belt.
		blob([
			[500, 84],
			[558, 92],
			[588, 126],
			[590, 166],
			[574, 202],
			[530, 218],
			[470, 218],
			[426, 202],
			[410, 166],
			[412, 126],
			[442, 92]
		]),
		poly(arc(helmet, 116, 116, 0, 0.3, Math.PI - 0.3)),
		poly(outside(torsoEdge, helmet, 116)),
		blob([
			[456, 296],
			[544, 296],
			[556, 310],
			[556, 352],
			[544, 366],
			[456, 366],
			[444, 352],
			[444, 310]
		]),
		line([across(torsoEdge, 400)[0], [500, 414], across(torsoEdge, 400)[1]]),
		line([
			[474, 184],
			[500, 198],
			[526, 184]
		])
	],
	eyes: [
		{ x: 462, y: 144, r: 24 },
		{ x: 538, y: 144, r: 24 }
	],
	mouth: [500, 194],
	size: 2.2,
	thickness: 0.65,
	speed: 0.4,
	zone: [0.1, 0.8],
	rig: {},
	motion: { way: 'float', rate: 1.5, wings: [376, 624] },
	reactions: ['flip', 'wiggle'],
	surprise: 'loop'
};

// Alien: a big round head with three eyes and two antennae, a small body, short arms and stubby legs.
const alienHead: Pt[] = [
	[500, 100],
	[600, 110],
	[672, 152],
	[700, 214],
	[688, 278],
	[640, 332],
	[570, 362],
	[500, 370],
	[430, 362],
	[360, 332],
	[312, 278],
	[300, 214],
	[328, 152],
	[400, 110]
];
const antenna: Pt[] = [
	[432, 124],
	[404, 90],
	[376, 70]
];
const alienArm: Pt[] = [
	[424, 392],
	[376, 400],
	[342, 374]
];
const alienLeg: Pt[] = [
	[428, 456],
	[476, 456],
	[476, 500],
	[470, 528],
	[420, 530],
	[400, 518],
	[412, 494]
];

const alien: LandSpecies = {
	id: 'alien',
	index: 20,
	view: 'front',
	shapes: [
		blob(alienHead),
		tube(antenna, 30, 28),
		tube(mirror(antenna), 30, 28),
		circle(364, 62, 28),
		circle(636, 62, 28),
		blob([
			[500, 348],
			[558, 358],
			[590, 396],
			[594, 444],
			[568, 474],
			[500, 484],
			[432, 474],
			[406, 444],
			[410, 396],
			[442, 358]
		]),
		tube(alienArm, 42, 36),
		tube(mirror(alienArm), 42, 36),
		blob(alienLeg),
		blob(mirror(alienLeg))
	],
	details: [
		// The head in front of its body, a big open smile, a round belly, and spots on the head.
		blob(alienHead),
		blob([
			[436, 282],
			[500, 294],
			[564, 282],
			[552, 314],
			[500, 332],
			[448, 314]
		]),
		circle(500, 424, 36),
		circle(350, 186, 20),
		circle(648, 178, 24),
		circle(634, 266, 16)
	],
	eyes: [
		{ x: 420, y: 222, r: 28 },
		{ x: 500, y: 196, r: 30 },
		{ x: 580, y: 222, r: 28 }
	],
	mouth: [500, 312],
	size: 2,
	thickness: 0.6,
	speed: 0.5,
	zone: [0.05, 0.75],
	rig: {},
	motion: { way: 'float', rate: 1 },
	reactions: ['wiggle', 'grow'],
	surprise: 'dance'
};

// UFO: a glass dome with a face, on a wide saucer with round lights, and a little round belly underneath.
const saucer: Pt[] = [
	[500, 240],
	[640, 248],
	[780, 270],
	[884, 300],
	[928, 326],
	[884, 356],
	[780, 388],
	[640, 408],
	[500, 414],
	[360, 408],
	[220, 388],
	[116, 356],
	[72, 326],
	[116, 300],
	[220, 270],
	[360, 248]
];

const ufo: LandSpecies = {
	id: 'ufo',
	index: 21,
	view: 'front',
	shapes: [
		blob(saucer),
		blob([
			[338, 292],
			[344, 210],
			[382, 140],
			[440, 102],
			[500, 92],
			[560, 102],
			[618, 140],
			[656, 210],
			[662, 292]
		]),
		blob([
			[330, 380],
			[360, 436],
			[430, 470],
			[500, 478],
			[570, 470],
			[640, 436],
			[670, 380]
		])
	],
	details: [
		// The saucer in front of the dome and the belly, its rim, and its lights.
		blob(saucer),
		line([
			[72, 326],
			[220, 352],
			[360, 362],
			[500, 366],
			[640, 362],
			[780, 352],
			[928, 326]
		]),
		circle(290, 306, 24),
		circle(500, 314, 26),
		circle(710, 306, 24),
		line([
			[472, 204],
			[500, 218],
			[528, 204]
		])
	],
	eyes: [
		{ x: 452, y: 158, r: 28 },
		{ x: 548, y: 158, r: 28 }
	],
	mouth: [500, 212],
	size: 2.8,
	thickness: 0.5,
	speed: 0.7,
	zone: [0.45, 1],
	rig: {},
	motion: { way: 'float', rate: 1 },
	reactions: ['glow', 'spin'],
	surprise: 'twirl'
};

// Ringed planet: a round planet with a face, and a tilted ring that goes behind it at the top and in front of
// it at the bottom. The ring's inner edge ends on the planet's edge, so there's no gap between them.
const planet: Pt = [500, 262];
const planetR = 196;
const tilt = -0.22;
/** How flat the ring looks, seen from a little above. */
const flat = 0.24;
/** How far below the planet's middle the ring is. */
const drop = 22;
const ringAt: Pt = [planet[0] - drop * Math.sin(tilt), planet[1] + drop * Math.cos(tilt)];
const outer = 425;
const inner = Math.sqrt(planetR ** 2 - drop ** 2);
const onPlanet = (angle: number): Pt => [
	planet[0] + planetR * Math.cos(angle),
	planet[1] + planetR * Math.sin(angle)
];
const inRing = ([x, y]: Pt) => {
	const [dx, dy] = [x - ringAt[0], y - ringAt[1]];
	const u = dx * Math.cos(tilt) + dy * Math.sin(tilt);
	const v = -dx * Math.sin(tilt) + dy * Math.cos(tilt);
	return (u / outer) ** 2 + (v / (outer * flat)) ** 2 < 1;
};
/** Where the planet's edge comes out from behind the ring, going from angle `from` (behind it) towards `to`. */
const outOfRing = (from: number, to: number) => {
	for (let i = 0; i < 40; i++) {
		const middle = (from + to) / 2;
		if (inRing(onPlanet(middle))) from = middle;
		else to = middle;
	}
	return from;
};
const angleOf = ([x, y]: Pt) => Math.atan2(y - planet[1], x - planet[0]);
const leftEnd = angleOf(onEllipse(ringAt, inner, inner * flat, tilt, Math.PI));
const rightEnd = angleOf(onEllipse(ringAt, inner, inner * flat, tilt, 0));
const leftTop = outOfRing(leftEnd, leftEnd + Math.PI / 2);
const rightTop = outOfRing(rightEnd, rightEnd - Math.PI / 2);
const planetArc = (from: number, to: number) => arc(planet, planetR, planetR, 0, from, to, 16);

const ringedPlanet: LandSpecies = {
	id: 'ringed-planet',
	index: 22,
	view: 'front',
	shapes: [
		circle(...planet, planetR),
		poly(arc(ringAt, outer, outer * flat, tilt, 0, Math.PI * 2, 96), true)
	],
	details: [
		// The ring's front edge; then the planet's edge in front of the ring's back, and the ring's inner edge
		// across its belly.
		poly(arc(ringAt, outer, outer * flat, tilt, 0, Math.PI)),
		poly([
			...planetArc(leftTop, leftEnd),
			...arc(ringAt, inner, inner * flat, tilt, Math.PI, 0),
			...planetArc(rightEnd, rightTop)
		]),
		line([
			[468, 250],
			[497, 266],
			[526, 250]
		]),
		// Two craters, off to the sides so they don't look like more eyes.
		circle(630, 238, 18),
		circle(396, 130, 14)
	],
	eyes: [
		{ x: 448, y: 190, r: 30 },
		{ x: 548, y: 190, r: 30 }
	],
	mouth: [497, 260],
	size: 2.8,
	thickness: 0.65,
	speed: 0.3,
	zone: [0.25, 1],
	rig: {},
	motion: { way: 'float', rate: 0.6 },
	reactions: ['spin', 'grow'],
	surprise: 'shine'
};

// Comet: a smiling star flying to the right, with a tail of three wavy streaks streaming from its back.
const cometStar = star(716, 280, 200, 112, 0.12);
const starEdge = spline(cometStar, true);
/** The star's two points on its back, where the tail's edges meet it. */
const [upperBack, lowerBack] = [cometStar[8], cometStar[6]];

const comet: LandSpecies = {
	id: 'comet',
	index: 23,
	view: 'side',
	shapes: [
		blob([
			[640, 232],
			upperBack,
			[440, 182],
			[330, 180],
			[220, 172],
			[140, 174],
			[100, 198],
			[130, 234],
			[220, 262],
			[110, 280],
			[56, 312],
			[110, 346],
			[220, 364],
			[130, 392],
			[100, 428],
			[140, 452],
			[230, 452],
			[340, 444],
			[460, 440],
			lowerBack,
			[650, 360]
		]),
		blob(cometStar)
	],
	details: [
		// The star in front of its tail, and the lines between the tail's streaks, which end on the star's edge.
		blob(cometStar),
		line([[224, 262], [330, 256], [460, 250], starEdge[90]]),
		line([[224, 364], [330, 360], [470, 362], starEdge[78]]),
		line([
			[712, 314],
			[738, 328],
			[764, 314]
		])
	],
	eyes: [
		{ x: 702, y: 266, r: 26 },
		{ x: 770, y: 266, r: 26 }
	],
	mouth: [738, 322],
	size: 3,
	thickness: 0.55,
	speed: 1,
	zone: [0.3, 1],
	rig: {},
	motion: { way: 'float', rate: 1, tail: [600, 280], wag: 0.45, facesRight: true },
	reactions: ['dash', 'spin'],
	surprise: 'loop'
};

export const species: LandSpecies[] = [rocket, astronaut, alien, ufo, ringedPlanet, comet];
