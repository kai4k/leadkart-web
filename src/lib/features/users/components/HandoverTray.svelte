<!-- src/lib/features/users/components/HandoverTray.svelte -->
<script lang="ts">
	import { Alert } from '#lib/components/ui/alert/index.ts';
	import { Button, StatusPill } from '#lib/components/ui/index.ts';
	import type { UserDto } from '../types';
	import { handoverRows, handoverSummaryLines, type NameOf } from '../view-models-handover';

	/**
	 * What became of a leaver's work (ADR 0077): per kind, how many records moved, to whom, and how many stayed;
	 * the requests cancelled and where the reports went. The page reads the member again while it runs. When a
	 * module never finished (needs attention), a caller who may deactivate is offered to send it again.
	 */
	type Props = {
		handover: NonNullable<UserDto['handover']>;
		/** Names for the receivers, as the page resolved them ('' until they land). */
		nameOf?: NameOf;
		/** Send the hand-over again; offered only while it needs attention. */
		onRetry?: () => void;
		retrying?: boolean;
	};
	let { handover, nameOf = () => '', onRetry, retrying = false }: Props = $props();

	const rows = $derived(handoverRows(handover, nameOf));
	const lines = $derived(handoverSummaryLines(handover, nameOf));
	const attention = $derived(handover.status === 'needs_attention');
</script>

<Alert
	variant="tray"
	tone={handover.status === 'needs_owner' || attention ? 'warning' : 'info'}
	title="Handover"
	data-testid="handover-tray"
>
	<ul class="m-0 flex list-none flex-col gap-1 p-0">
		{#each rows as row (row.kind)}
			<li class="flex items-center justify-between gap-2" data-testid="handover-row-{row.kind}">
				<span>{row.label}: {row.detail}</span>
				<StatusPill
					value={row.statusLabel}
					options={[{ value: row.statusLabel, label: row.statusLabel, variant: row.tone }]}
				/>
			</li>
		{/each}
		{#each lines as line (line)}
			<li>{line}</li>
		{/each}
	</ul>
	{#if attention && onRetry}
		<div class="flex items-center justify-between gap-2 pt-2">
			<span class="text-muted-foreground text-sm">
				It did not finish. Sending it again moves only what is still with them.
			</span>
			<Button
				size="sm"
				variant="secondary"
				disabled={retrying}
				onclick={onRetry}
				data-testid="handover-retry"
			>
				Send again
			</Button>
		</div>
	{/if}
</Alert>
