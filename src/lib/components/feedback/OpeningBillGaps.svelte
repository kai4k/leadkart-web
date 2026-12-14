<script lang="ts">
	/**
	 * OpeningBillGaps: what an import left out of an opening bill (lane OA, BFF 5ab), a customer's opening receivable
	 * or a supplier's opening payable, in the record's tray, with its one fill: a bill landed without its number takes
	 * one, once, from whoever may (`fill`; absent, the tray only names the gap). The fill mutation's observer is
	 * detached whenever the dialog opens or closes, so a late failure reaches the toast, not a closed dialog.
	 */
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/index.ts';
	import BillNumberDialog from '#lib/components/form/BillNumberDialog.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import MissingFieldsTray from './MissingFieldsTray.svelte';
	import type { MissingGap } from './missing-field-copy.ts';

	type Props = {
		kind: 'opening_receivable' | 'opening_payable';
		gaps: readonly MissingGap[];
		/** whose bill it is: the customer or the supplier */
		party: string;
		/** the fill, for a caller who may add the number: `send` runs the mutation, `reset` detaches its observer */
		fill?: { send: (billNumber: string) => Promise<unknown>; reset: () => void };
	};
	let { kind, gaps, party, fill }: Props = $props();

	let numbering = $state(false);
	useResetOnChange(() => numbering, { reset: () => fill?.reset() });
	const numberless = $derived(gaps.some((g) => g.field === 'bill_number'));
</script>

<MissingFieldsTray {kind} {gaps} children={fill && numberless ? addNumber : undefined} />

{#snippet addNumber()}
	<Button variant="secondary" size="sm" onclick={() => (numbering = true)}>
		{$_('form.billNumber.title')}
	</Button>
{/snippet}

{#if fill}
	<BillNumberDialog
		open={numbering}
		onOpenChange={(o) => (numbering = o)}
		{party}
		onSubmit={fill.send}
	/>
{/if}
