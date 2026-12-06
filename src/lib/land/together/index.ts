// What each land world makes when its children act together (src/lib/worlds/together.ts): a gathering for
// dragging, which brings weather, and one for tapping, which brings the world's wonder. Each world's are in a
// file of its own here, loaded with the world, so a world brings only its own.

import type { Gathering, Gesture } from '#lib/worlds/together.ts';
import type { Host } from '../happenings.ts';
import { quiet } from './quiet.ts';

type Maker = (host: Host) => Record<Gesture, Gathering>;

const WORLDS: Record<string, () => Promise<{ gatherings: Maker }>> = {
	winter: () => import('./winter.ts'),
	wetland: () => import('./wetland.ts'),
	space: () => import('./space.ts'),
	forest: () => import('./forest.ts'),
	dinosaurs: () => import('./dinosaurs.ts')
};

/** Gatherings that show nothing, until a world's own are loaded. */
export function quietly(): Record<Gesture, Gathering> {
	return { drag: quiet(), tap: quiet() };
}

/** A land world's gatherings, made as it opens; quiet ones if they can't be loaded, so the world still opens. */
export async function gatherings(host: Host): Promise<Record<Gesture, Gathering>> {
	try {
		const load = WORLDS[host.world.id];
		return load ? (await load()).gatherings(host) : quietly();
	} catch (error) {
		if (import.meta.env.DEV) console.error(error);
		return quietly();
	}
}
