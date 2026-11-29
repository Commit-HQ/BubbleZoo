// How a creature plays when a child touches it, in the sea and in every other world alike: mostly one of its
// everyday plays, a little different each time, and now and then, somewhere from the third to the sixth touch
// since the last one, its surprise, something it does only once in a while: a rocket loops on its flame, a fox
// dives into the ground. A child who keeps playing with a creature is in for one, but never knows when
// (docs/decisions.md#a-surprise-now-and-then).

/** On which touch, counting from the last surprise, the next one comes: somewhere from the first to the second. */
export const SURPRISE: [number, number] = [3, 6];

/** What a creature remembers of its plays: the touches since its last surprise, when the next is, and its last play. */
export type Plays = { touches: number; surpriseAt: number; last: number };

function when(random: () => number) {
	return SURPRISE[0] + Math.floor(random() * (SURPRISE[1] - SURPRISE[0] + 1));
}

export function startPlays(random = Math.random): Plays {
	return { touches: 0, surpriseAt: when(random), last: -1 };
}

/**
 * The play for the next touch: its surprise, or which of its `everyday` plays, seldom the same one twice running.
 * Only touches that start a play count, not those while it's still playing.
 */
export function nextPlay(
	plays: Plays,
	everyday: number,
	random = Math.random
): number | 'surprise' {
	plays.touches++;
	if (plays.touches >= plays.surpriseAt) {
		plays.touches = 0;
		plays.surpriseAt = when(random);
		return 'surprise';
	}
	let pick = Math.floor(random() * everyday);
	if (pick === plays.last) pick = Math.floor(random() * everyday);
	plays.last = pick;
	return pick;
}
