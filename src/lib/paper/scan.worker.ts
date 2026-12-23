// Scanning in a background thread, so the sea doesn't stutter while the camera looks for a sheet: it takes a
// camera image and returns where the paper is (for the outline in the porthole) or, for a snap, the finished
// texture and name.

import { extract, findPage, type Frame } from './scan.ts';
import { speciesByIndex } from '#lib/worlds/index.ts';

let canvas: OffscreenCanvas | undefined;

function frameOf(source: ImageBitmap): Frame {
	canvas ??= new OffscreenCanvas(source.width, source.height);
	if (canvas.width !== source.width || canvas.height !== source.height) {
		canvas.width = source.width;
		canvas.height = source.height;
	}
	const context = canvas.getContext('2d', { willReadFrequently: true })!;
	context.drawImage(source, 0, 0);
	source.close();
	return context.getImageData(0, 0, canvas.width, canvas.height);
}

self.onmessage = (
	event: MessageEvent<{ type: 'detect' | 'capture'; id: number; image: ImageBitmap }>
) => {
	const { type, id, image } = event.data;
	try {
		const frame = frameOf(image);
		const found = findPage(frame, (index) => speciesByIndex.has(index));
		if (type === 'detect') {
			self.postMessage({
				id,
				found: found && {
					markers: found.markers,
					quad: found.quad.map(([x, y]) => [x / frame.width, y / frame.height])
				}
			});
			return;
		}
		if (!found || found.markers < 2) {
			self.postMessage({ id });
			return;
		}
		const { picture, name } = extract(frame, found);
		const transfer = [picture.data.buffer, ...(name ? [name.data.buffer] : [])] as Transferable[];
		self.postMessage({ id, speciesIndex: found.speciesIndex, picture, name }, { transfer });
	} catch {
		// A picture that can't be read has no sheet in it.
		self.postMessage({ id });
	}
};
