<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/button/index.ts';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import { Download, Icon } from '#lib/icons/index.ts';
	import { saveFile } from '#lib/utils/save-file.ts';

	/**
	 * RecoveryCodes: the codes Go answers once, with Copy and Download. No card and no "done" button: the screen or
	 * dialog around it says how the person goes on. The codes are never stored by this app.
	 */
	let { codes }: { codes: readonly string[] } = $props();

	const text = $derived(`${codes.join('\n')}\n`);
	const download = () =>
		saveFile(new Blob([text], { type: 'text/plain' }), 'leadkart-recovery-codes.txt');
</script>

<div class="stack stack-tight">
	<ul
		class="material-trough grid grid-cols-2 gap-x-4 gap-y-1 rounded-md px-4 py-3 text-center"
		aria-label={$_('auth.mfa.recovery.list')}
	>
		{#each codes as code (code)}
			<li class="body-lg font-mono select-all">{code}</li>
		{/each}
	</ul>
	<div class="cluster justify-center">
		<CopyButton
			value={text}
			label={$_('auth.mfa.recovery.copy')}
			copiedLabel={$_('auth.mfa.recovery.copied')}
			showLabel
		/>
		<Button variant="secondary" size="sm" onclick={download}>
			<Icon icon={Download} size="xs" />
			{$_('auth.mfa.recovery.download')}
		</Button>
	</div>
</div>
