<script lang="ts">
	import Icon, { type IconName } from './Icon.svelte';

	// An icon on a rounded tile, in the brand's gradient.
	let { icon }: { icon: IconName } = $props();
</script>

<span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand text-white">
	<Icon name={icon} class="size-6" />
</span>
