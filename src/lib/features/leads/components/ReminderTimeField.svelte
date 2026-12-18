<script lang="ts">
	/** The one time field of a follow-up (add, bulk add, reschedule): the half hours of a working day, never free text. */
	import { Select } from '#lib/components/form/index.ts';
	import { REMINDER_TIMES } from '../view-models';

	type Props = { value: string; label?: string; error?: string };
	let { value = $bindable(''), label = 'Time', error }: Props = $props();
</script>

<Select {label} name="due_time" bind:value options={REMINDER_TIMES} required {error} />
