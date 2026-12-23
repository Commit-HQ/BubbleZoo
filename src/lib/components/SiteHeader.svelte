<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import { messages, type Locale } from '#lib/i18n/index.ts';
	import { appPath } from '#lib/paths.ts';
	import Icon from './Icon.svelte';
	import LanguageSwitch from './LanguageSwitch.svelte';

	// The sticky header of every page: the logo leading into the app, then the languages and the way in by its name.
	// An error's page has it `bare`, as its address may be one that no language has.
	let { locale, bare = false }: { locale: Locale; bare?: boolean } = $props();
	const t = $derived(messages[locale]);
	const app = $derived(appPath(locale));
</script>

<header
	class="sticky top-3 z-10 my-3 flex min-h-14 items-center justify-between gap-3 rounded-full frosted py-1.5 pr-1.5 pl-3"
>
	<a
		class="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight"
		href={app}
		aria-label={bare ? undefined : t.home}
	>
		<img src={favicon} alt="" width="36" height="36" />
		<!-- Enlarged text on a phone narrows the page below 22rem; the logo then stands for the name. -->
		<span class="whitespace-nowrap max-[22rem]:sr-only">BubbleZoo</span>
	</a>
	{#if !bare}
		<div class="flex items-center gap-2">
			<LanguageSwitch {locale} />
			<a
				class="hidden min-h-11 items-center gap-2 rounded-full bg-ink py-1.5 pr-1.5 pl-4 font-display font-semibold text-white shadow-xl shadow-ink/25 hover:-translate-y-0.5 motion-safe:transition-transform sm:inline-flex"
				href={app}
			>
				{t.nav.open}
				<span class="grid size-8 shrink-0 place-items-center rounded-full bg-coral text-white">
					<Icon name="fish" class="size-4" />
				</span>
			</a>
		</div>
	{/if}
</header>
