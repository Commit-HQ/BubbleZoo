// What every world is made of, as plain data: its creatures' drawings, how they move, what a touch does, and the
// scene they live in. The sea has an engine of its own (src/lib/sea); every other world is drawn by the land
// engine (src/lib/land) from this data alone. A world's words are in the interface copy (src/lib/i18n).

import type { Pt } from '#lib/paper/art.ts';

export type WorldId = 'sea' | 'winter' | 'wetland' | 'space' | 'forest' | 'dinosaurs';

export type Eye = { x: number; y: number; r: number };

/** A creature's drawing, on its sheet and as its body: what every world's species share. */
export type Figure = {
	id: string;
	/**
	 * The species' number: the markers on its sheet have the ids 4·index … 4·index + 3. Printed sheets carry it,
	 * so it never changes, and a new species takes the next one (docs/adr/0002-a-sheet-that-names-itself.md).
	 */
	index: number;
	/** A side view moves head first and turns round; a front view always faces the children. */
	view: 'side' | 'front';
	/** The union of these shapes is the creature's outline (drawing units, 1000 × 560). */
	shapes: string[];
	/** Lines inside the outline. */
	details: string[];
	eyes: Eye[];
	/** Where the mouth is, for eating (drawing units). */
	mouth: Pt;
	/** Its size in the world: the body's longer side, in scene units. */
	size: number;
	/** How inflated the body is, from 0 (flat paper) to 1 (round as a balloon). */
	thickness: number;
	/** Cruising speed, in scene units per second. */
	speed: number;
	/** The heights it likes: 0 is the ground (or the bottom), 1 the top of its band. */
	zone: [number, number];
	/** Points, or heights, for moving parts in the shader (drawing units). */
	rig: Record<string, Pt | number>;
};

/**
 * How a land creature gets around, and which parts of its drawing move as it does. Every part is optional:
 * a creature without legs glides, one without wings doesn't flap.
 */
export type Motion = {
	/** On the ground, in hops, in the air, floating without weight, or paddling on water. */
	way: 'walk' | 'hop' | 'fly' | 'float' | 'paddle';
	/** Steps, hops, or wingbeats per second, at cruising speed. */
	rate: number;
	/** Legs: everything below this height (drawing units, a v) swings, front and back legs in turn. */
	legs?: number;
	/** Where the front legs part from the back ones (drawing units, a u); the outline's middle if not given. */
	split?: number;
	/** For a paddler: how much of its height is under the water, from 0 to 0.8; a quarter if not given. */
	sink?: number;
	/** Wings seen from the front: everything left of the first x and right of the second flaps. */
	wings?: [number, number];
	/** A wing seen from the side: its root (u, v), around which it flaps up and down. */
	wing?: Pt;
	/** A tail: its root (u, v); everything beyond it, away from the head, wags. */
	tail?: Pt;
	/** How strongly the tail wags: 1 as a dog's, less for a long, calm tail such as a comet's. */
	wag?: number;
	/** A head that nods as it walks: its neck (u, v); everything beyond it, towards the head, nods. */
	head?: Pt;
	/** For a side view: whether the drawing faces right (true) or left. */
	facesRight?: boolean;
};

/**
 * What a creature does when a child touches it. The everyday plays are short, and a little different each time:
 * `jump`, `spin`, `flip`, `roll`, `wiggle`, `grow`, `dash`, `glow`, `roar`. The surprises, one for each species,
 * come only now and then (src/lib/worlds/plays.ts), and move the creature about the world: `hide` draws its legs,
 * head and tail in, as a turtle into its shell; `buzz` loops the loop twice and blows a kiss, as a mosquito;
 * `launch` fires up its engine and loops on its flame, as a rocket; `slide` slides on its belly, as a penguin;
 * `pounce` leaps and dives nose first into the ground, as a fox; `charge` paws the ground and charges, head down,
 * as a triceratops; `soar` runs up into the sky and lands far off, as Santa's reindeer; `loop` loops the loop,
 * leaving sparkles; `bounce` bounces higher and higher; `twirl` spins like a top until it's dizzy; `dance` dances
 * to a little tune; `quake` stomps until every creature jumps, and roars; `shine` grows and shines, with stars.
 */
export type Reaction =
	| 'jump'
	| 'spin'
	| 'flip'
	| 'roll'
	| 'wiggle'
	| 'grow'
	| 'dash'
	| 'glow'
	| 'roar'
	| 'hide'
	| 'buzz'
	| 'launch'
	| 'slide'
	| 'pounce'
	| 'charge'
	| 'soar'
	| 'loop'
	| 'bounce'
	| 'twirl'
	| 'dance'
	| 'quake'
	| 'shine';

/**
 * A species of a land world: its drawing, how it moves, its everyday plays (one or more, picked in turn at
 * random), and its surprise.
 */
export type LandSpecies = Figure & { motion: Motion; reactions: Reaction[]; surprise: Reaction };

/** One kind of scenery, scattered across the world. Colours are CSS colours. */
export type Prop =
	| { kind: 'pine'; count: number; colour: string; snow?: boolean }
	| { kind: 'tree'; count: number; colour: string; trunk?: string }
	| { kind: 'palm'; count: number; colour: string }
	| { kind: 'bush'; count: number; colour: string }
	| { kind: 'rock'; count: number; colour: string }
	| { kind: 'reed'; count: number; colour: string }
	| { kind: 'lily'; count: number; colour: string; flower?: string }
	| { kind: 'fern'; count: number; colour: string }
	| { kind: 'mushroom'; count: number; colour: string }
	| { kind: 'volcano'; count: number; colour: string; glow: string }
	| { kind: 'planet'; count: number; colours: string[]; ring?: string }
	| { kind: 'igloo'; count: number; colour: string };

/**
 * Small things drifting in the air: falling snow or leaves, fireflies, twinkling stars, floating dust, embers,
 * or butterflies fluttering low over the grass.
 */
export type Drift = {
	kind: 'snow' | 'leaves' | 'fireflies' | 'stars' | 'dust' | 'embers' | 'butterflies';
	count: number;
	colours: string[];
};

/** Birds that fly over a world in a flock: storks with their long legs, wild geese, or pterosaurs. */
export type Bird = 'stork' | 'goose' | 'pterosaur';

/**
 * Something that happens now and then, far off, while the children play (src/lib/worlds/happenings.ts says how
 * often): a shooting star, a comet, or a shower of meteors; Santa's sleigh; a gust of wind that blows the snow
 * or the leaves about; a flock of birds; a fish that jumps out of the pond; rain, and a rainbow after it; a hot
 * air balloon; the volcano erupting; or a herd of a world's creatures walking by on the horizon. The bigger
 * ones answer a touch.
 */
export type Happening =
	| { kind: 'shooting-star' }
	| { kind: 'meteor-shower' }
	| { kind: 'comet' }
	| { kind: 'sleigh' }
	| { kind: 'gust' }
	| { kind: 'flock'; bird: Bird }
	| { kind: 'jump' }
	| { kind: 'rain' }
	| { kind: 'balloon' }
	| { kind: 'eruption' }
	| { kind: 'herd'; species: string };

export type SceneConfig = {
	/**
	 * The sky's colours, from the top of the screen to the horizon; stars in it, a sun, and clouds drifting across.
	 * The sun's x and y are its place on the screen (0 to 1, from the top left), and its size its radius, as a
	 * share of the screen's height.
	 */
	sky: {
		top: string;
		horizon: string;
		stars?: number;
		sun?: { x: number; y: number; colour: string; size: number };
		clouds?: { count: number; colour: string; shade: string };
	};
	/** The colour that far things fade into, usually the horizon's. */
	fog: string;
	/** The ground, near and far, or none for space, where everything floats. */
	ground?: { near: string; far: string; speckles?: string };
	/** A strip of water across the ground, from depth `from` to `to`, such as a pond. */
	water?: { colour: string; from: number; to: number };
	/** Rows of hills on the horizon, from the nearest to the farthest. */
	hills?: { colours: string[]; height: number; snow?: string };
	props?: Prop[];
	drift?: Drift;
	happenings?: Happening[];
	/** The light: from where the sun shines, and how warm. */
	light: { sun: [number, number, number]; colour: string; ambient: string };
};

/** The food a touch drops for the creatures, and what else a touch shows. */
export type Touch = {
	/** The food's colour, and its look: a pellet, a carrot, a leaf, or a little star. */
	food: { colours: string[]; look: 'pellet' | 'carrot' | 'leaf' | 'star' };
	/** What bursts where a finger touches. */
	burst: 'snow' | 'leaves' | 'sparkles' | 'ripple' | 'dust';
};

export type World = {
	id: WorldId;
	species: Figure[];
};

export type LandWorld = Omit<World, 'species'> & {
	species: LandSpecies[];
	scene: SceneConfig;
	touch: Touch;
};
