// The room a world has: how many creatures it holds and how big they are, which a grown-up can choose for the
// screen it's on, and who goes home when there's no room left. A creature stays until its place is needed: when
// the world holds more than its room, the one that has been there longest goes home, back to its sheet, and
// showing the sheet again brings it back. There's no clock, so a creature coloured in the morning is still there
// when the parents come, unless the world needed its place (docs/decisions.md#how-long-a-creature-stays).

/** How many of the children's creatures a world can hold at once: fewer for a small screen, more for a big board. */
export const ROOMS = [12, 24, 36] as const;
export type Room = (typeof ROOMS)[number];

/** How many it holds unless a grown-up chose otherwise: enough for a whole group to have one each. */
export const ROOM: Room = 24;

/** How big the creatures can be set to be, as a share of their size as drawn. */
export const SIZES = { small: 0.75, medium: 1, large: 1.3 } as const;
export type Size = keyof typeof SIZES;

/** For how many seconds after a touch a creature counts as being played with, so another goes home first. */
export const PLAYING = 30;

/** What deciding who goes home needs to know about a creature: the sea's and a land world's alike. */
export type Resident = {
	/** Coming in from the porthole (`enter`), going away (`leave`), or living in the world. */
	mode: string;
	/** When a child last touched it, in the world's seconds. */
	touched: number;
	/** A sample creature, coloured by the computer. */
	options: { demo?: boolean };
};

/**
 * The sample creature that makes way for a child's drawing as it arrives, if one is left, so the children's own
 * soon have the world to themselves. `residents` are in the order they came.
 */
export function makingWay<T extends Resident>(residents: readonly T[]): T | undefined {
	return residents.find((resident) => resident.mode !== 'leave' && resident.options.demo);
}

/**
 * Who goes home because the world holds more than `room`, if anyone: a sample creature first, then the one that
 * has been there longest, unless a child is playing with it, and never one still coming in. One at a time: the
 * world asks again until it has room. `residents` are in the order they came, the newest last.
 */
export function goingHome<T extends Resident>(
	residents: readonly T[],
	now: number,
	room: number
): T | undefined {
	const staying = residents.filter((resident) => resident.mode !== 'leave');
	if (staying.length <= room) return undefined;
	const settled = staying.filter((resident) => resident.mode !== 'enter');
	return (
		settled.find((resident) => resident.options.demo) ??
		settled.find((resident) => now - resident.touched > PLAYING) ??
		settled[0]
	);
}

/** A child's drawing as the camera caught it (or as the computer coloured it): all a world needs of it. */
export type Drawing = {
	species: string;
	/** The 1000 × 560 drawing area, in the colours from the paper. */
	picture: HTMLCanvasElement;
	/** The name as the child wrote it, if there is one. */
	name?: HTMLCanvasElement;
};

/**
 * A creature as it was when its world left the screen, to bring it back as it was: where it was (or nowhere yet,
 * still coming in), which way it faced, and the child's drawing, or, for a sample, the seed the computer coloured
 * it with. What isn't there is up to the world, as everything about a new sample but its species is.
 */
export type Keepsake = {
	species: string;
	at?: [number, number, number];
	heading?: number;
	drawing?: Drawing;
	seed?: number;
};
