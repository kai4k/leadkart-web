<!-- src/lib/features/users/components/HandoverTray.svelte -->
<script lang="ts">
	import { Alert } from '#lib/components/ui/alert/index.ts';
	import { StatusPill } from '#lib/components/ui/index.ts';
	import type { UserDto } from '../types';
	import { handoverRows } from '../view-models-handover';

	/**
	 * What became of a leaver's work (ADR 0077): per kind, how many records moved and how many stayed. The
	 * member's detail is read again while it is running, so the rows settle on their own.
	 */
	let { handover }: { handover: NonNullable<UserDto['handover']> } = $props();

	const rows = $derived(handoverRows(handover));
	const lines = $derived([
		handover.requests_cancelled > 0
			? `${handover.requests_cancelled} permission request${handover.requests_cancelled === 1 ? '' : 's'} cancelled, requester left`
			: null,
		handover.reports.moved > 0 || handover.reports.skipped > 0
			? `${handover.reports.moved} report${handover.reports.moved === 1 ? '' : 's'} moved${handover.reports.skipped > 0 ? `, ${handover.reports.skipped} could not move` : ''}`
			: null
	]);
</script>

<Alert
	variant="tray"
	tone={handover.status === 'needs_owner' ? 'warning' : 'info'}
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
			{#if line}<li>{line}</li>{/if}
		{/each}
	</ul>
</Alert>
