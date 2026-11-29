// What a grown-up sets for the sea, kept on the device. The settings' dialog asks a sum before it shows them
// (gate.ts). They're read when the sea opens and kept the moment they change.

export type Settings = {
	/** Whether the sea makes its sounds: bubbles, bells, food eaten, and the camera's click. */
	sounds: boolean;
	/** The camera chosen in the settings, by the browser's ID for it, or none for the default one. */
	camera: string | null;
};

export const defaults: Settings = { sounds: true, camera: null };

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
				: defaults.camera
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
