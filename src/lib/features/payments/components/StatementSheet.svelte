<script lang="ts">
	/**
	 * A customer's statement of account: what they owe and why, over a range of days, with the running balance, and
	 * the same range printed or shared as Go's document. The customer is page state, never part of the address.
	 */
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { DateRangePicker } from '#lib/components/form/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Sheet } from '#lib/components/ui/index.ts';
	import { ApiError } from '#lib/api/api-errors.ts';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { statementQuery } from '../queries';
	import {
		drCr,
		financialYearToDate,
		openBillRows,
		periodError,
		statementRows
	} from '../statement';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		customerLeadId: string;
		customerName: string;
		recipientPhone?: string | null;
	};

	let { open, onOpenChange, customerLeadId, customerName, recipientPhone }: Props = $props();

	let range = $state(financialYearToDate(businessDay(new Date())));
	const complete = $derived(Boolean(range.start && range.end));
	const error = $derived(complete ? periodError(range.start, range.end) : null);
	const statement = statementQuery(
		() => customerLeadId,
		() => (open && complete && !error ? { from: range.start, to: range.end } : null)
	);
	const tooLong = $derived(
		statement.error instanceof ApiError && statement.error.code === 'statement_too_long'
	);
</script>

<Sheet.Root {open} {onOpenChange}>
	<Sheet.Content size="lg">
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>Statement of {customerName}</Sheet.Title>
			<Sheet.Description>What they owe and why.</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body>
			<div class="stack">
				<DateRangePicker
					label="Period"
					presets={['this-month', 'last-month', 'this-fy', 'last-fy']}
					bind:valueString={range}
					{error}
				/>
				{#if !complete || error}
					<p class="text-muted-foreground text-body">Choose the period of the statement.</p>
				{:else if tooLong}
					<p class="text-body" role="alert">
						Too much to list on one statement. Choose a shorter range; if that does not help, this
						customer has too many unpaid bills to list.
					</p>
				{:else}
					<QueryState query={statement} noun="statement">
						{#snippet children(s)}
							<div class="stack" data-testid="statement">
								<LazyComponent
									load={loadDocumentActions}
									props={{
										source: {
											kind: 'customer-statement' as const,
											id: customerLeadId,
											period: { from: s.from, to: s.to }
										},
										title: 'Statement of account',
										number: `SOA-${s.to.replaceAll('-', '')}`,
										recipientPhone,
										canShare: true
									}}
								/>
								<LinesTable
									heading="Entries"
									hideHeading
									testId="statement-entries"
									columns={[
										{ label: 'Date' },
										{ label: 'Document' },
										{ label: 'Debit', figure: true },
										{ label: 'Credit', figure: true },
										{ label: 'Balance', figure: true }
									]}
									rows={statementRows(s)}
									footer={[
										{
											label: 'Closing balance',
											value: drCr(s.closing_balance_paise),
											strong: true
										}
									]}
								/>
								{#if s.open_bills.length}
									<LinesTable
										heading="Unpaid bills"
										testId="statement-open-bills"
										columns={[
											{ label: 'Bill' },
											{ label: 'Due' },
											{ label: 'Overdue' },
											{ label: 'Outstanding', figure: true }
										]}
										rows={openBillRows(s)}
									/>
								{/if}
							</div>
						{/snippet}
					</QueryState>
				{/if}
			</div>
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>
