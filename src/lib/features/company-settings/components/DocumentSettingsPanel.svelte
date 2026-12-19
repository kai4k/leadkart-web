<script lang="ts">
	/**
	 * The company's document settings, loaded and saved. Both places they live use it: the company's own Settings, and
	 * an operator's view of a company they are inside (read only there).
	 */
	import { page } from '$app/state';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		bankAccountsQuery,
		documentSettingsQuery,
		saveDocumentSettingsMutation,
		uploadImageMutation
	} from '../queries';
	import DocumentSettingsForm from './DocumentSettingsForm.svelte';

	const query = documentSettingsQuery();
	const accounts = bankAccountsQuery();
	const save = saveDocumentSettingsMutation();
	const upload = uploadImageMutation();
	const canManage = $derived(session.can(P.companySettingsManage));
	const ctx = $derived((page.data as { scopeContext?: string }).scopeContext ?? '');
</script>

<QueryState {query} noun="document settings">
	{#snippet children(settings)}
		<DocumentSettingsForm
			{settings}
			accounts={accounts.data ?? []}
			{canManage}
			{ctx}
			save={save.mutateAsync}
			upload={(purpose, file) => upload.mutateAsync({ purpose, file })}
		/>
	{/snippet}
</QueryState>
