<script lang="ts">
	/**
	 * ChangedElsewhere: the notice over a form whose saved record moved while the person was editing it (a draft's
	 * `changedElsewhere`, `createDraft` in #lib/hooks). The edits stay on screen: saving keeps them, "Show the saved
	 * version" drops them for what is saved now. A live region, so the change is announced, not only drawn.
	 */
	import { _ } from 'svelte-i18n';
	import { Alert, Button } from '#lib/components/ui/index.ts';

	type Props = {
		/** what was changed, as it reads in a sentence: "role", "company profile" */
		noun: string;
		/** take the saved version (drop the edits) */
		onReload: () => void;
	};
	let { noun, onReload }: Props = $props();
</script>

<Alert
	variant="warning"
	title={$_('common.changedElsewhere.title', { values: { noun } })}
	role="status"
>
	<div class="stack stack-tight">
		<p>{$_('common.changedElsewhere.body')}</p>
		<div>
			<Button variant="secondary" size="sm" onclick={onReload}
				>{$_('common.changedElsewhere.reload')}</Button
			>
		</div>
	</div>
</Alert>
