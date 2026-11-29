<script lang="ts">
	import dinosaurs from '#lib/assets/worlds/dinosaurs.webp';
	import forest from '#lib/assets/worlds/forest.webp';
	import sea from '#lib/assets/worlds/sea.webp';
	import space from '#lib/assets/worlds/space.webp';
	import wetland from '#lib/assets/worlds/wetland.webp';
	import winter from '#lib/assets/worlds/winter.webp';
	import Icon from '#lib/components/Icon.svelte';
	import { messages, type Locale } from '#lib/i18n/index.ts';
	import { worlds, type WorldId } from '#lib/worlds/index.ts';

	// The worlds as pictures of themselves, for a grown-up to choose the one on the screen: radio buttons, so a
	// keyboard and a screen reader choose as a finger does. Each picture is the world as it opens, with its sample
	// creatures (docs/development.md#the-worlds-pictures).
	const pictures: Record<WorldId, string> = { sea, winter, wetland, space, forest, dinosaurs };

	let {
		locale,
		legend,
		hint,
		value,
		onchange
	}: {
		locale: Locale;
		legend: string;
		hint: string;
		value: WorldId;
		onchange: (world: WorldId) => void;
	} = $props();
</script>

<fieldset class="min-w-0" aria-describedby="world-hint">
	<legend class="font-display text-xl font-semibold">{legend}</legend>
	<div class="mt-3 grid grid-cols-2 gap-3">
		{#each worlds as world (world.id)}
			<label class="group grid cursor-pointer content-start gap-1.5">
				<input
					type="radio"
					class="peer sr-only"
					name="world"
					value={world.id}
					checked={value === world.id}
					onchange={() => onchange(world.id)}
				/>
				<span
					class="relative overflow-hidden rounded-2xl ring-1 ring-ink/10 transition peer-checked:ring-4 peer-checked:ring-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent forced-colors:peer-checked:outline-3"
				>
					<img
						src={pictures[world.id]}
						alt=""
						width="480"
						height="270"
						class="aspect-video w-full object-cover transition duration-300 group-hover:scale-105"
					/>
					<span
						class="absolute top-2 right-2 hidden size-7 place-items-center rounded-full bg-ink text-white shadow-md group-has-checked:grid"
					>
						<Icon name="check" class="size-4" />
					</span>
				</span>
				<span class="px-1 font-display leading-tight font-bold">
					{messages[locale].worlds[world.id].name}
				</span>
			</label>
		{/each}
	</div>
	<p id="world-hint" class="mt-3 text-sm text-muted">{hint}</p>
</fieldset>
