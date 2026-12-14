<script lang="ts">
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { session } from '#lib/features/auth/index.ts';
	import {
		HiddenField,
		type ActionFormResult,
		type ActionFormSlot
	} from '#lib/components/form/index.ts';
	import ActionForm from '#lib/components/form/ActionForm.svelte';
	import {
		EXPECTED_VERSION_FIELD,
		LOADED_VALUES_FIELD,
		type TenantRebase
	} from '../version-field.ts';
	import type { Tenant } from '../types.ts';
	import { tenantSectionValues } from '../view-models.ts';
	import { TENANT_SECTION_PERMISSION, type TenantSectionId } from '#lib/config/tenant-sections.ts';

	/**
	 * What the five tenant-settings forms share: an `ActionForm` whose button shows when the caller
	 * holds the permission Go's PATCH route for this section needs (the one permission table says
	 * which), whose row says why there is nothing to press otherwise, and which asks before leaving
	 * with unsaved input. Go (and the form action) stay the enforcers.
	 *
	 * Every save carries the version the form was loaded at and the values it was loaded with. After a 409 the
	 * action has re-read the company and drawn the person's edits over it; the next save is then against that read
	 * (its version and values together), until a save goes through. Never Go's version over a stale form.
	 */
	let {
		section,
		tenant,
		result,
		successMessage,
		relaxed = false,
		tidy,
		validate,
		children: content
	}: {
		section: TenantSectionId;
		/** The company the form was loaded from: its version goes back so Go can refuse a stale save. */
		tenant: Tenant;
		result: ActionFormResult<{ rebase: TenantRebase }> | null | undefined;
		successMessage: string;
		relaxed?: boolean;
		/** What the form tidies and checks before it posts (`ActionForm`). */
		tidy?: Record<string, (text: string) => string>;
		validate?: (values: Record<string, string>) => Record<string, string>;
		children: Snippet<[ActionFormSlot]>;
	} = $props();

	const own = $derived<TenantRebase>({
		version: tenant.version,
		values: tenantSectionValues(section, tenant)
	});
	// the rebase of the last 409 holds through a later failure (a 422 on another field) until a save goes through
	let held = $state<TenantRebase | null>(null);
	$effect.pre(() => {
		if (result?.success) held = null;
		else if (result?.rebase) held = result.rebase;
	});
	const sent = $derived(result?.rebase ?? held ?? own);
</script>

<ActionForm
	id={`tenant-${section}-form`}
	{result}
	{successMessage}
	{relaxed}
	submitLabel={$_('pages.tenant.form.save')}
	disallowedReason={$_('pages.tenant.form.notAllowed')}
	allowed={session.can(TENANT_SECTION_PERMISSION[section])}
	guardLeave
	{tidy}
	{validate}
>
	{#snippet children(slot)}
		<HiddenField name={EXPECTED_VERSION_FIELD} value={sent.version} />
		<HiddenField name={LOADED_VALUES_FIELD} value={JSON.stringify(sent.values)} />
		{@render content(slot)}
	{/snippet}
</ActionForm>
