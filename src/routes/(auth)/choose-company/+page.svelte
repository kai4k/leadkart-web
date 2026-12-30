<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { CompanyPicker } from '#lib/features/auth/auth-screens.ts';
	import type { ActionData, PageData } from './$types';

	let { form, data }: { form: ActionData; data: PageData } = $props();
</script>

<svelte:head>
	<title>{$_('auth.chooseCompany.title')} · LeadKart</title>
</svelte:head>

<CompanyPicker companies={data.companies} current={data.current} mode={data.mode} {form} />
