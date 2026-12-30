<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { MfaEnrolment } from '#lib/features/auth/auth-screens.ts';
	import type { ActionData, PageData } from './$types';

	let { form, data }: { form: ActionData; data: PageData } = $props();
</script>

<svelte:head>
	<title>{$_('auth.mfa.setup.title')} · LeadKart</title>
</svelte:head>

<MfaEnrolment {data} {form} />
