<script lang="ts">
	import { onMount } from 'svelte';
	import ActionLink from '#lib/components/ActionLink.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import LanguageSwitch from '#lib/components/LanguageSwitch.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import { pageSvg } from '#lib/paper/sheet.ts';
	import { appPath } from '#lib/paths.ts';
	import { siteHost } from '#lib/project.ts';
	import { allSpecies, isWorld, worlds, type WorldId } from '#lib/worlds/index.ts';
	import { speciesName } from '#lib/worlds/words.ts';
	import { page } from '$app/state';
	import { inkButton } from '#lib/app/ui.ts';
	import type { PageProps } from './$types';

	// The colouring sheets, for a grown-up to print: each species on an A4 sheet of its own, lying, with the
	// camera's markers in its corners, in the page's language. A grown-up chooses one world or more, starting with
	// the one the settings opened this page for (?world=), or the sea, and how many of each sheet; the chosen
	// worlds' sheets print together, a world after another. The settings open this page in a new tab, so the
	// creatures on the screen stay.
	let { data }: PageProps = $props();
	const t = $derived(messages[data.locale]);

	let chosen = $state<WorldId[]>(['sea']);
	// In the order of the worlds, whichever order they were chosen in.
	const shown = $derived(worlds.filter((w) => chosen.includes(w.id)));
	const everyWorld = $derived(shown.length === worlds.length);
	let copies = $state<Record<string, number>>(Object.fromEntries(allSpecies.map((s) => [s.id, 1])));
	const total = $derived(
		shown.reduce((sum, w) => sum + w.species.reduce((n, s) => n + copies[s.id], 0), 0)
	);
	const svgs = $derived(
		Object.fromEntries(
			shown.flatMap((w) =>
				w.species.map((s) => [
					s.id,
					pageSvg(s, {
						title: speciesName(data.locale, s.id),
						name: t.app.sheets.name,
						steps: [...t.app.sheets.steps, t.worlds[w.id].alive],
						footer: `BubbleZoo · ${siteHost()}`
					})
				])
			)
		)
	);
	const pages = $derived(
		shown.flatMap((w) => w.species.flatMap((s) => Array.from({ length: copies[s.id] }, () => s.id)))
	);

	function toggle(id: WorldId) {
		chosen = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];
	}
	function toggleAll() {
		chosen = everyWorld ? [] : worlds.map((w) => w.id);
	}

	const chip =
		'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-display text-lg font-semibold ring-1 ring-ink/15 aria-pressed:bg-ink aria-pressed:text-white';

	// The printed sheets exist only in the browser, where the number of each can change.
	let mounted = $state(false);
	onMount(() => {
		const asked = page.url.searchParams.get('world');
		if (isWorld(asked)) chosen = [asked];
		mounted = true;
	});
</script>

<svelte:head>
	<title>BubbleZoo · {t.app.sheets.title}</title>
	<meta name="description" content={t.app.sheets.intro} />
	<meta name="theme-color" content="#fffaf3" />
</svelte:head>

<div class="mx-auto max-w-7xl px-4 pb-20 sm:px-8 lg:px-10 print:hidden">
	<SiteHeader href={appPath(data.locale)} label={t.home}>
		<div class="flex items-center gap-2">
			<LanguageSwitch locale={data.locale} />
			<div class="hidden sm:block">
				<ActionLink href={appPath(data.locale)} label={t.nav.open} icon="fish" size="small" />
			</div>
		</div>
	</SiteHeader>

	<main id="main" class="pt-8 lg:pt-12">
		<p class="text-sm font-bold tracking-wide text-muted uppercase">{t.app.sheets.eyebrow}</p>
		<h1 class="mt-1 text-brand text-5xl sm:text-6xl">{t.app.sheets.title}</h1>
		<p class="mt-4 max-w-3xl text-lg text-muted">{t.app.sheets.intro}</p>
		<p class="mt-3 max-w-3xl text-lg text-muted">{t.app.sheets.show}</p>
		<div class="mt-6 flex flex-wrap items-center gap-3">
			<button type="button" class={inkButton} disabled={total === 0} onclick={() => print()}>
				<Icon name="printer" />{t.app.sheets.print(total)}
			</button>
		</div>

		<!-- Which worlds' sheets: any number pressed at once, or all of them. -->
		<p class="mt-8 text-lg text-muted">{t.app.sheets.choose}</p>
		<div class="mt-3 flex flex-wrap gap-2" role="group" aria-label={t.app.sheets.worlds}>
			<button type="button" class={chip} aria-pressed={everyWorld} onclick={toggleAll}>
				{#if everyWorld}<Icon name="check" />{/if}{t.app.sheets.all}
			</button>
			{#each worlds as option (option.id)}
				<button
					type="button"
					class={chip}
					aria-pressed={chosen.includes(option.id)}
					onclick={() => toggle(option.id)}
				>
					{#if chosen.includes(option.id)}<Icon name="check" />{/if}{t.worlds[option.id].name}
				</button>
			{/each}
		</div>

		{#each shown as w (w.id)}
			<section class="mt-10" aria-labelledby={`world-${w.id}`}>
				<h2 id={`world-${w.id}`} class="text-brand text-3xl sm:text-4xl">{t.worlds[w.id].name}</h2>
				<ul class="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
					{#each w.species as s (s.id)}
						<li class="rounded-3xl glass p-3">
							<div
								class="overflow-hidden rounded-2xl bg-white shadow-sm [&>svg]:h-auto [&>svg]:w-full"
							>
								<!-- The app's own drawing, with words from its copy, escaped (sheet.ts). -->
								{@html svgs[s.id]}
							</div>
							<div class="mt-3 flex items-center justify-between gap-3 px-1">
								<h3 class="text-2xl">{speciesName(data.locale, s.id)}</h3>
								<div class="flex items-center gap-1">
									<button
										type="button"
										class="grid size-11 place-items-center rounded-full bg-white ring-1 ring-ink/15 disabled:opacity-40"
										aria-label={t.app.sheets.fewer(speciesName(data.locale, s.id))}
										disabled={copies[s.id] === 0}
										onclick={() => (copies[s.id] = Math.max(0, copies[s.id] - 1))}
									>
										<Icon name="minus" />
									</button>
									<output
										class="w-8 text-center text-lg font-semibold tabular-nums"
										aria-live="polite"
									>
										{copies[s.id]}
									</output>
									<button
										type="button"
										class="grid size-11 place-items-center rounded-full bg-white ring-1 ring-ink/15 disabled:opacity-40"
										aria-label={t.app.sheets.more(speciesName(data.locale, s.id))}
										disabled={copies[s.id] === 30}
										onclick={() => (copies[s.id] = Math.min(30, copies[s.id] + 1))}
									>
										<Icon name="plus" />
									</button>
								</div>
							</div>
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<p class="mt-10 text-lg font-semibold">{t.app.sheets.none}</p>
		{/each}
	</main>
</div>

{#if mounted}
	<div class="hidden print:block">
		{#each pages as id, i (i)}
			<div class="sheet">
				{@html svgs[id]}
			</div>
		{/each}
	</div>
{/if}

<style>
	/* Each sheet is a whole A4 page, lying, to the edge: the sheet's own drawing has its margins. */
	@page {
		size: A4 landscape;
		margin: 0;
	}
	.sheet {
		width: 297mm;
		height: 210mm;
		overflow: hidden;
	}
	.sheet:not(:first-child) {
		break-before: page;
	}
	.sheet :global(svg) {
		display: block;
		width: 297mm;
		height: 210mm;
	}
	@media print {
		:global(html),
		:global(body) {
			background: #fff;
		}
		/* The page's soft colours behind the glass aren't printed. */
		:global(body)::before {
			display: none;
		}
	}
</style>
