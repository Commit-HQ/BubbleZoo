<script lang="ts">
	import { onMount } from 'svelte';
	import Porthole from '#lib/app/Porthole.svelte';
	import SettingsDialog from '#lib/app/SettingsDialog.svelte';
	import { defaults, loadSettings, saveSettings, type Settings } from '#lib/app/settings.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import type { Camera } from '#lib/media/camera.ts';
	import type { Scanned } from '#lib/paper/scanner.ts';
	import type { Aquarium } from '#lib/sea/aquarium.ts';
	import type { PageProps } from './$types';

	// The sea, the app's home, on the whole screen of a smart board: the children's drawings swim in it, a touch
	// feeds them or plays with one, and the porthole in the corner catches the next coloured sheet. Everything
	// lives in this page, so it must not be left: the settings open over it, and the sheets open in a new tab.
	// three.js and the sea load after the first paint, which shows the words "Filling the sea…" on the sea's
	// colours.
	let { data }: PageProps = $props();
	const t = $derived(messages[data.locale]);

	let host = $state<HTMLDivElement>();
	let porthole = $state<ReturnType<typeof Porthole>>();
	let aquarium: Aquarium | undefined;
	let ready = $state(false);
	let unsupported = $state(false);
	let settingsOpen = $state(false);
	// The defaults while prerendering, then what this device kept.
	let settings = $state<Settings>({ ...defaults });
	let loaded = $state(false);
	let cameras = $state<Camera[]>([]);
	let current = $state<string>();
	let announcement = $state('');
	/** Sheets caught before the sea was ready, which swim in once it is. */
	const waiting: [Scanned, { x: number; y: number }][] = [];

	onMount(() => {
		settings = loadSettings();
		loaded = true;
		let left = false;
		void (async () => {
			try {
				const { Aquarium } = await import('#lib/sea/aquarium.ts');
				if (left || !host) return;
				const created = new Aquarium(host);
				aquarium = created;
				created.sound = settings.sounds;
				// For trying things in the browser's console during development (docs/development.md).
				if (import.meta.env.DEV) (window as unknown as { sea: Aquarium }).sea = created;
				await created.init();
				if (left) return;
				ready = true;
				for (const [scanned, at] of waiting.splice(0)) swimIn(scanned, at);
			} catch {
				// No WebGL, or a browser too old for the sea.
				unsupported = true;
			}
		})();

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
			left = true;
			aquarium?.dispose();
			aquarium = undefined;
			document.removeEventListener('visibilitychange', keepAwake);
			void lock?.release().catch(() => {});
		};
	});

	function swimIn(scanned: Scanned, at: { x: number; y: number }) {
		aquarium?.add(scanned, at);
		announcement = t.app.sea.arrived[scanned.species];
	}

	function scanned(drawing: Scanned, at: { x: number; y: number }) {
		if (ready) swimIn(drawing, at);
		else waiting.push([drawing, at]);
	}

	function change(next: Settings) {
		settings = next;
		saveSettings(next);
		if (aquarium) aquarium.sound = next.sounds;
	}
</script>

<svelte:head>
	<title>BubbleZoo</title>
	<meta name="description" content={t.description} />
	<meta name="theme-color" content="#06244f" />
</svelte:head>

<div
	class="fixed inset-0 sea overflow-hidden bg-linear-to-b from-[#3fa9d8] via-[#0d63a5] to-[#06244f]"
>
	<div bind:this={host} class="absolute inset-0" role="img" aria-label={t.app.sea.label}></div>

	{#if unsupported}
		<p
			class="absolute inset-x-6 top-1/2 mx-auto max-w-xl -translate-y-1/2 rounded-3xl bg-white/90 p-6 text-center text-lg font-semibold text-ink"
		>
			{t.app.sea.unsupported}
		</p>
	{:else if !ready}
		<p
			class="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-4xl font-bold text-white/85"
		>
			{t.app.sea.filling}
		</p>
	{/if}

	<p class="sr-only" aria-live="polite">{announcement}</p>

	{#if loaded}
		<Porthole
			bind:this={porthole}
			t={t.app.porthole}
			sounds={settings.sounds}
			camera={settings.camera}
			onscanned={scanned}
			oncameras={(list, on) => {
				cameras = list;
				current = on;
			}}
		/>
	{/if}

	<!-- For grown-ups, behind a sum: small and out of the way, high in a corner, far from the porthole. -->
	<button
		type="button"
		class="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-30 grid size-12 place-items-center rounded-full bg-black/25 text-white/80 ring-1 ring-white/20 backdrop-blur transition hover:bg-black/40 hover:text-white"
		aria-label={t.app.sea.settings}
		onclick={() => (settingsOpen = true)}
	>
		<Icon name="settings" class="size-6" />
	</button>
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
