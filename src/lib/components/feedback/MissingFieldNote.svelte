<script lang="ts" module>
	import { MissingFieldError, type MissingField } from '#lib/api/errors.ts';

	/** A form that shows this note says the refusal here: no banner and no field line beside it (`FormSheet` `says`). */
	export const saidByNote = (err: unknown): boolean => err instanceof MissingFieldError;
</script>

<script lang="ts">
	/**
	 * MissingFieldNote: what an action stopped by a missing field says (422 `missing_field`): "Add an HSN to NEMOCIN
	 * 500 INJ to invoice it", and the way to the record where it is filled, for a caller who may open it (`caps`, the
	 * caller's capabilities, against the app or the company settings route). The company profile is the caller's own
	 * company's page (an operator inside a company, or a member without the profile, is told who can fill it). A batch
	 * has no page of its own: the sentence names it. It is the refusal's one message (`role="alert"`): a form that shows
	 * it passes `says={saidByNote}`, so no generic banner or field line repeats it. Imported by its file: the apps whose
	 * writes Go may refuse so.
	 */
	import type { Caps } from '#lib/config/nav.ts';
	import { describeMissing } from './missing-field-copy.ts';
	import { KIND_PLACE, mayOpen, recordHref } from './missing-field-links.ts';

	type Props = { missing: MissingField; caps: Caps; inTenantContext: boolean };
	let { missing, caps, inTenantContext }: Props = $props();

	const LABEL: Readonly<Record<MissingField['kind'], string>> = {
		product: 'Open the medicine',
		batch: '',
		customer: 'Open the lead',
		supplier: 'Open the supplier',
		company: 'Open the company profile'
	};

	// a batch has no page of its own (no href): the sentence names it
	const href = $derived(recordHref(missing));
	const opens = $derived(Boolean(href) && mayOpen(KIND_PLACE[missing.kind], caps, inTenantContext));
</script>

<p class="body-sm" role="alert" data-testid="missing-field">
	{describeMissing(missing)}.
	{#if opens}
		<a class="link" {href}>{LABEL[missing.kind]}</a>
	{:else if missing.kind === 'company'}
		Ask an administrator to add it to the company profile.
	{/if}
</p>
