<!-- A plain text input in place of the customer picker: typing a value is picking that option. -->
<script lang="ts">
	let {
		label,
		value = '',
		onValueChange,
		error
	}: {
		label: string;
		value?: string;
		onValueChange?: (v: string) => void;
		error?: string;
	} = $props();
</script>

<input aria-label={label} {value} oninput={(e) => onValueChange?.(e.currentTarget.value)} />
{#if error}<p role="alert">{error}</p>{/if}
