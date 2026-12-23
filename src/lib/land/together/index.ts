// What each land world makes when its children act together (src/lib/worlds/together.ts): a gathering for
// dragging, which brings weather, and one for tapping, which brings the world's wonder. Each world's are in a
// file of its own here, loaded with the world, so a world brings only its own.

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { LandWorld } from '#lib/worlds/types.ts';
import type { Host } from '../happenings.ts';

type Maker = (host: Host) => Record<Gesture, Gathering>;

const WORLDS: Record<LandWorld['id'], () => Promise<{ gatherings: Maker }>> = {
	winter: () => import('./winter.ts'),
	wetland: () => import('./wetland.ts'),
	space: () => import('./space.ts'),
	forest: () => import('./forest.ts'),
	dinosaurs: () => import('./dinosaurs.ts')
};

/** A gathering that shows nothing, and bursts into nothing. */
const quiet: Gathering = { gather() {}, burst() {}, update: () => false, dispose() {} };

/** Gatherings that show nothing, until a world's own are loaded. */
export const quietly = (): Record<Gesture, Gathering> => ({ drag: quiet, tap: quiet });

/** What makes a land world's gatherings; quiet ones if it can't be loaded, so the world still opens. */
export async function gatherings(world: LandWorld['id']): Promise<Maker> {
	try {
		return (await WORLDS[world]()).gatherings;
	} catch (error) {
		if (import.meta.env.DEV) console.error(error);
		return quietly;
	}
}
