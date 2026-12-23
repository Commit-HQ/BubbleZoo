// How dark a land world is: grey under rain clouds and a storm, or night, which a group's wonder can bring; and the
// rainbow that comes out as rain clears. More than one thing can change it at once (rain that came by itself, and a
// storm the children made): each says how much under a name of its own, the most wins, and when one lets go the
// others still hold, so nothing undoes another's when it ends. The stage shows it on the sky, the clouds, the
// lights, the creatures, the fog, the hills, the water, and the small things in the air (stage.ts: `shade`).

/**
 * What one thing does to a world: `dim`, grey under clouds, and `night`, each from 0 (none) to 1; and `bow`, how much
 * of the rainbow shows, from 0 (none) to 1, or more for a brighter one.
 */
export type Shade = { dim?: number; night?: number; bow?: number };

export class Mood {
	private readonly shades = new Map<string, Shade>();
	/** 0 clear, 1 the grey under a rain cloud. */
	dim = 0;
	/** 0 day, 1 deep night. */
	night = 0;
	/** 0 no rainbow, 1 the one after rain. */
	bow = 0;

	/** What `name` does to the world now; set it again as it changes, every frame if it must. Nothing clears it. */
	set(name: string, shade: Shade) {
		if (Object.values(shade).some((amount) => amount > 0)) this.shades.set(name, shade);
		else this.shades.delete(name);
		this.compose();
	}

	/** `name` lets go of the world. */
	clear(name: string) {
		this.shades.delete(name);
		this.compose();
	}

	private compose() {
		let dim = 0;
		let night = 0;
		let bow = 0;
		for (const shade of this.shades.values()) {
			dim = Math.max(dim, shade.dim ?? 0);
			night = Math.max(night, shade.night ?? 0);
			bow = Math.max(bow, shade.bow ?? 0);
		}
		this.dim = Math.min(1, dim);
		this.night = Math.min(1, night);
		this.bow = bow;
	}
}
