// The camera looks for a colouring sheet several times a second. Once the paper has held still for about a
// second, it snaps it by itself at full resolution, and doesn't snap the same paper again until the child takes
// it out of view. It works the same with a photo.

import type { Pt } from './art.ts';
import type { Frame } from './scan.ts';
import { speciesByIndex } from '#lib/worlds/index.ts';
import type { Drawing } from '#lib/worlds/room.ts';

export type ScanState =
	| { kind: 'searching' }
	| { kind: 'holding'; quad: Pt[]; progress: number; markers: number }
	| { kind: 'capturing'; quad: Pt[] }
	| { kind: 'done'; species: string; thumbnail: string }
	| { kind: 'remove' };

/** What a scan gives: a drawing, as every world takes it. */
export type Scanned = Drawing;

type Reply =
	| { id: number; found?: { speciesIndex: number; markers: number; quad: Pt[] } }
	| { id: number; failed: true }
	| { id: number; error: string }
	| { id: number; speciesIndex: number; picture: Frame; name?: Frame };

const HOLD = 900;
const LONG = 960;

function canvasOf(frame: Frame) {
	const canvas = document.createElement('canvas');
	canvas.width = frame.width;
	canvas.height = frame.height;
	canvas
		.getContext('2d')!
		.putImageData(
			new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height),
			0,
			0
		);
	return canvas;
}

/** A small JPEG of what was scanned, as a blob: URL, which the CSP allows for images. */
function thumbnailOf(picture: HTMLCanvasElement) {
	return new Promise<string>((resolve, reject) =>
		picture.toBlob(
			(blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('No thumbnail'))),
			'image/jpeg',
			0.7
		)
	);
}

export class Scanner {
	private readonly worker = new Worker(new URL('./scan.worker.ts', import.meta.url), {
		type: 'module'
	});
	private readonly pending = new Map<number, (reply: Reply) => void>();
	private next = 1;
	private timer = 0;
	private video?: HTMLVideoElement;
	private last?: Pt[];
	private holdStart = 0;
	private state: ScanState = { kind: 'searching' };
	private absentSince = 0;
	private stopped = true;

	constructor(
		private readonly onState: (state: ScanState) => void,
		private readonly onScanned: (scanned: Scanned) => void
	) {
		this.worker.onmessage = (event: MessageEvent<Reply>) => {
			this.pending.get(event.data.id)?.(event.data);
			this.pending.delete(event.data.id);
		};
	}

	private ask(type: 'detect' | 'capture', image: ImageBitmap): Promise<Reply> {
		const id = this.next++;
		return new Promise((resolve) => {
			this.pending.set(id, resolve);
			this.worker.postMessage({ type, id, image }, [image]);
		});
	}

	private set(state: ScanState) {
		// The last picture's thumbnail goes once something else is shown.
		if (this.state.kind === 'done' && this.state !== state)
			URL.revokeObjectURL(this.state.thumbnail);
		this.state = state;
		this.onState(state);
	}

	start(video: HTMLVideoElement) {
		this.video = video;
		this.stopped = false;
		this.set({ kind: 'searching' });
		void this.tick();
	}

	stop() {
		this.stopped = true;
		clearTimeout(this.timer);
		this.video = undefined;
	}

	private schedule(ms: number) {
		clearTimeout(this.timer);
		if (!this.stopped) this.timer = window.setTimeout(() => void this.tick(), ms);
	}

	private async tick() {
		const video = this.video;
		if (!video || this.stopped) return;
		if (video.readyState < 2 || !video.videoWidth) return this.schedule(250);
		const scale = Math.min(1, LONG / Math.max(video.videoWidth, video.videoHeight));
		let reply: Reply;
		try {
			const bitmap = await createImageBitmap(video, {
				resizeWidth: Math.round(video.videoWidth * scale),
				resizeHeight: Math.round(video.videoHeight * scale)
			});
			reply = await this.ask('detect', bitmap);
		} catch {
			return this.schedule(500);
		}
		const found = 'found' in reply ? reply.found : undefined;
		const now = performance.now();
		if (this.state.kind === 'done') return this.schedule(150);
		if (this.state.kind === 'remove') {
			if (found) this.absentSince = 0;
			else if (!this.absentSince) this.absentSince = now;
			else if (now - this.absentSince > 1000) this.set({ kind: 'searching' });
			return this.schedule(150);
		}
		if (!found) {
			this.last = undefined;
			if (this.state.kind !== 'searching') this.set({ kind: 'searching' });
			return this.schedule(140);
		}
		const moved = this.last
			? Math.max(
					...found.quad.map(([x, y], i) => Math.hypot(x - this.last![i][0], y - this.last![i][1]))
				)
			: 1;
		this.last = found.quad;
		if (moved > 0.02 || found.markers < 2) this.holdStart = now;
		const progress = Math.min(1, (now - this.holdStart) / HOLD);
		this.set({ kind: 'holding', quad: found.quad, progress, markers: found.markers });
		if (progress >= 1) return this.capture(found.quad);
		this.schedule(110);
	}

	private async capture(quad: Pt[]) {
		const video = this.video;
		if (!video) return;
		this.set({ kind: 'capturing', quad });
		try {
			const bitmap = await createImageBitmap(video);
			const ok = await this.finish(await this.ask('capture', bitmap));
			if (!ok) {
				this.set({ kind: 'searching' });
				return this.schedule(200);
			}
		} catch {
			this.set({ kind: 'searching' });
			return this.schedule(500);
		}
		this.absentSince = 0;
		this.schedule(1600);
		window.setTimeout(() => {
			if (this.state.kind === 'done') this.set({ kind: 'remove' });
		}, 1500);
	}

	private async finish(reply: Reply) {
		if (!('picture' in reply)) return false;
		const id = speciesByIndex.get(reply.speciesIndex)?.id;
		if (!id) return false;
		const picture = canvasOf(reply.picture);
		const name = reply.name ? canvasOf(reply.name) : undefined;
		const thumbnail = await thumbnailOf(picture);
		this.set({ kind: 'done', species: id, thumbnail });
		this.onScanned({ species: id, picture, name });
		return true;
	}

	/** A photo of a coloured-in sheet (from a phone, say) instead of the camera. Says whether a sheet was found. */
	async scanFile(file: Blob) {
		try {
			const probe = await createImageBitmap(file);
			const scale = Math.min(1, 2400 / Math.max(probe.width, probe.height));
			const bitmap =
				scale < 1
					? await createImageBitmap(probe, {
							resizeWidth: Math.round(probe.width * scale),
							resizeHeight: Math.round(probe.height * scale)
						})
					: probe;
			if (bitmap !== probe) probe.close();
			const ok = await this.finish(await this.ask('capture', bitmap));
			if (ok)
				window.setTimeout(
					() => this.set(this.stopped ? { kind: 'searching' } : { kind: 'remove' }),
					1500
				);
			return ok;
		} catch {
			return false;
		}
	}

	dispose() {
		this.stop();
		this.worker.terminate();
	}
}
