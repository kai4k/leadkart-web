<script lang="ts">
	/**
	 * The company's free allowance to buy marketplace leads, on a page of its scope tree. The write names the company
	 * in the path and runs in the scope, so Go gets the operator's reason; the form keeps a second, for the allowance.
	 */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import {
		DatePicker,
		FormDialog,
		NumberInput,
		RadioGroup,
		RadioItem,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { setEntitlementMutation } from '../mutations';
	import { entitlementQuery } from '../queries';
	import { setEntitlementSchema } from '../schemas';
	import { entitlementBody, entitlementFacts, entitlementValues } from '../view-models';

	let { tenantId }: { tenantId: string } = $props();

	const entitlement = entitlementQuery(() => tenantId);
	const save = setEntitlementMutation(() => tenantId);
	let editing = $state(false);
</script>

<section class="stack" aria-labelledby="marketplace-title">
	<h2 id="marketplace-title" class="h5">Marketplace leads</h2>
	<QueryState query={entitlement} noun="the allowance">
		{#snippet children(current)}
			<div class="stack" data-testid="scope-allowance">
				{#if current}
					<DescriptionList items={entitlementFacts(current)} />
				{:else}
					<p class="body-sm text-muted-foreground">
						This company has no allowance yet, so it cannot get marketplace leads free.
					</p>
				{/if}
				<div>
					<Button onclick={() => (editing = true)}>Set allowance</Button>
				</div>
			</div>

			{#if editing}
				<FormDialog
					formId="allowance-form"
					open
					onOpenChange={(next) => {
						if (!next) editing = false;
					}}
					title="Set allowance"
					description="This replaces the current allowance. Leads already taken stay counted."
					submitLabel="Set allowance"
					schema={setEntitlementSchema}
					initial={() => entitlementValues(current)}
					onSubmit={async (values) => {
						await save.mutateAsync(entitlementBody(values));
					}}
				>
					{#snippet fields(form)}
						<RadioGroup
							label="How the company buys"
							name="mode"
							bind:value={form.values.mode}
							error={form.errors.mode}
						>
							<RadioItem value="complimentary" label="Free, under this allowance" />
							<RadioItem
								value="paid"
								label="Paid from its wallet"
								hint="It cannot buy until payments open."
							/>
						</RadioGroup>
						<RadioGroup
							label="Leads allowed"
							name="allowance"
							bind:value={form.values.allowance}
							error={form.errors.allowance}
						>
							<RadioItem value="limited" label="A set number" />
							<RadioItem value="unlimited" label="Unlimited" />
						</RadioGroup>
						{#if form.values.allowance === 'limited'}
							<NumberInput
								label="Number of leads"
								name="allowance_total"
								bind:value={form.values.allowance_total}
								min={1}
								error={form.errors.allowance_total}
								required
							/>
						{/if}
						<DatePicker
							label="Ends on"
							name="ends_on"
							bind:valueString={form.values.ends_on}
							hint="Leave empty for no end date."
							error={form.errors.ends_on}
						/>
						<NumberInput
							label="Daily cap"
							name="daily_cap"
							bind:value={form.values.daily_cap}
							min={1}
							hint="Most leads in one day. Leave empty for no cap."
							error={form.errors.daily_cap}
						/>
						<TextareaField
							label="Reason"
							name="reason"
							bind:value={form.values.reason}
							error={form.errors.reason}
							maxlength={500}
							required
						/>
					{/snippet}
				</FormDialog>
			{/if}
		{/snippet}
	</QueryState>
</section>
