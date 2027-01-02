<script lang="ts">
	/** Rates of a list that has not started: typed or pasted rows. Go writes all of them or none. */
	import { ValidationError } from '#lib/api/api-errors.ts';
	import { FormSheet, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { setPriceListItemsMutation } from '../queries';
	import { ratesFormSchema, type PriceListDetail } from '../schemas';
	import { parseRateLines } from '../rate-lines';

	type Props = {
		priceList: PriceListDetail;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { priceList, open = $bindable(false), onOpenChange }: Props = $props();

	const save = setPriceListItemsMutation();
	useResetOnChange(() => open, save);

	const ROW_ERRORS: Record<string, string> = {
		product_not_found: 'no product has this SKU',
		duplicate_product: 'is there twice',
		invalid_rate: 'the rate is not valid'
	};
	let refused = $state<string[]>([]);

	async function onSubmit({ rates }: { rates: string }) {
		const { items } = parseRateLines(rates);
		refused = [];
		try {
			await save.mutateAsync({
				id: priceList.id,
				req: { items, expected_version: priceList.version }
			});
		} catch (e) {
			if (e instanceof ValidationError) {
				refused = Object.entries(e.fields).flatMap(([field, code]) => {
					const row = /^items\[(\d+)\]/.exec(field)?.[1];
					return row === undefined
						? []
						: [`${items[Number(row)].sku}: ${ROW_ERRORS[code] ?? code}`];
				});
			}
			throw e;
		}
	}
</script>

<FormSheet
	bind:open
	onOpenChange={(o) => {
		if (!o) refused = [];
		onOpenChange(o);
	}}
	title="Set rates"
	description="Rows you leave out keep their rate. A rate of 0 takes the product off the list."
	submitLabel="Save rates"
	schema={ratesFormSchema}
	initial={() => ({ rates: '' })}
	{onSubmit}
	says={() => refused.length > 0}
	formId="price-list-rates-form"
	errorLines={{
		409: 'The list was changed or has started. Close and open it again.'
	}}
>
	{#snippet fields(form)}
		<TextareaField
			label="One product per line: SKU, rate in ₹"
			name="rates"
			required
			rows={12}
			hint="Two columns copied from a spreadsheet can be pasted here."
			bind:value={form.values.rates}
			error={form.errors.rates}
		/>
		{#if refused.length}
			<div role="alert" class="text-danger text-sm">
				<p>Nothing was saved.</p>
				<ul>
					{#each refused as line, i (i)}<li>{line}</li>{/each}
				</ul>
			</div>
		{/if}
	{/snippet}
</FormSheet>
