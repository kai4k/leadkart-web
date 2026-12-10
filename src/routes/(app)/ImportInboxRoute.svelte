<script lang="ts">
	/**
	 * An app's Import inbox page, shared by Purchase, Stock and Payments: composed here, in the routes, because the host
	 * apps and the importer do not import each other. The host hands its own section nav (`views`); the inbox itself is a
	 * lazy entry of the import area (`scripts/size/areas.mjs`), fetched as the page opens and never on an app's first load.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { LoadingState } from '#lib/components/feedback/index.ts';
	import type { InboxApp } from '#lib/features/imports/inbox-app.ts';

	type Props = {
		app: InboxApp;
		id?: string;
		views: { items: { href: string; label: string }[]; label: string };
	};
	let { app, id, views }: Props = $props();

	const importInbox = () =>
		import('#lib/features/imports/inbox-app.ts').then((m) => ({ default: m.ImportInbox }));
</script>

<LazyComponent load={importInbox} props={{ app, id, views }}>
	{#snippet fallback()}
		<LoadingState label="Loading the Import inbox" />
	{/snippet}
</LazyComponent>
