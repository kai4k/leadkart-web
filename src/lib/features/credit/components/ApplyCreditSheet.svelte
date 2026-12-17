<script lang="ts">
	/**
	 * Set one credit (a supplier payment's money on account, an opening credit, a debit note with no bill; a customer's
	 * receipt, opening credit or overpaid invoice) against the bills of the same party. The bills are read once while the
	 * sheet is open, "Settle oldest first" fills them by Go's rule, the person edits the amounts and saves; the credit
	 * left stays with its source. Go decides: a bill that was paid meanwhile, or more than the credit holds, is refused
	 * on the line or in the banner, and nothing is written.
	 */
	import { untrack } from 'svelte';
	import { onField } from '#lib/api/on-field.ts';
	import { FormSheet } from '#lib/components/form/index.ts';
	import OpenBillsSettlement from '#lib/components/form/OpenBillsSettlement.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { toApplications } from '#lib/utils/applications.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { applyCreditMutation, openBillsQuery } from '../queries';
	import { applyCreditFormSchema, type ApplyCreditBody } from '../schemas';
	import { settlementRefusal } from '../refusal';
	import { CREDIT_SIDES } from '../sides';
	import { documentLabel } from '../view-models';
	import type { ApplyCreditSheetProps } from '../lazy';

	let {
		side: sideProp,
		open = $bindable(false),
		onOpenChange,
		party,
		source
	}: ApplyCreditSheetProps = $props();

	// a sheet of one side for its whole life: its queries and mutation are made once, for that side
	const side = untrack(() => sideProp);
	const apply = applyCreditMutation(side);
	useResetOnChange(() => open, apply);
	// one id per submit: a press sent again after a lost answer applies the credit once, a changed form is a new one
	const ids = createCommandIds();
	// the bills are read while the sheet is open, and never from a copy that aged
	const owing = openBillsQuery(side, () => (open ? party.id : ''));
	const schema = applyCreditFormSchema(() => source.availablePaise);
	const partyWord = CREDIT_SIDES[side].party;
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Apply credit"
	description={`${documentLabel(source.kind, source.number)} · ${party.name} · ${formatMoney(source.availablePaise)} to apply`}
	submitLabel="Apply"
	{schema}
	initial={() => ({ applications: [] })}
	onSubmit={async (v) => {
		const req: ApplyCreditBody = {
			party_id: party.id,
			source_kind: source.kind,
			source_id: source.id,
			applications: toApplications(v.applications)
		};
		try {
			await apply.mutateAsync({ req, commandId: ids.idFor(req) });
			ids.settled();
		} catch (e) {
			// Go names a refused line by its place in what was sent: said on the line of the form it came from
			throw onField(settlementRefusal(e, v.applications, 'applications'), {
				exceeds_credit: 'applications'
			});
		}
	}}
	formId="apply-credit-form"
	validateOn="blur"
	errorLines={{
		404: `That ${partyWord}, credit or bill was not found.`
	}}
>
	{#snippet fields(form)}
		<OpenBillsSettlement
			{owing}
			bind:lines={form.values.applications}
			amountPaise={source.availablePaise}
			name="applications"
			errors={form.errors}
			emptyText="Nothing is owing to set this credit against."
			leftLabel="Left to apply"
			amountLabel="Set against this bill"
		/>
	{/snippet}
</FormSheet>
