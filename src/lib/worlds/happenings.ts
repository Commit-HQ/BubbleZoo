// Now and then, something happens far off in a world while the children play: a shooting star crosses space,
// Santa's sleigh flies over the snow, a fish jumps out of the pond, the volcano erupts, a whale swims by. When
// is decided here, for the sea and every other world alike, and who gets a touch; what happens is the engines'
// own (src/lib/land/happenings.ts and src/lib/sea/happenings.ts). Small things come often, each on its own; big
// ones come one at a time, with a rest between them, so each one is seen, and the first soon after a world
// opens (docs/decisions.md#now-and-then-something-happens).

import { pick } from '#lib/maths.ts';
import type { Happening } from './types.ts';

export type HappeningKind = Happening['kind'] | 'whale' | 'school';

/** How often a kind happens (seconds from one to the next), about how long it lasts, and whether it's big. */
type Rhythm = { every: [number, number]; length: number; big: boolean };

export const RHYTHMS: Record<HappeningKind, Rhythm> = {
	'shooting-star': { every: [4, 10], length: 1.5, big: false },
	'meteor-shower': { every: [120, 200], length: 8, big: true },
	comet: { every: [60, 100], length: 16, big: true },
	sleigh: { every: [60, 100], length: 15, big: true },
	gust: { every: [30, 60], length: 6, big: false },
	flock: { every: [70, 120], length: 20, big: true },
	jump: { every: [7, 16], length: 2, big: false },
	rain: { every: [120, 180], length: 36, big: true },
	balloon: { every: [80, 130], length: 40, big: true },
	eruption: { every: [60, 100], length: 9, big: true },
	herd: { every: [90, 150], length: 45, big: true },
	whale: { every: [70, 120], length: 34, big: true },
	school: { every: [20, 40], length: 14, big: false }
};

/** When the first big thing comes after a world opens, in seconds. */
export const FIRST: [number, number] = [8, 16];

/** The rest after a big thing, in seconds, before the next one may come. */
export const REST = 12;

type Schedule = {
	/** When each of the world's kinds comes next, in the world's seconds. */
	next: Map<HappeningKind, number>;
	/** Until when big things wait: the end of the one that's on, and the rest after it. */
	quiet: number;
};

const within = ([low, high]: [number, number], random: () => number) =>
	low + random() * (high - low);

/**
 * The schedule of a world's kinds as it opens, at 0: each small thing comes within its first wait, one of the big
 * things soon (FIRST), and the other big ones when they would.
 */
export function startSchedule(kinds: HappeningKind[], random = Math.random): Schedule {
	const unique = [...new Set(kinds)];
	const big = unique.filter((kind) => RHYTHMS[kind].big);
	const first = pick(big, random);
	const next = new Map<HappeningKind, number>();
	for (const kind of unique) {
		const [low, high] = RHYTHMS[kind].every;
		next.set(kind, within(kind === first ? FIRST : [low * 0.3, high], random));
	}
	return { next, quiet: 0 };
}

/**
 * What starts at `now`: every kind whose time has come, the big ones only when it's quiet, one at a time. A big
 * one that has to wait comes a little after the quiet ends, so two that waited don't come together.
 */
export function due(schedule: Schedule, now: number, random = Math.random): HappeningKind[] {
	const starting: HappeningKind[] = [];
	for (const [kind, at] of schedule.next) {
		if (at > now) continue;
		if (RHYTHMS[kind].big && now < schedule.quiet) {
			schedule.next.set(kind, schedule.quiet + random() * 6);
			continue;
		}
		began(schedule, kind, now, random);
		starting.push(kind);
	}
	return starting;
}

/**
 * A kind has begun at `now`, by its time or by a child's touch (the volcano erupts when touched): it comes again
 * after its wait, and a big one keeps the others waiting until it's over and rested.
 */
export function began(schedule: Schedule, kind: HappeningKind, now: number, random = Math.random) {
	const { every, length, big } = RHYTHMS[kind];
	if (schedule.next.has(kind)) schedule.next.set(kind, now + within(every, random));
	if (big) schedule.quiet = Math.max(schedule.quiet, now + length + REST);
}

/** One thing happening, while it's on. */
export interface Act {
	/** Moves it on by `dt` seconds; false once it's over. */
	update(dt: number): boolean;
	/** Whether a touch at (x, y), in the screen's pixels, is on it. */
	hits?(x: number, y: number): boolean;
	/** A child touched it; it may let something else happen, as the sleigh lets a present fall. */
	touch?(x: number, y: number): Act | void;
	dispose(): void;
}

/** What the runner asks of any world: its clock, in seconds. */
type Clock = { readonly time: number };

/**
 * One world's happenings: it begins each when its time comes, moves them on, and hands them the touches that land
 * on them.
 */
export abstract class Happenings<Host extends Clock = Clock> {
	protected readonly acts: Act[] = [];
	protected readonly schedule: Schedule;
	/** Until when no gust comes, while the children make something together. */
	private still = 0;

	constructor(
		protected readonly host: Host,
		kinds: HappeningKind[]
	) {
		this.schedule = startSchedule(kinds);
	}

	/** Begins a kind in `host`, the world or a stand-in for it, if it has what the kind needs. */
	protected abstract make(kind: HappeningKind, host: Host): Act | undefined;

	/** Makes one of each kind in a stand-in for the world, where no one sees or hears it (board.ts: `rehearse`). */
	rehearse(host: Host) {
		for (const kind of this.schedule.next.keys()) this.make(kind, host);
	}

	update(dt: number) {
		const { time } = this.host;
		for (const kind of due(this.schedule, time))
			// A gust would blow against a storm the children made, so none comes while it's on.
			if (kind !== 'gust' || time >= this.still) this.begin(kind);
		for (let i = this.acts.length - 1; i >= 0; i--)
			if (!this.acts[i].update(dt)) this.acts.splice(i, 1)[0].dispose();
	}

	/** Keeps the big things away for `seconds` from now, and gusts too, while the children make something together. */
	hush(seconds: number) {
		const until = this.host.time + seconds;
		this.schedule.quiet = Math.max(this.schedule.quiet, until);
		this.still = Math.max(this.still, until);
	}

	/** Makes a kind happen now, for trying it out (`window.sea.happen('comet')`). */
	start(kind: HappeningKind) {
		began(this.schedule, kind, this.host.time);
		this.begin(kind);
	}

	private begin(kind: HappeningKind) {
		const act = this.make(kind, this.host);
		if (act) this.acts.push(act);
	}

	/** A touch on the screen: true when something going by (the sleigh, a whale) took it. */
	touch(x: number, y: number) {
		for (let i = this.acts.length - 1; i >= 0; i--) {
			const act = this.acts[i];
			if (!act.touch || !act.hits?.(x, y)) continue;
			const next = act.touch(x, y);
			if (next) this.acts.push(next);
			return true;
		}
		return false;
	}

	dispose() {
		for (const act of this.acts) act.dispose();
	}
}
