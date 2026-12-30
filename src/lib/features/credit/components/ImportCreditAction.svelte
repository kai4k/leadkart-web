<script lang="ts">
	/**
	 * "Apply oldest first for every party": the way from an import's result to its credits. It asks Go what applying would
	 * do (nothing is written) and draws nothing while that is loading, empty, refused or the person may not read and
	 * record payments of this side; otherwise a button that opens the sheet. The sheet stays mounted once opened, so a
	 * finished run's summary is not lost when the credits it applied stop being proposed.
	 */
	import { untrack } from 'svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import type { ImportCreditActionProps } from '../lazy';
	import { importCreditPreviewQuery } from '../queries';
	import { CREDIT_SIDES } from '../credit-sides';

	let { side: sideProp, importId, named = false }: ImportCreditActionProps = $props();
	const loadImportCreditSheet = () => import('./ImportCreditSheet.svelte');
	const side = untrack(() => sideProp);

	// the side's own gate: Go refuses the read and the confirm without it
	const may = $derived(
		side === 'customer'
			? session.canAny(P.ordersPaymentsRead) && session.canAny(P.ordersPaymentsRecord)
			: session.canAny(P.purchasePaymentsRead) && session.canAny(P.purchasePaymentsRecord)
	);
	let busy = $state(false);
	const preview = importCreditPreviewQuery(
		side,
		() => importId,
		() => may && !busy
	);
	const sheet = createDialogState();
	let opened = $state(false);
	const offered = $derived((preview.data?.parties.length ?? 0) > 0);
	const label = $derived(
		named
			? `${CREDIT_SIDES[side].party === 'customer' ? 'Customers' : 'Suppliers'}: Apply oldest first for every party`
			: 'Apply oldest first for every party'
	);
</script>

{#if offered || opened}
	<Button
		variant="secondary"
		onclick={() => {
			opened = true;
			sheet.show();
		}}
	>
		{label}
	</Button>
{/if}
{#if opened}
	<LazyComponent
		load={loadImportCreditSheet}
		onerror={() => {
			opened = false;
			sheet.close();
		}}
		props={{
			side,
			importId,
			open: sheet.open,
			onOpenChange: sheet.onOpenChange,
			preview,
			onBusy: (b: boolean) => (busy = b)
		}}
	/>
{/if}
