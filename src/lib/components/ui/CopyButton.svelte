<script lang="ts">
	import { Copy, Check, Icon } from '#lib/icons/index.ts';
	import { Button } from './button';

	type Props = {
		/** Text to copy to the clipboard. */
		value: string;
		/** Optional aria-label override; default 'Copy'. */
		label?: string;
		/** Size pass-through to Button. */
		size?: 'sm' | 'md';
		/** Say `label` next to the icon (a button on its own, not one inside a field's trough). */
		showLabel?: boolean;
		/** What a labelled button says after copying. */
		copiedLabel?: string;
	};

	let { value, label = 'Copy', size = 'sm', showLabel = false, copiedLabel }: Props = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | null = null;

	async function copy() {
		if (!navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(value);
			copied = true;
			if (timer) clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 2000);
		} catch {
			/* silent fail — value is still visible to the user */
		}
	}
</script>

{#if showLabel}
	<Button variant="secondary" {size} onclick={copy}>
		<Icon icon={copied ? Check : Copy} size="xs" />
		<span aria-live="polite">{copied ? (copiedLabel ?? label) : label}</span>
	</Button>
{:else}
	<Button variant="ghost" {size} aria-label={label} onclick={copy} class="!h-7 !w-7 !p-0">
		<Icon icon={copied ? Check : Copy} size="xs" />
	</Button>
{/if}
