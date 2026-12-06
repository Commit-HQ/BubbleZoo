<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, tick } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { locales, messages, type Locale } from '#lib/i18n/index.ts';
	import type { Camera } from '#lib/media/camera.ts';
	import { localizedPath, sheetsPath } from '#lib/paths.ts';
	import Choice from './Choice.svelte';
	import Gate from './Gate.svelte';
	import { ROOMS, SIZES, type Size } from '#lib/worlds/room.ts';
	import { SENSITIVITIES } from '#lib/worlds/together.ts';
	import type { Settings } from './settings.ts';
	import Switch from './Switch.svelte';
	import WorldChoice from './WorldChoice.svelte';
	import { inkButton, modal, softButton } from './ui.ts';

	// The settings, for grown-ups: the dialog first asks a sum (Gate.svelte), so a child at the board doesn't get
	// in. Every change counts at once, and the page keeps it on the device. The language is here too: choosing one
	// goes to the same screen in that language, with the settings still open, and the creatures stay. So does the
	// world on the screen; the one it replaces keeps its creatures for when it's back. Printing the sheets opens a
	// new tab, so the screen isn't left.
	let {
		locale,
		settings,
		cameras,
		current,
		onchange,
		onphoto,
		onclose
	}: {
		locale: Locale;
		settings: Settings;
		/** The device's cameras, and the one that's on. */
		cameras: Camera[];
		current: string | undefined;
		onchange: (settings: Settings) => void;
		/** Opens the picker for a photo of a sheet; it must be called from the tap. */
		onphoto: () => void;
		onclose: () => void;
	} = $props();
	const t = $derived(messages[locale].app);

	let dialog: HTMLDialogElement;
	let heading = $state<HTMLHeadingElement>();
	let open = $state(false);
	let fullscreen = $state(false);
	let canFullscreen = $state(false);

	async function pass() {
		open = true;
		await tick();
		heading?.focus();
	}

	function speak(language: Locale) {
		// The page stays where it is, with the focus on the language just chosen.
		void goto(localizedPath(page.url.pathname, language), { replace: true, reset: false });
	}

	function toggleFullscreen() {
		const request = fullscreen
			? document.exitFullscreen()
			: document.documentElement.requestFullscreen({ navigationUI: 'hide' });
		void request.catch(() => {});
	}

	function photo() {
		onphoto();
		dialog.close();
	}

	onMount(() => {
		canFullscreen = document.fullscreenEnabled;
		const follow = () => (fullscreen = Boolean(document.fullscreenElement));
		follow();
		document.addEventListener('fullscreenchange', follow);
		dialog.showModal();
		return () => document.removeEventListener('fullscreenchange', follow);
	});
</script>

<dialog
	bind:this={dialog}
	class="{modal} max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain"
	aria-labelledby="settings-title"
	{onclose}
>
	{#if !open}
		<Gate
			t={t.gate}
			copy={t.gate.settings.copy}
			open={t.gate.settings.open}
			titleId="settings-title"
			onpass={pass}
			oncancel={() => dialog.close()}
		/>
	{:else}
		<h2 id="settings-title" bind:this={heading} class="text-3xl outline-none" tabindex="-1">
			{t.settings.title}
		</h2>
		<div class="mt-5 grid gap-5 divide-y divide-ink/10 *:pb-5">
			<Choice
				name="language"
				legend={t.settings.language}
				options={locales.map((value) => ({ value, label: messages[value].languageName }))}
				value={locale}
				onchange={speak}
			/>
			<WorldChoice
				{locale}
				legend={t.settings.world.title}
				hint={t.settings.world.hint}
				value={settings.world}
				onchange={(world) => onchange({ ...settings, world })}
			/>
			<Switch
				title={t.settings.follow.title}
				hint={t.settings.follow.hint}
				checked={settings.follow}
				onchange={(follow) => onchange({ ...settings, follow })}
			/>
			<Switch
				title={t.settings.arrows.title}
				hint={t.settings.arrows.hint}
				checked={settings.arrows}
				onchange={(arrows) => onchange({ ...settings, arrows })}
			/>
			<div class="grid gap-5">
				<Choice
					name="room"
					legend={t.settings.room.title}
					hint={t.settings.room.hint}
					options={ROOMS.map((room) => ({ value: String(room), label: String(room) }))}
					value={String(settings.room)}
					onchange={(room) =>
						onchange({ ...settings, room: ROOMS.find((r) => String(r) === room) ?? settings.room })}
				/>
				<Choice
					name="size"
					legend={t.settings.size.title}
					hint={t.settings.size.hint}
					options={(Object.keys(SIZES) as Size[]).map((size) => ({
						value: size,
						label: t.settings.size[size]
					}))}
					value={settings.size}
					onchange={(size) => onchange({ ...settings, size })}
				/>
			</div>
			<Choice
				name="together"
				legend={t.settings.together.title}
				hint={t.settings.together.hint}
				options={SENSITIVITIES.map((value) => ({ value, label: t.settings.together[value] }))}
				value={settings.together}
				onchange={(together) => onchange({ ...settings, together })}
			/>
			<Switch
				title={t.settings.sounds.title}
				hint={t.settings.sounds.hint}
				checked={settings.sounds}
				onchange={(sounds) => onchange({ ...settings, sounds })}
			/>
			{#if cameras.length > 1}
				<label class="grid gap-2">
					<span class="font-display text-xl font-semibold">{t.settings.camera.title}</span>
					<select
						class="min-h-12 rounded-2xl bg-ink/5 px-3 font-semibold ring-1 ring-ink/15 focus-visible:ring-2 focus-visible:ring-accent"
						value={current}
						onchange={(event) => onchange({ ...settings, camera: event.currentTarget.value })}
					>
						{#each cameras as camera, i (camera.id)}
							<option value={camera.id}>{camera.label || t.settings.camera.unnamed(i + 1)}</option>
						{/each}
					</select>
					<span class="text-sm text-muted">{t.settings.camera.hint}</span>
				</label>
			{/if}
			{#if canFullscreen}
				<div class="grid gap-2">
					<h3 class="text-xl">{t.settings.fullscreen.title}</h3>
					<p class="text-sm text-muted">{t.settings.fullscreen.hint}</p>
					<button type="button" class="{softButton} justify-self-start" onclick={toggleFullscreen}>
						<Icon name={fullscreen ? 'minimize' : 'maximize'} />
						{fullscreen ? t.settings.fullscreen.leave : t.settings.fullscreen.enter}
					</button>
				</div>
			{/if}
			<div class="grid gap-2">
				<h3 class="text-xl">{t.settings.sheets.title}</h3>
				<p class="text-sm text-muted">{t.settings.sheets.hint}</p>
				<a
					class="{softButton} justify-self-start"
					href={`${sheetsPath(locale)}?world=${settings.world}`}
					target="_blank"
					rel="noopener"
				>
					<Icon name="printer" />{t.settings.sheets.open}
				</a>
			</div>
			<div class="grid gap-2">
				<h3 class="text-xl">{t.settings.photo.title}</h3>
				<p class="text-sm text-muted">{t.settings.photo.hint}</p>
				<button type="button" class="{softButton} justify-self-start" onclick={photo}>
					<Icon name="image" />{t.settings.photo.open}
				</button>
			</div>
		</div>
		<div class="flex justify-end">
			<button type="button" class={inkButton} onclick={() => dialog.close()}>
				{t.settings.done}
			</button>
		</div>
	{/if}
</dialog>
