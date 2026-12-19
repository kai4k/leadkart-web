<script lang="ts">
	/** The one time field of a follow-up or a callback: the half hours of a working day, never free text. */
	import { TIME_SLOTS } from '#lib/utils/business-time.ts';
	import Select from './Select.svelte';

	type Props = { value: string; name?: string; label?: string; error?: string };
	let { value = $bindable(''), name = 'due_time', label = 'Time', error }: Props = $props();
</script>

<Select {label} {name} bind:value options={TIME_SLOTS} required {error} />
