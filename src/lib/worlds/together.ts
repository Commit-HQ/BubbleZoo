// What the children make together: when the whole group drags across the board, weather comes (a storm, a
// blizzard, a whirlpool), and when the whole group taps, the world's own wonder happens (fireflies and an owl,
// the northern lights, a frogs' choir, a constellation). One child can't do it alone: the board is counted in
// strips side by side, each strip can only get so busy, a finger's drag counts only in the strip it went down
// in, and it takes several busy strips at once, so it takes children spread along the board. Counted over a few
// seconds, not only fingers down at the same moment, so a board that sees two or three fingers at once works too.
// The group sees it coming (clouds gather, fireflies light up where they tap), it bursts when they're enough, and
// then that gesture rests a while, so it stays a treat. A grown-up sets how many children it takes, or turns it off
// (docs/decisions.md#made-together).
//
// When and how much is decided here, for the sea and every other world alike; what each world shows is its
// engine's (src/lib/land/together and src/lib/sea/together.ts).

import { clamp } from '#lib/maths.ts';

/** The two things a group does together: dragging brings weather, tapping the world's wonder. */
const GESTURES = ['drag', 'tap'] as const;
export type Gesture = (typeof GESTURES)[number];

/** How many children it takes, as a grown-up chose, or none: then nothing is made together. */
export const SENSITIVITIES = ['off', 'easy', 'medium', 'hard'] as const;
export type Sensitivity = (typeof SENSITIVITIES)[number];

/** How many it takes unless a grown-up chose otherwise. */
export const SENSITIVITY: Sensitivity = 'medium';

/** How many strips of the board, side by side, the touches are counted in. */
export const STRIPS = 6;

/** How fast a strip calms down when no one touches it there: the seconds it takes to lose half. */
const HALF_LIFE = 2.5;

/**
 * How much makes a strip as busy as it counts: taps, or how far fingers dragged there, in screen heights. A child
 * tapping three times a second or scribbling hard keeps about one strip full, and one child drumming with both
 * hands across three strips would have to keep up more than seven taps a second.
 */
const FULL: Record<Gesture, number> = { tap: 9, drag: 2 };

/** How many full strips' worth fill the measure, for each choice: a few children, about half a group, all. */
const NEEDED: Record<Exclude<Sensitivity, 'off'>, number> = {
	easy: 1.5,
	medium: 2.5,
	hard: 4
};

/** How fast the level the world shows follows the group, a share a second: slowly up, so it builds, and down. */
const RISE = 0.3;
export const FALL = 0.12;

/**
 * How far the group must have got before the world shows it, so one child feeding the creatures doesn't darken the
 * world: the world sees 0 up to here, and 1 when it bursts. A tap's own piece (a firefly) shows from the first tap.
 */
const QUIET = 0.25;

/** How fast the other gesture's build-up fades while one bursts, a share a second. */
const YIELD = 0.35;

/** The level a world shows for how far the group has got. */
export const shown = (level: number) => Math.max(0, (level - QUIET) / (1 - QUIET));

/** After a burst, the seconds before the same gesture can gather again, and before the other one can. */
export const REST = { same: 60, other: 15 };

/** The quiet after a burst, in seconds, before the world's own big happenings may come again. */
export const AFTER = 12;

/** A drag counts as a touch where it is (for a firefly to light there) every this many pixels. */
const DRAG_STEP = 60;

/**
 * What a world does when its children act together, for one gesture: it shows the group gathering, and bursts
 * when they're enough. Each world makes one for each gesture when it opens, and it lives as long as the world is
 * on the screen. A burst always runs to its end, unless the world closes in the middle of it (`dispose`): until
 * then, it's only updated and touched. Positions are in the screen's pixels, from its top left corner.
 */
export interface Gathering {
	/**
	 * Every frame while it isn't bursting: `level` is how far the group has got, from 0 (no one, or resting) to 1
	 * (it bursts next). Show it growing, as clouds gathering or fireflies lighting up, and let it fade as the level
	 * falls; at 0 it should show nothing and cost next to nothing.
	 */
	gather(dt: number, level: number): void;
	/**
	 * A touch that counted, as a tap where it landed or a drag where it is now and then: for something there. A drag
	 * says which way its finger was going, `dx` across and `dy` down the screen; for a tap they're 0.
	 */
	touched?(x: number, y: number, dx: number, dy: number): void;
	/** The group made it: the big thing begins. */
	burst(): void;
	/** Every frame while it bursts: false once it's over and the world is calm again. */
	update(dt: number): boolean;
	/** A touch on the screen while it bursts: true when something of it took it, instead of the world. */
	touch?(x: number, y: number): boolean;
	/** Makes what each burst makes anew, in a stand-in for the world, where no one sees or hears it (board.ts). */
	rehearse?(host: unknown): void;
	dispose(): void;
}

/** How busy each strip of the board is, for each gesture: it rises with every touch and calms down by itself. */
class Measure {
	readonly heat: Record<Gesture, number[]> = {
		drag: Array(STRIPS).fill(0),
		tap: Array(STRIPS).fill(0)
	};

	/** A touch at `across`, 0 at the left edge of the board and 1 at the right, worth `amount`. */
	add(gesture: Gesture, across: number, amount: number) {
		const strip = clamp(Math.floor(across * STRIPS), 0, STRIPS - 1);
		this.heat[gesture][strip] += amount;
	}

	cool(dt: number) {
		const keep = Math.pow(0.5, dt / HALF_LIFE);
		for (const gesture of GESTURES) {
			const heat = this.heat[gesture];
			for (let i = 0; i < STRIPS; i++) heat[i] *= keep;
		}
	}

	clear() {
		for (const gesture of GESTURES) this.heat[gesture].fill(0);
	}

	/**
	 * How far the group has got with a gesture, 0 to 1. A strip counts by the square of how full it is, so a little
	 * in every strip (one child sweeping along the board) counts for less than a few strips kept busy.
	 */
	level(gesture: Gesture, sensitivity: Sensitivity) {
		if (sensitivity === 'off') return 0;
		let sum = 0;
		for (const heat of this.heat[gesture]) sum += Math.min(1, heat / FULL[gesture]) ** 2;
		const level = sum / NEEDED[sensitivity];
		// What's left of touches a while ago is none.
		return level < 0.02 ? 0 : Math.min(1, level);
	}
}

/**
 * The group's gestures in one world: it counts the touches, tells each gathering how far the group has got, bursts
 * one at a time, rests after each, and keeps the world's own big happenings quiet meanwhile.
 */
export class Together {
	sensitivity: Sensitivity = SENSITIVITY;
	readonly measure = new Measure();
	/** The level each gathering shows, which follows the group's slowly. */
	readonly level: Record<Gesture, number> = { drag: 0, tap: 0 };
	/** The gesture bursting now, if one is. */
	bursting: Gesture | undefined;
	/** Until when each gesture rests, in the world's seconds. */
	readonly resting: Record<Gesture, number> = { drag: 0, tap: 0 };
	/** Levels held while developing, to look at a gathering as it builds (`sea.together.hold('drag', 0.6)`). */
	private readonly held: Partial<Record<Gesture, number>> = {};
	private time = 0;
	private dragged = 0;

	constructor(
		/** What the world shows for each gesture; a land world's come once they're loaded. */
		public gatherings: Record<Gesture, Gathering>,
		/** Keeps the world's own big happenings away for so many seconds from now. */
		private readonly hush: (seconds: number) => void
	) {}

	/** Whether touches count now for a gesture: not while anything bursts, and not while it rests. */
	private counting(gesture: Gesture) {
		return (
			this.sensitivity !== 'off' &&
			this.bursting === undefined &&
			this.time >= this.resting[gesture]
		);
	}

	/** A tap at (x, y) on a screen `width` pixels wide. */
	tap(x: number, y: number, width: number) {
		if (!this.counting('tap')) return;
		this.measure.add('tap', x / width, 1);
		this.gatherings.tap.touched?.(x, y, 0, 0);
	}

	/**
	 * A finger dragged from (x0, y0) to (x1, y1), on a screen `width` by `height` pixels, having gone down at `down`
	 * across. It counts in that strip however far it goes, so one child sweeping along the board fills one strip,
	 * not all those it crosses.
	 */
	drag(
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		width: number,
		height: number,
		down: number
	) {
		if (!this.counting('drag')) return;
		const distance = Math.hypot(x1 - x0, y1 - y0);
		this.measure.add('drag', down / width, distance / height);
		this.dragged += distance;
		if (this.dragged < DRAG_STEP) return;
		this.dragged = 0;
		this.gatherings.drag.touched?.(x1, y1, x1 - x0, y1 - y0);
	}

	update(dt: number) {
		this.time += dt;
		this.measure.cool(dt);
		if (this.bursting) {
			this.hush(2);
			// The other gesture's build-up fades away rather than vanishing at once.
			for (const gesture of GESTURES) {
				if (gesture === this.bursting) continue;
				this.level[gesture] = Math.max(0, this.level[gesture] - YIELD * dt);
				this.gatherings[gesture].gather(dt, shown(this.level[gesture]));
			}
			if (this.gatherings[this.bursting].update(dt)) return;
			this.end(this.bursting);
			return;
		}
		for (const gesture of GESTURES) {
			const target = this.counting(gesture)
				? (this.held[gesture] ?? this.measure.level(gesture, this.sensitivity))
				: 0;
			const level = this.level[gesture];
			this.level[gesture] =
				target > level ? Math.min(target, level + RISE * dt) : Math.max(target, level - FALL * dt);
			if (this.level[gesture] >= 1 && this.held[gesture] === undefined) {
				this.burst(gesture);
				return;
			}
		}
		for (const gesture of GESTURES) this.gatherings[gesture].gather(dt, shown(this.level[gesture]));
	}

	/**
	 * Bursts a gesture now: when the group filled it, or, while developing, at once (`sea.together.burst('tap')`),
	 * unless one is bursting already.
	 */
	burst(gesture: Gesture) {
		if (this.bursting) return;
		delete this.held[gesture];
		this.level[gesture] = 0;
		this.measure.clear();
		this.bursting = gesture;
		this.hush(2);
		this.gatherings[gesture].burst();
	}

	private end(gesture: Gesture) {
		this.bursting = undefined;
		this.measure.clear();
		this.dragged = 0;
		for (const other of GESTURES)
			this.resting[other] = Math.max(
				this.resting[other],
				this.time + (other === gesture ? REST.same : REST.other)
			);
		this.hush(AFTER);
	}

	/**
	 * Holds a gesture's level while developing, or lets it go with none (`sea.together.hold('drag', 0.6)`). It's the
	 * group's level: the world shows it from QUIET on.
	 */
	hold(gesture: Gesture, level?: number) {
		if (level === undefined) delete this.held[gesture];
		else {
			this.held[gesture] = clamp(level, 0, 0.99);
			this.level[gesture] = this.held[gesture];
			this.resting[gesture] = 0;
		}
	}

	/** A touch on the screen: true when what bursts took it. */
	touch(x: number, y: number) {
		return (this.bursting && this.gatherings[this.bursting].touch?.(x, y)) ?? false;
	}

	/** Makes what each burst makes anew in a stand-in for the world (board.ts: `rehearse`). */
	rehearse(host: unknown) {
		for (const gesture of GESTURES) this.gatherings[gesture].rehearse?.(host);
	}

	dispose() {
		for (const gesture of GESTURES) this.gatherings[gesture].dispose();
	}
}
