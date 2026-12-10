<script lang="ts">
	/**
	 * MissingFieldNote: what an action stopped by a missing field says (422 `missing_field`): "Add an HSN to NEMOCIN
	 * 500 INJ to invoice it", and the way to the record where it is filled, for a caller who may open it (`caps`, the
	 * caller's capabilities, against the app or the company settings route). The company profile is the caller's own
	 * company's page (an operator inside a company, or a member without the profile, is told who can fill it). A batch
	 * has no page of its own: the sentence names it. Imported by its file: the apps whose writes Go may refuse so.
	 */
	import type { MissingField } from '#lib/api/errors.ts';
	import { canSee, NAV_ROUTES, visibleApps, type AppKey, type Caps } from '#lib/config/nav.ts';
	import { describeMissing } from './missing-field-copy.ts';
	import { recordHref } from './missing-field-links.ts';

	type Props = { missing: MissingField; caps: Caps; inTenantContext: boolean };
	let { missing, caps, inTenantContext }: Props = $props();

	const OPEN: Readonly<Partial<Record<MissingField['kind'], { label: string; app: AppKey }>>> = {
		product: { label: 'Open the medicine', app: 'stock' },
		customer: { label: 'Open the lead', app: 'leads' },
		supplier: { label: 'Open the supplier', app: 'purchase' }
	};

	const href = $derived(recordHref(missing));
	const mayOpen = $derived.by(() => {
		if (missing.kind === 'company') return canSee(caps, NAV_ROUTES.tenantSettings, inTenantContext);
		const app = OPEN[missing.kind]?.app;
		return app !== undefined && visibleApps(caps, inTenantContext).some((a) => a.key === app);
	});
	const label = $derived(
		missing.kind === 'company' ? 'Open the company profile' : (OPEN[missing.kind]?.label ?? '')
	);
</script>

<p class="body-sm" data-testid="missing-field">
	{describeMissing(missing)}.
	{#if href && mayOpen}
		<a class="link" {href}>{label}</a>
	{:else if missing.kind === 'company'}
		Ask an administrator to add it to the company profile.
	{/if}
</p>
