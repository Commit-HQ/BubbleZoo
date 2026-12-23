<script lang="ts">
	import { onDestroy } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import {
		CameraError,
		cameraOf,
		closeCamera,
		facesUser,
		listCameras,
		openCamera,
		type Camera,
		type CameraProblem
	} from '#lib/media/camera.ts';
	import { click, play } from '#lib/media/sound.ts';
	import { Scanner, type ScanState } from '#lib/paper/scanner.ts';
	import type { Drawing } from '#lib/worlds/room.ts';

	// The round window, like a ship's porthole, low in a corner of the sea, where a child shows a coloured sheet.
	// The camera finds the sheet by itself and outlines it, the ring fills while the sheet is held still, it
	// snaps, and the creature flies out of the window into the sea (scanner.ts does the finding). There's no
	// button to press: what the child does is hold the sheet up.
	let {
		t,
		sounds,
		camera,
		alive,
		notice,
		onscanned,
		oncameras
	}: {
		t: Messages['app']['porthole'];
		sounds: boolean;
		/** The camera chosen in the settings, or null for the default one. */
		camera: string | null;
		/** What it says once a creature is in: the world's word, such as "It swims!" in the sea. */
		alive: string;
		/** Something the page says in place of the hint for a while. */
		notice?: string;
		/** A sheet was caught: its drawing, and the middle of the window, where the creature flies out from. */
		onscanned: (scanned: Drawing, at: { x: number; y: number }) => void;
		/** The device's cameras, once the browser lists them, and the one that's on. */
		oncameras: (cameras: Camera[], current: string | undefined) => void;
	} = $props();

	let box: HTMLDivElement | undefined;
	let video: HTMLVideoElement | undefined;
	let input: HTMLInputElement | undefined;
	let stream: MediaStream | undefined;
	let mirrored = $state(true);
	let problem = $state<CameraProblem>();
	let scan = $state<ScanState>({ kind: 'searching' });
	let flash = $state(false);
	let aspect = $state(16 / 9);
	let notFound = $state(false);
	/** The camera to open; it changes only when another is chosen, not with any other setting. */
	const chosen = $derived(camera ?? undefined);

	const scanner = new Scanner(
		(next) => (scan = next),
		(scanned) => {
			flash = true;
			setTimeout(() => (flash = false), 450);
			if (sounds) play(click);
			const rect = box?.getBoundingClientRect();
			onscanned(
				scanned,
				rect
					? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
					: { x: 120, y: innerHeight - 120 }
			);
		}
	);

	async function start(device?: string) {
		scanner.stop();
		closeCamera(stream);
		stream = undefined;
		problem = undefined;
		try {
			stream = await openCamera(device);
			mirrored = facesUser(stream);
			oncameras(await listCameras(), cameraOf(stream));
			if (!video) return;
			video.srcObject = stream;
			await video.play().catch(() => {});
			if (video.readyState < 2)
				await new Promise((resolve) =>
					video!.addEventListener('loadeddata', resolve, { once: true })
				);
			aspect = video.videoWidth / video.videoHeight || 16 / 9;
			scanner.start(video);
		} catch (error) {
			problem = error instanceof CameraError ? error.problem : 'unsupported';
		}
	}

	// A camera chosen in the settings opens at once.
	$effect(() => void start(chosen));
	onDestroy(() => {
		scanner.dispose();
		closeCamera(stream);
	});

	/** A point of the camera's picture (0 to 1) in the round window (0 to 100), which crops it to cover itself
	 * and mirrors it when the camera faces the child. */
	function toBox([x, y]: [number, number]) {
		const visible = aspect >= 1 ? { w: 1 / aspect, h: 1 } : { w: 1, h: aspect };
		let px = (x - (1 - visible.w) / 2) / visible.w;
		const py = (y - (1 - visible.h) / 2) / visible.h;
		if (mirrored) px = 1 - px;
		return `${(px * 100).toFixed(1)},${(py * 100).toFixed(1)}`;
	}

	const quad = $derived(
		scan.kind === 'holding' || scan.kind === 'capturing' ? scan.quad.map(toBox).join(' ') : ''
	);
	const progress = $derived(
		scan.kind === 'holding'
			? scan.progress
			: scan.kind === 'capturing' || scan.kind === 'done'
				? 1
				: 0
	);
	const ring = 2 * Math.PI * 47;
	/** The words beside the window: what there is to say, or what to do next. */
	const words = $derived.by(() => {
		if (notice) return notice;
		if (notFound) return t.notFound;
		if (problem) return t.problems[problem];
		switch (scan.kind) {
			case 'searching':
				return t.show;
			case 'holding':
				return scan.markers < 2 ? t.whole : t.hold;
			case 'capturing':
				return t.snap;
			case 'done':
			case 'remove':
				return alive;
		}
	});

	async function upload(event: Event & { currentTarget: HTMLInputElement }) {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = '';
		if (!file) return;
		notFound = !(await scanner.scanFile(file));
		if (notFound) setTimeout(() => (notFound = false), 4000);
	}

	/** Opens the device's picker for a photo of a coloured sheet. Call it from a tap, as browsers ask. */
	export function pickPhoto() {
		input?.click();
	}
</script>

<input bind:this={input} type="file" accept="image/*" class="hidden" onchange={upload} />

<section
	class="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-20 flex items-end gap-3"
	aria-label={t.label}
>
	<div
		bind:this={box}
		class="pointer-events-auto relative size-[clamp(9rem,24vmin,16rem)] shrink-0"
	>
		<svg
			class="absolute -inset-3 size-[calc(100%+1.5rem)] -rotate-90"
			viewBox="0 0 100 100"
			aria-hidden="true"
		>
			<circle
				cx="50"
				cy="50"
				r="47"
				fill="none"
				stroke="rgb(255 255 255 / 0.25)"
				stroke-width="3"
			/>
			<circle
				cx="50"
				cy="50"
				r="47"
				fill="none"
				stroke={progress >= 1 ? 'var(--color-mint)' : 'var(--color-sun)'}
				stroke-width="3.2"
				stroke-linecap="round"
				stroke-dasharray={ring}
				stroke-dashoffset={ring * (1 - progress)}
				class="transition-[stroke-dashoffset] duration-150 motion-reduce:transition-none"
			/>
		</svg>
		<div
			class="absolute inset-0 overflow-hidden rounded-full bg-night shadow-[0_18px_40px_-12px_rgb(0_0_0/0.6)] ring-[7px] ring-[#e9f7ff]/90"
		>
			<!-- What the camera sees has no sound and nothing to caption. -->
			<!-- svelte-ignore a11y_media_has_caption -->
			<video
				bind:this={video}
				playsinline
				muted
				autoplay
				class="absolute inset-0 size-full object-cover"
				class:-scale-x-100={mirrored}
			></video>
			{#if quad}
				<svg
					class="absolute inset-0 size-full"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					<polygon
						points={quad}
						fill="rgb(95 216 176 / 0.18)"
						stroke="var(--color-mint)"
						stroke-width="1.6"
						stroke-linejoin="round"
					/>
				</svg>
			{/if}
			{#if scan.kind === 'done'}
				<img
					src={scan.thumbnail}
					alt=""
					class="absolute inset-0 size-full bg-white object-contain p-3"
				/>
			{/if}
			{#if flash}
				<div
					class="absolute inset-0 animate-[ping_0.45s_ease-out] bg-white motion-reduce:animate-none"
				></div>
			{/if}
			{#if problem}
				<button
					type="button"
					class="absolute inset-0 grid place-items-center bg-night/85 p-4 text-center text-white"
					onclick={() => start(chosen)}
				>
					<span class="grid justify-items-center gap-1 text-sm font-semibold">
						<Icon name="camera" class="size-8 text-sun" />{t.start}
					</span>
				</button>
			{/if}
		</div>
	</div>
	<p
		class="mb-3 max-w-[min(28rem,60vw)] rounded-3xl bg-white/90 px-4 py-2 font-display font-bold text-ink shadow-lg empty:hidden {problem
			? 'text-base'
			: 'text-xl sm:text-2xl'}"
		aria-live="polite"
	>
		{words}
	</p>
</section>
