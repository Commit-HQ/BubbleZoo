// How long a creature stays in a world: until its place is needed. A world has room for a whole kindergarten
// group's creatures; when one more arrives, the one that has been there longest goes home, back to its sheet,
// and showing the sheet again brings it back. There's no clock, so a creature coloured in the morning is still
// there when the parents come, unless the world needed its place (docs/decisions.md#how-long-a-creature-stays).

/** How many of the children's creatures a world holds at once. */
export const ROOM = 24;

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
 * Who goes home now that a child's drawing has come, if anyone: a sample creature while there is one, so the
 * children's own soon have the world to themselves; then, once there are more than `room`, the one that has been
 * there longest, unless a child is playing with it. `residents` are in the order they came, the newest last.
 */
export function goingHome<T extends Resident>(
	residents: readonly T[],
	now: number,
	room = ROOM
): T | undefined {
	const staying = residents.filter((resident) => resident.mode !== 'leave');
	const sample = staying.find((resident) => resident.options.demo);
	if (sample) return sample;
	if (staying.length <= room) return undefined;
	const settled = staying.filter((resident) => resident.mode !== 'enter');
	return settled.find((resident) => now - resident.touched > PLAYING) ?? settled[0];
}
