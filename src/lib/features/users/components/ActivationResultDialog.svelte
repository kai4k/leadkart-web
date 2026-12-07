<script lang="ts">
	/**
	 * What an activation did (ADR 0079), shown once: each member brought back with their temporary password (a copy
	 * button beside it) or the note that they keep the sign-in they have, a download of the same list, and each
	 * member Go left as they were, with why. A call that failed is said above the rows the earlier calls activated.
	 *
	 * The passwords are the activation's own (`createActivation`), never the query cache, a URL, storage or a toast.
	 * The dialog is open while the activation holds a result; closing it, however it closes, clears that result.
	 * A click outside does not close it: the passwords cannot be shown again.
	 */
	import { Alert, Button, Dialog } from '#lib/components/ui/index.ts';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import TransferResult from '#lib/components/data/TransferResult.svelte';
	import { describeError } from '#lib/api/errors.ts';
	import { Download, Icon } from '#lib/icons/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { fromDateOnly } from '#lib/utils/date-only.ts';
	import { saveFile } from '#lib/utils/save-file.ts';
	import type { Activation } from '../activation.svelte.ts';
	import {
		activationCsv,
		activationFileName,
		activationRows,
		activationSummary,
		activationTitle,
		KEEPS_SIGN_IN,
		type ActivatedRow
	} from '../view-models-activation';

	type Props = {
		activation: Activation;
		/** A skipped member's name as the caller already holds it, where Go sent none; else "A member". */
		nameOf?: (membershipId: string) => string | undefined;
		/**
		 * Where focus goes when the result closes: its opener is gone by then (the sheet closed first, or the
		 * member's Activate went with the activation), so the caller names a place (`focusOnClose`).
		 */
		onCloseAutoFocus?: (event: Event) => void;
	};
	let { activation, nameOf = () => undefined, onCloseAutoFocus }: Props = $props();

	const rows = $derived(activationRows(activation.activated));
	const issued = $derived(rows.some((r) => r.temporaryPassword));
	const summary = $derived(
		activationSummary(
			{
				activated: rows.length,
				skipped: activation.skipped,
				notAllowed: activation.notAllowed,
				remaining: activation.remaining
			},
			nameOf
		)
	);

	const columns: DataTableColumn<ActivatedRow>[] = [
		{ id: 'name', header: 'Name', accessor: (r) => r.name, primary: true },
		{ id: 'email', header: 'Email', accessor: (r) => r.email },
		{ id: 'password', header: 'Temporary password', cell: passwordCell }
	];

	function download() {
		const today = fromDateOnly(businessDay(new Date()));
		if (!today) return;
		saveFile(
			new Blob([activationCsv(rows)], { type: 'text/csv;charset=utf-8' }),
			activationFileName(today)
		);
	}
</script>

{#snippet passwordCell(row: ActivatedRow)}
	{#if row.temporaryPassword}
		<span class="cluster gap-1">
			<code class="font-mono break-all select-all" data-testid="temporary-password">
				{row.temporaryPassword}
			</code>
			<CopyButton value={row.temporaryPassword} label={`Copy ${row.name}'s temporary password`} />
		</span>
	{:else}
		<span class="text-muted-foreground" data-testid="keeps-sign-in">{KEEPS_SIGN_IN}</span>
	{/if}
{/snippet}

<Dialog.Root
	bind:open={
		() => activation.done,
		(next) => {
			if (!next) activation.clear();
		}
	}
>
	<Dialog.Content
		size="lg"
		title={activationTitle(rows.length)}
		interactOutsideBehavior="ignore"
		{onCloseAutoFocus}
	>
		<Dialog.Body>
			<div class="stack stack-relaxed">
				{#if activation.error}
					<Alert variant="destructive">{describeError(activation.error)}</Alert>
				{/if}
				{#if issued}
					<Alert variant="tray" tone="warning">
						You will not see these passwords again. Download or copy them now, then hand each one
						over by phone or chat. Everyone sets their own password at first sign-in.
					</Alert>
				{/if}
				{#if rows.length > 0}
					<DataTable
						{columns}
						data={rows}
						getRowId={(r) => r.membershipId}
						noun="members"
						caption="Members activated"
					/>
					<div class="cluster">
						<Button variant="secondary" onclick={download}>
							<Icon icon={Download} size="sm" /> Download list
						</Button>
					</div>
				{/if}
				<TransferResult {summary} onDone={() => activation.clear()} />
			</div>
		</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
