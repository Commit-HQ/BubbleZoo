// What the worlds that aren't on the screen keep while the page is open: every creature as it was when its world
// left the screen, where it was and which way it faced, with the drawing of a child's packed as a small picture,
// and the seed a sample was coloured with, so a world comes back as it was left. Like the creatures themselves,
// they live only in the open page's memory: closing it lets every one go.

import type { Keepsake } from '#lib/worlds/room.ts';

type Packed = Omit<Keepsake, 'drawing'> & { drawing?: { picture: Blob; name?: Blob } };

/** What each unpacked picture was packed as, so it goes back as it came instead of being packed again. */
const unpacked = new WeakMap<HTMLCanvasElement, Blob>();

async function blobOf(canvas: HTMLCanvasElement, type: string) {
	return (
		unpacked.get(canvas) ??
		new Promise<Blob>((resolve, reject) =>
			canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Not packed'))), type, 0.92)
		)
	);
}

async function canvasOf(blob: Blob) {
	const bitmap = await createImageBitmap(blob);
	const canvas = document.createElement('canvas');
	canvas.width = bitmap.width;
	canvas.height = bitmap.height;
	canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
	bitmap.close();
	unpacked.set(canvas, blob);
	return canvas;
}

export class Keepsakes {
	private readonly worlds = new Map<string, Promise<Packed[] | undefined>>();

	/**
	 * Keeps a world's creatures in place of what it kept before. A drawing as it was caught is 2 MB of pixels;
	 * packed, it's a few dozen kB, so a board can keep every world full. A sample needs only its seed.
	 */
	keep(world: string, creatures: Keepsake[]) {
		const packed = Promise.all(
			creatures.map(async ({ drawing, ...rest }) => ({
				...rest,
				drawing: drawing && {
					picture: await blobOf(drawing.picture, 'image/webp'),
					name: drawing.name ? await blobOf(drawing.name, 'image/png') : undefined
				}
			}))
		);
		// A world that couldn't be packed starts afresh rather than not at all.
		this.worlds.set(
			world,
			packed.catch(() => undefined)
		);
	}

	/** The creatures a world kept, in the order they came; none if it hasn't been open, or if they're lost. */
	async of(world: string): Promise<Keepsake[] | undefined> {
		try {
			const packed = await this.worlds.get(world);
			if (!packed) return undefined;
			return await Promise.all(
				packed.map(async ({ drawing, ...rest }) => ({
					...rest,
					drawing: drawing && {
						species: rest.species,
						picture: await canvasOf(drawing.picture),
						name: drawing.name ? await canvasOf(drawing.name) : undefined
					}
				}))
			);
		} catch {
			return undefined;
		}
	}
}
