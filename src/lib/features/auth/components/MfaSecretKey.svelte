<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { OneTimeSecret } from '#lib/components/data/index.ts';
	import QrCode from './QrCode.svelte';

	/** MfaSecretKey: a new authenticator key, to scan or to type. Shown while a code from it is still to be proved. */
	let { secret, otpauthUri }: { secret: string; otpauthUri: string } = $props();

	/** The key in fours, the way it is typed into an app. */
	const grouped = $derived(secret.match(/.{1,4}/g)?.join(' ') ?? secret);
</script>

<QrCode value={otpauthUri} label={$_('auth.mfa.setup.qrLabel')} />
<OneTimeSecret
	value={secret}
	display={grouped}
	label={$_('auth.mfa.setup.secretLabel')}
	copyLabel={$_('auth.mfa.setup.copySecret')}
	testId="mfa-secret"
/>
