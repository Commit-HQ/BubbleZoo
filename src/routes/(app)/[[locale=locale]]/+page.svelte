<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import Porthole from '#lib/app/Porthole.svelte';
	import { Keepsakes } from '#lib/app/keepsakes.ts';
	import SettingsDialog from '#lib/app/SettingsDialog.svelte';
	import { defaults, loadSettings, saveSettings, type Settings } from '#lib/app/settings.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import type { Camera } from '#lib/media/camera.ts';
	import type { Scanned } from '#lib/paper/scanner.ts';
	import type { Aquarium, Drawing as SeaDrawing } from '#lib/sea/aquarium.ts';
	import type { Stage } from '#lib/land/stage.ts';
	import { isLand, isWorld, worldById, worldOf, worlds, type WorldId } from '#lib/worlds/index.ts';
	import { SIZES, type Keepsake } from '#lib/worlds/room.ts';
	import type { PageProps } from './$types';

	// The app's home, on the whole screen of a smart board: a world, the sea unless a grown-up chose another, where
	// the children's drawings come alive. A touch feeds them or plays with one, and the porthole in the corner
	// catches the next coloured sheet. Everything lives in this page, so it must not be left: the settings open
	// over it, and the sheets open in a new tab. three.js and the world load after the first paint, which shows
	// the world's words on its colours. ?world= in the address opens a world for trying, without keeping it.
	// Only one world is on the screen at a time, but every world keeps its creatures as they were while the page is
	// open (keepsakes.ts), so a sheet from another world can take the screen there, and back, and so can the
	// arrows in the corner, when a grown-up turns them on.
	let { data }: PageProps = $props();
	const t = $derived(messages[data.locale]);

	let host = $state<HTMLDivElement>();
	let porthole = $state<ReturnType<typeof Porthole>>();
	let scene: Aquarium | Stage | undefined;
	let ready = $state(false);
	let unsupported = $state(false);
	let settingsOpen = $state(false);
	// The defaults while prerendering, then what this device kept.
	let settings = $state<Settings>({ ...defaults });
	let loaded = $state(false);
	/** The world the device keeps: one opened with ?world= is only being tried, so it isn't kept. */
	let keptWorld: WorldId = defaults.world;
	let cameras = $state<Camera[]>([]);
	let current = $state<string>();
	let announcement = $state('');
	let notice = $state<string>();
	let noticeTimer = 0;
	let shown = $state<WorldId>();
	/** While a land world loads, its sky's colours instead of the sea's (set in the browser only, by the CSSOM). */
	const sky = $derived.by(() => {
		const world = shown ? worldById[shown] : undefined;
		return world && isLand(world)
			? `linear-gradient(${world.scene.sky.top}, ${world.scene.sky.horizon})`
			: undefined;
	});
	/** The world on the screen, or the one about to be. */
	const here = $derived(shown ?? settings.world);
	/** The words of the world on the screen: what it says while it opens, what it does, its creatures' names. */
	const words = $derived(t.worlds[here]);
	/** The worlds a step back and a step on from the one on the screen, round and round, for the arrows. */
	const along = $derived.by(() => {
		const at = worlds.findIndex((world) => world.id === here);
		const step = (by: number) => worlds[(at + by + worlds.length) % worlds.length].id;
		return { previous: step(-1), next: step(1) };
	});
	let opening = 0;
	/** Sheets caught before the world was ready, which come in once it is. */
	const waiting: [Scanned, { x: number; y: number }][] = [];
	/** The children's creatures of the worlds that aren't on the screen. */
	const keepsakes = new Keepsakes();

	/** Builds a world on the screen, letting the one before it go. */
	async function open(world: WorldId) {
		const ticket = ++opening;
		// The world leaving the screen keeps its creatures as they are; one still opening keeps what it had.
		if (scene && ready && shown) keepsakes.keep(shown, scene.keepsakes());
		shown = world;
		ready = false;
		unsupported = false;
		scene?.dispose();
		scene = undefined;
		try {
			const definition = worldById[world];
			const kept = keepsakes.of(world);
			let created: Aquarium | Stage;
			if (isLand(definition)) {
				const { Stage } = await import('#lib/land/stage.ts');
				if (ticket !== opening || !host) return;
				created = new Stage(host, definition);
			} else {
				const { Aquarium } = await import('#lib/sea/aquarium.ts');
				if (ticket !== opening || !host) return;
				created = new Aquarium(host);
			}
			scene = created;
			created.sound = settings.sounds;
			created.room = settings.room;
			created.together.sensitivity = settings.together;
			created.sizeCreatures(SIZES[settings.size]);
			// For trying things in the browser's console during development (docs/development.md).
			if (import.meta.env.DEV) (window as unknown as { sea: unknown }).sea = created;
			await created.init((await kept) as Keepsake<SeaDrawing>[] | undefined);
			if (ticket !== opening) return;
			ready = true;
			for (const [scanned, at] of waiting.splice(0)) comeIn(scanned, at);
		} catch {
			// No WebGL, or a browser too old for the sea.
			if (ticket === opening) unsupported = true;
		}
	}

	onMount(() => {
		settings = loadSettings();
		keptWorld = settings.world;
		const asked = page.url.searchParams.get('world');
		if (isWorld(asked)) settings.world = asked;
		loaded = true;
		void open(settings.world);

		// A board that dims while children colour would hide the sea, so the screen stays on while it's in view.
		let lock: WakeLockSentinel | undefined;
		const keepAwake = async () => {
			if (document.visibilityState !== 'visible' || !navigator.wakeLock) return;
			try {
				lock = await navigator.wakeLock.request('screen');
			} catch {
				// The screen sleeps as the device decides.
			}
		};
		void keepAwake();
		document.addEventListener('visibilitychange', keepAwake);

		return () => {
			opening++;
			scene?.dispose();
			scene = undefined;
			document.removeEventListener('visibilitychange', keepAwake);
			void lock?.release().catch(() => {});
		};
	});

	function say(text: string) {
		notice = text;
		clearTimeout(noticeTimer);
		noticeTimer = window.setTimeout(() => (notice = undefined), 4500);
	}

	function comeIn(scanned: Scanned, at: { x: number; y: number }) {
		if (!ready) {
			waiting.push([scanned, at]);
			return;
		}
		const home = worldOf(scanned.species);
		if (home.id !== shown) {
			if (!settings.follow) {
				say(t.app.porthole.otherWorld(t.worlds[home.id].name));
				return;
			}
			// Its world opens, keeping the one on the screen for later, and the creature arrives once it's there.
			say(t.app.porthole.goingTo(t.worlds[home.id].name));
			change({ ...settings, world: home.id });
			waiting.push([scanned, at]);
			return;
		}
		if (scene && 'world' in scene) scene.add(scanned, at);
		else scene?.add(scanned as SeaDrawing, at);
		announcement = t.worlds[home.id].arrived[scanned.species] ?? '';
	}

	function change(next: Settings) {
		const before = settings;
		settings = next;
		if (next.world !== before.world) keptWorld = next.world;
		saveSettings({ ...next, world: keptWorld });
		// Turned off, the sounds already playing stop too, a storm's wind with the rest.
		// The sounds load with the world, so they're there already when there's anything to stop.
		if (before.sounds && !next.sounds)
			void import('#lib/media/sound.ts').then(({ silence }) => silence());
		if (scene) {
			scene.sound = next.sounds;
			scene.room = next.room;
			scene.together.sensitivity = next.together;
			if (next.size !== before.size) scene.sizeCreatures(SIZES[next.size]);
		}
		if (next.world !== before.world) void open(next.world);
	}
</script>

<svelte:head>
	<title>BubbleZoo</title>
	<meta name="description" content={t.description} />
	<meta name="theme-color" content="#06244f" />
</svelte:head>

<div
	class="fixed inset-0 sea overflow-hidden bg-linear-to-b from-[#3fa9d8] via-[#0d63a5] to-[#06244f]"
	style:background={sky}
>
	<div bind:this={host} class="absolute inset-0" role="img" aria-label={words.label}></div>

	{#if unsupported}
		<p
			class="absolute inset-x-6 top-1/2 mx-auto max-w-xl -translate-y-1/2 rounded-3xl bg-white/90 p-6 text-center text-lg font-semibold text-ink"
		>
			{t.app.world.unsupported}
		</p>
	{:else if !ready}
		<p
			class="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-4xl font-bold text-white/85"
		>
			{words.filling}
		</p>
	{/if}

	<p class="sr-only" aria-live="polite">{announcement}</p>

	{#if loaded}
		<Porthole
			bind:this={porthole}
			t={t.app.porthole}
			alive={words.alive}
			sounds={settings.sounds}
			camera={settings.camera}
			{notice}
			onscanned={comeIn}
			oncameras={(list, on) => {
				cameras = list;
				current = on;
			}}
		/>
	{/if}

	<div
		class="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-30 flex items-center gap-3"
	>
		<!-- When a grown-up turns them on: a world back or on with a touch, and a dot for each world, so anyone can
		     see how many there are and which one this is. -->
		{#if settings.arrows}
			<div
				role="group"
				aria-label={t.app.world.worlds}
				class="flex h-12 items-center rounded-full bg-black/25 text-white/85 ring-1 ring-white/20 backdrop-blur"
			>
				<button
					type="button"
					class="grid size-12 place-items-center rounded-full transition hover:bg-white/15 hover:text-white"
					aria-label={t.app.world.previous(t.worlds[along.previous].name)}
					onclick={() => change({ ...settings, world: along.previous })}
				>
					<Icon name="chevronLeft" class="size-7" />
				</button>
				<span class="flex gap-1.5 px-0.5" aria-hidden="true">
					{#each worlds as world (world.id)}
						<span
							class={world.id === here
								? 'size-2 rounded-full bg-white'
								: 'size-2 rounded-full bg-white/35'}
						></span>
					{/each}
				</span>
				<button
					type="button"
					class="grid size-12 place-items-center rounded-full transition hover:bg-white/15 hover:text-white"
					aria-label={t.app.world.next(t.worlds[along.next].name)}
					onclick={() => change({ ...settings, world: along.next })}
				>
					<Icon name="chevronRight" class="size-7" />
				</button>
			</div>
		{/if}
		<!-- For grown-ups, behind a sum: small and out of the way, high in a corner, far from the porthole. -->
		<button
			type="button"
			class="grid size-12 place-items-center rounded-full bg-black/25 text-white/80 ring-1 ring-white/20 backdrop-blur transition hover:bg-black/40 hover:text-white"
			aria-label={t.app.world.settings}
			onclick={() => (settingsOpen = true)}
		>
			<Icon name="settings" class="size-6" />
		</button>
	</div>
</div>

{#if settingsOpen}
	<SettingsDialog
		locale={data.locale}
		{settings}
		{cameras}
		{current}
		onchange={change}
		onphoto={() => porthole?.pickPhoto()}
		onclose={() => (settingsOpen = false)}
	/>
{/if}
