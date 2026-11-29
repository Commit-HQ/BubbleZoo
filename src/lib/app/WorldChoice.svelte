<script lang="ts">
	import { messages, type Locale } from '#lib/i18n/index.ts';
	import { skyOf, worlds, type WorldId } from '#lib/worlds/index.ts';

	// The worlds as tiles in their sky's colours, for a grown-up to choose the one on the screen: radio buttons, so
	// a keyboard and a screen reader choose as a finger does. The dialog that holds them opens in the browser only,
	// so their colours are set through the CSSOM, which the CSP allows.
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
	<div class="mt-2 grid grid-cols-2 gap-2 min-[26rem]:grid-cols-3">
		{#each worlds as world (world.id)}
			{@const [top, bottom] = skyOf(world)}
			<label class="relative">
				<input
					type="radio"
					class="peer absolute inset-0 size-full cursor-pointer opacity-0"
					name="world"
					value={world.id}
					checked={value === world.id}
					onchange={() => onchange(world.id)}
				/>
				<span
					class="flex h-18 items-end rounded-2xl p-1.5 ring-1 ring-ink/10 transition peer-checked:ring-4 peer-checked:ring-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent forced-colors:peer-checked:outline-3"
					style:background="linear-gradient({top}, {bottom})"
				>
					<span
						class="rounded-full bg-ink/70 px-2.5 py-0.5 font-display text-sm leading-tight font-bold text-white"
					>
						{messages[locale].worlds[world.id].name}
					</span>
				</span>
			</label>
		{/each}
	</div>
	<p id="world-hint" class="mt-2 text-sm text-muted">{hint}</p>
</fieldset>
