<script lang="ts">
	/**
	 * ChangedElsewhere: the notice over a form whose saved record moved while the person was editing it (a draft's
	 * `changedElsewhere`, `createDraft` in #lib/hooks). The edits stay on screen: saving keeps them, "Show the saved
	 * version" drops them for what is saved now. A live region, so the change is announced, not only drawn.
	 */
	import { Alert, Button } from '#lib/components/ui/index.ts';

	type Props = {
		/** what was changed, as it reads in a sentence: "role", "company profile" */
		noun: string;
		/** take the saved version (drop the edits) */
		onReload: () => void;
	};
	let { noun, onReload }: Props = $props();
</script>

<Alert variant="warning" title={`This ${noun} was changed elsewhere`} role="status">
	<div class="stack stack-tight">
		<p>Someone saved a change while you were editing. Saving now replaces it with yours.</p>
		<div>
			<Button variant="secondary" size="sm" onclick={onReload}>Show the saved version</Button>
		</div>
	</div>
</Alert>
