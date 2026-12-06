// What a grown-up sets for the screen, kept on the device. The settings' dialog asks a sum before it shows them
// (gate.ts). They're read when the screen opens and kept the moment they change.

import { isWorld, type WorldId } from '#lib/worlds/index.ts';
import { ROOM, ROOMS, SIZES, type Room, type Size } from '#lib/worlds/room.ts';
import { SENSITIVITIES, SENSITIVITY, type Sensitivity } from '#lib/worlds/together.ts';

export type Settings = {
	/** Whether the sea makes its sounds: bubbles, bells, food eaten, and the camera's click. */
	sounds: boolean;
	/** The camera chosen in the settings, by the browser's ID for it, or none for the default one. */
	camera: string | null;
	/** The world on the screen: the sea, or another a grown-up chose, or a child's sheet opened. */
	world: WorldId;
	/** Whether a sheet from another world opens its world, rather than being told where it lives. */
	follow: boolean;
	/** Whether arrows high in a corner of the screen go from world to world with a touch. */
	arrows: boolean;
	/** How many of the children's creatures the world holds at once (src/lib/worlds/room.ts). */
	room: Room;
	/** How big the creatures are: smaller leaves room for more on a big board. */
	size: Size;
	/** How many children it takes to make a storm or a wonder together, or none (src/lib/worlds/together.ts). */
	together: Sensitivity;
};

export const defaults: Settings = {
	sounds: true,
	camera: null,
	world: 'sea',
	follow: true,
	arrows: false,
	room: ROOM,
	size: 'medium',
	together: SENSITIVITY
};

/** Where the device keeps them. */
const key = 'bubblezoo:settings';

/** The settings in what the device kept, with the default for anything missing or not understood. */
export function readSettings(kept: string | null): Settings {
	let found: Partial<Record<keyof Settings, unknown>> = {};
	try {
		const parsed: unknown = JSON.parse(kept ?? '{}');
		if (parsed && typeof parsed === 'object') found = parsed;
	} catch {
		// Nothing to read is nothing set.
	}
	return {
		sounds: typeof found.sounds === 'boolean' ? found.sounds : defaults.sounds,
		camera:
			typeof found.camera === 'string' && found.camera.length > 0 && found.camera.length < 512
				? found.camera
				: defaults.camera,
		world: isWorld(found.world) ? found.world : defaults.world,
		follow: typeof found.follow === 'boolean' ? found.follow : defaults.follow,
		arrows: typeof found.arrows === 'boolean' ? found.arrows : defaults.arrows,
		room: ROOMS.find((room) => room === found.room) ?? defaults.room,
		size:
			typeof found.size === 'string' && Object.hasOwn(SIZES, found.size)
				? (found.size as Size)
				: defaults.size,
		together: SENSITIVITIES.find((choice) => choice === found.together) ?? defaults.together
	};
}

export function loadSettings(): Settings {
	try {
		return readSettings(localStorage.getItem(key));
	} catch {
		// Where the device keeps nothing, and while pages are prerendered, the defaults hold.
		return { ...defaults };
	}
}

export function saveSettings(settings: Settings) {
	try {
		localStorage.setItem(key, JSON.stringify(settings));
	} catch {
		// They hold until the page is closed.
	}
}
