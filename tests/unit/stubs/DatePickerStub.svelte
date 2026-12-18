<!-- A plain text input in place of the date picker, whose typed-entry segments a test does not drive: same props, same wire value. -->
<script lang="ts">
	let {
		label,
		name,
		valueString = '',
		onValueStringChange,
		error
	}: {
		label: string;
		name?: string;
		valueString?: string;
		onValueStringChange?: (v: string) => void;
		error?: string;
	} = $props();
</script>

<input
	aria-label={label}
	{name}
	value={valueString}
	oninput={(e) => onValueStringChange?.(e.currentTarget.value)}
/>
{#if error}<p role="alert">{error}</p>{/if}
