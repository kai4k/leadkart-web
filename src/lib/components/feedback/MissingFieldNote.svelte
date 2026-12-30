<script lang="ts" module>
	import { Button } from '#lib/components/ui/index.ts';
	import { MissingFieldError, type MissingField } from '#lib/api/api-errors.ts';

	/** A form that shows this note says the refusal here: no banner and no field line beside it (`FormSheet` `says`). */
	export const saidByNote = (err: unknown): boolean => err instanceof MissingFieldError;
</script>

<script lang="ts">
	/**
	 * MissingFieldNote: what an action stopped by a missing field says (422 `missing_field`): "Add an HSN to NEMOCIN
	 * 500 INJ to invoice it", and the way to the record where it is filled, for a caller who may open it (`caps`, the
	 * caller's capabilities, against the app or the company settings route). The company profile is the caller's own
	 * company's page (an operator inside a company, or a member without the profile, is told who can fill it). A batch
	 * has no page of its own: the sentence names it and the link opens the medicines with such a batch. It is the refusal's one message (`role="alert"`): a form that shows
	 * it passes `says={saidByNote}`, so no generic banner or field line repeats it. Imported by its file: the apps whose
	 * writes Go may refuse so. A write passes its error as it is (`error`): the note says a `MissingFieldError` and is
	 * nothing for any other error, so no caller tests the subclass itself; a gap known otherwise passes `missing`. The
	 * caller's capabilities stay props: a shared component never reads a feature (the auth session).
	 */
	import type { Caps } from '#lib/config/nav.ts';
	import { describeMissing } from './missing-field-copy.ts';
	import { KIND_PLACE, mayOpen, recordHref } from './missing-field-links.ts';

	type Props = { caps: Caps; inTenantContext: boolean } & (
		{ missing: MissingField; error?: never } | { error: unknown; missing?: never }
	);
	let { missing: given, error, caps, inTenantContext }: Props = $props();

	const missing = $derived(
		given ?? (error instanceof MissingFieldError ? error.missing : undefined)
	);

	const LABEL: Readonly<Record<MissingField['kind'], string>> = {
		product: 'Open the medicine',
		batch: 'Open the medicines',
		customer: 'Open the lead',
		supplier: 'Open the supplier',
		company: 'Open the company profile'
	};

	const href = $derived(missing && recordHref(missing));
	const opens = $derived(
		Boolean(href) &&
			missing !== undefined &&
			mayOpen(KIND_PLACE[missing.kind], caps, inTenantContext)
	);
</script>

{#if missing}
	<p class="body-sm" role="alert" data-testid="missing-field">
		{describeMissing(missing)}.
		{#if opens}
			<Button variant="link" size="sm" {href}>{LABEL[missing.kind]}</Button>
		{:else if missing.kind === 'company'}
			Ask an administrator to add it to the company profile.
		{/if}
	</p>
{/if}
