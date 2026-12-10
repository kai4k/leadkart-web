<script lang="ts">
	/**
	 * "Complete your data" on the owner Home: what the company's records miss after an import and what that blocks
	 * (`GET /data-completeness`, read by the card itself: it is not part of the Home summary). The card is Home's; its
	 * body is the Completeness feature's, loaded once the card is drawn (no Home carries it up front). "View all" opens
	 * the page. Drawn only for a caller who may read the counts (`webCardsFor`).
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import LoadingState from '#lib/components/feedback/LoadingState.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadCompletenessCard } from '#lib/features/completeness/index.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './Widget.svelte';

	let { slot }: { slot: WidgetSlot } = $props();

	const title = $derived($_('home.completeness.title'));
	const footer = $derived({
		action: {
			label: $_('home.viewAll'),
			name: $_('home.viewAllName', { values: { label: $_('home.viewAll'), card: title } }),
			href: resolve('/(app)/home/complete-your-data')
		}
	});
</script>

{#snippet footerOf()}<ViewAllFooter {footer} />{/snippet}

<Widget {slot} {title} footer={footerOf}>
	<!-- the body's chunk is fetched with the card: no Home carries it up front -->
	<LazyComponent load={loadCompletenessCard} props={{}}>
		{#snippet fallback()}<LoadingState
				label={$_('common.query.loadingNoun', { values: { noun: 'data completeness' } })}
				class="stack-tight"
			/>{/snippet}
	</LazyComponent>
</Widget>
