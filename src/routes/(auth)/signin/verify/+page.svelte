<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { MfaCodeForm } from '#lib/features/auth/auth-screens.ts';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>{$_('auth.mfa.verify.title')} · LeadKart</title>
</svelte:head>

<MfaCodeForm {form} />
