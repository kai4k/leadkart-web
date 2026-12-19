<script lang="ts">
	/** The rules as facts, for a reader who may not change them. */
	import { Card, DescriptionList } from '#lib/components/ui/index.ts';
	import type { DistributionRules } from '../schemas';
	import { ruleFacts, RULE_KIND_LABEL, settingFacts } from '../view-models';

	type Props = { current: DistributionRules; nameOf: (id: string) => string };
	let { current, nameOf }: Props = $props();
</script>

{#if current.rules.length === 0}
	<p class="body-sm text-muted-foreground">
		No rules yet. Leads stay unassigned until someone hands them out.
	</p>
{:else}
	<ol class="stack">
		<!-- eslint-disable-next-line svelte/require-each-key -- a saved set is redrawn whole -->
		{#each current.rules as rule, i}
			<li>
				<Card.Root padding="md">
					<Card.Header>
						<Card.Title>Rule {i + 1}: {RULE_KIND_LABEL[rule.kind]}</Card.Title>
					</Card.Header>
					<Card.Content>
						<DescriptionList items={ruleFacts(rule, nameOf)} />
					</Card.Content>
				</Card.Root>
			</li>
		{/each}
	</ol>
{/if}
<DescriptionList items={settingFacts(current, nameOf)} />
