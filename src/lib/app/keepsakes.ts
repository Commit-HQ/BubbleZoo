// What the worlds that aren't on the screen keep while the page is open: the drawings of their children's
// creatures, packed as small pictures, so a world brings its creatures back when it opens again. Like the
// creatures themselves, they live only in the open page's memory: closing it lets every one go.

/** A child's drawing as the camera caught it: all a world needs to bring its creature back. */
export type Drawing = { species: string; picture: HTMLCanvasElement; name?: HTMLCanvasElement };

type Packed = { species: string; picture: Blob; name?: Blob };

function blobOf(canvas: HTMLCanvasElement, type: string) {
	return new Promise<Blob>((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Not packed'))), type, 0.92)
	);
}

async function canvasOf(blob: Blob) {
	const bitmap = await createImageBitmap(blob);
	const canvas = document.createElement('canvas');
	canvas.width = bitmap.width;
	canvas.height = bitmap.height;
	canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
	bitmap.close();
	return canvas;
}

export class Keepsakes {
	private readonly worlds = new Map<string, Promise<Packed[]>>();

	/**
	 * Keeps a world's drawings in place of what it kept before. A drawing as it was caught is 2 MB of pixels;
	 * packed, it's a few dozen kB, so a board can keep every world full.
	 */
	keep(world: string, drawings: Drawing[]) {
		const packed = Promise.all(
			drawings.map(async ({ species, picture, name }) => ({
				species,
				picture: await blobOf(picture, 'image/webp'),
				name: name ? await blobOf(name, 'image/png') : undefined
			}))
		);
		// A world that couldn't be packed comes back empty rather than not at all.
		this.worlds.set(
			world,
			packed.catch(() => [])
		);
	}

	/** The drawings a world kept, in the order its creatures came, or none. */
	async of(world: string): Promise<Drawing[]> {
		try {
			const packed = (await this.worlds.get(world)) ?? [];
			return await Promise.all(
				packed.map(async ({ species, picture, name }) => ({
					species,
					picture: await canvasOf(picture),
					name: name ? await canvasOf(name) : undefined
				}))
			);
		} catch {
			return [];
		}
	}
}
