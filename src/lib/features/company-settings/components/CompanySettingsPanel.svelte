<script lang="ts">
	/**
	 * The company's business rules, loaded and saved. The one component of both places they live: the
	 * company's own Settings, and an operator's view of a company they are inside (where Go answers every
	 * write `tenant_scope_read_only`, so nothing is offered to change).
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { companySettingsQuery, saveCompanySettingsMutation } from '../queries';
	import CompanySettingsForm from './CompanySettingsForm.svelte';

	const query = companySettingsQuery();
	const save = saveCompanySettingsMutation();
	// in a company's scope the session refuses every write (Go: tenant_scope_read_only)
	const can = (permission: string) => session.can(permission);
</script>

<QueryState {query} noun="business rules">
	{#snippet children(settings)}
		<CompanySettingsForm {settings} save={save.mutateAsync} {can} />
	{/snippet}
</QueryState>
