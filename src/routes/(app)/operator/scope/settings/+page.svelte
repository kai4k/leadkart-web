<script lang="ts">
	import { createDialogState } from '#lib/hooks/index.ts';
	import { plainTitle } from '#lib/utils/page-title.ts';
	import {
		CompanySettingsPanel,
		DocumentSettingsPanel
	} from '#lib/features/company-settings/company-settings-screens.ts';
	import {
		TenantActionPanel,
		SuspendDialog
	} from '#lib/features/operator/tenants/operator-tenants-screens.ts';
	import type { TenantDto } from '#lib/features/operator/tenants/index.ts';
	import ScopeSection from '../ScopeSection.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const suspendDialog = createDialogState<TenantDto>();

	const tenant = $derived(data.tenant);
</script>

<svelte:head><title>Settings · {plainTitle(tenant.display_name)} · LeadKart</title></svelte:head>

<ScopeSection>
	<div class="stack stack-relaxed">
		<TenantActionPanel {tenant} onSuspend={suspendDialog.show} />
		<!-- the company's business rules: the same panel the company's own Settings shows, read only inside it -->
		<section class="stack" aria-labelledby="business-rules-title">
			<h2 id="business-rules-title" class="h5">Business rules</h2>
			<CompanySettingsPanel />
		</section>
		<section class="stack" aria-labelledby="document-settings-title">
			<h2 id="document-settings-title" class="h5">Documents</h2>
			<DocumentSettingsPanel />
		</section>
	</div>
</ScopeSection>

<SuspendDialog
	bind:open={suspendDialog.open}
	tenant={suspendDialog.target}
	onOpenChange={suspendDialog.onOpenChange}
/>
