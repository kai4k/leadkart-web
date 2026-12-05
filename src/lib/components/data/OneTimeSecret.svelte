<script lang="ts">
	/**
	 * OneTimeSecret: a credential the server answers ONCE (a reset's temporary password, a new company's seed admin
	 * password) and nobody can read again. A tray says how to hand it over, the value sits in a trough with a copy
	 * button, and the whole block is a live `status` region so a screen reader announces it when it replaces the form
	 * that asked (the focused button is gone by then). The caller owns the lifetime: the form surface drops the value on
	 * close and on open, and it is never put into the query cache, a URL, a toast or web storage.
	 */
	import type { Snippet } from 'svelte';
	import { Alert } from '#lib/components/ui/index.ts';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';

	type Props = {
		/** the secret, shown once */
		value: string;
		/** the copy button's accessible name (`Copy temporary password`) */
		copyLabel: string;
		/** a visible name above the value, when the surrounding text does not give one */
		label?: string;
		testId?: string;
		/** how to hand it over and how long it lasts: the tray's text */
		children: Snippet;
	};
	let { value, copyLabel, label, testId, children }: Props = $props();
</script>

<div class="stack stack-relaxed" role="status">
	<Alert variant="tray" tone="neutral">{@render children()}</Alert>
	<div class="stack stack-tight">
		{#if label}<span class="caption text-muted-foreground">{label}</span>{/if}
		<div class="cluster material-trough rounded-md px-3 py-2">
			<code class="body-lg font-mono break-all select-all" data-testid={testId}>{value}</code>
			<CopyButton {value} label={copyLabel} />
		</div>
	</div>
</div>
