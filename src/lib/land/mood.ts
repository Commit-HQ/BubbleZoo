// How dark a land world is: grey under rain clouds and a storm, or night, which a group's wonder can bring. More
// than one thing can darken a world at once (rain that came by itself, and a storm the children made): each
// says how much under a name of its own, the darkest wins, and when one lets go the others still hold, so nothing
// undoes another's darkness when it ends. The stage shows it on the sky, the clouds, the lights, the creatures,
// the fog, the hills, the water, and the small things in the air (stage.ts: `shade`).

/** How much one thing darkens the world: `dim`, grey under clouds, and `night`, each from 0 (none) to 1. */
export type Shade = { dim?: number; night?: number };

export class Mood {
	private readonly shades = new Map<string, Shade>();
	/** 0 clear, 1 the grey under a rain cloud. */
	dim = 0;
	/** 0 day, 1 deep night. */
	night = 0;

	/** How much `name` darkens the world now; set it again as it changes, every frame if it must. None clears it. */
	set(name: string, shade: Shade) {
		if ((shade.dim ?? 0) > 0 || (shade.night ?? 0) > 0) this.shades.set(name, shade);
		else this.shades.delete(name);
		this.compose();
	}

	/** `name` no longer darkens the world. */
	clear(name: string) {
		this.shades.delete(name);
		this.compose();
	}

	private compose() {
		let dim = 0;
		let night = 0;
		for (const shade of this.shades.values()) {
			dim = Math.max(dim, shade.dim ?? 0);
			night = Math.max(night, shade.night ?? 0);
		}
		this.dim = Math.min(1, dim);
		this.night = Math.min(1, night);
	}
}
