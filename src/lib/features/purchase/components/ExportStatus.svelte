<script lang="ts">
	/**
	 * A file asked for and made by a job (ADR 0094): accepted while Go works on it, then the download, or why there is
	 * none. Go says no reason for a failure, so the line names the one a person can fix (the company GSTIN, ITC-04).
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { createDownload } from '#lib/hooks/index.ts';
	import { formatDateTime, plural } from '#lib/utils/format.ts';
	import { downloadExport, exportQuery } from '../queries';

	let { id }: { id: string } = $props();

	const job = exportQuery(() => id);
	const file = createDownload();
</script>

<div role="status" data-testid="export-status">
	<QueryState query={job} noun="export">
		{#snippet children(e)}
			<div class="stack stack-tight">
				{#if e.status === 'failed'}
					<Alert variant="tray" tone="danger">
						The file could not be made. Check that the company GSTIN is filled in under Company
						settings, then ask again.
					</Alert>
				{:else if e.status === 'ready'}
					<p class="text-sm">
						{e.file_name} is ready ({plural(e.rows, 'row', 'rows')}).
						{#if e.expires_at}It is kept until {formatDateTime(e.expires_at)}.{/if}
					</p>
					<div>
						<Button
							variant="secondary"
							loading={file.busy !== null}
							focusableWhileLoading
							onclick={() =>
								file.start(id, (signal) => downloadExport(id, signal), e.file_name ?? 'itc-04.csv')}
						>
							Download file
						</Button>
					</div>
				{:else}
					<p class="text-sm">
						Your request was accepted and the file is being made. You will also be notified when it
						is ready.
					</p>
					<div>
						<Button variant="ghost" onclick={() => job.refetch()}>Check again</Button>
					</div>
				{/if}
			</div>
		{/snippet}
	</QueryState>
</div>
