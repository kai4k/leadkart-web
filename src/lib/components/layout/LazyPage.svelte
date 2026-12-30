<script lang="ts" generics="P extends Record<string, unknown>">
	/**
	 * LazyPage: a page (or a part always on screen) whose component is fetched as it opens, not with the route that
	 * names it, so an app's first load carries none of it. It reads like a query (`QueryState`): it says it is loading
	 * (`noun`: "Loading the import"), shows the component once it has arrived, and when the chunk fails to arrive
	 * (offline, a deploy replaced it) it says so in place with Try again, which asks for it again, instead of staying
	 * on "Loading…" for good. A piece that opens on demand (a sheet, a dialog) is `LazyComponent`'s, with `when` and
	 * `onerror`.
	 */
	import { onMount, type Component, type Snippet } from 'svelte';
	import { NetworkError } from '#lib/api/api-errors.ts';
	import QueryState, { type QueryLike } from '#lib/components/feedback/QueryState.svelte';

	type Props = {
		/** the page's dynamic `import()` */
		load: () => Promise<{ default: Component<P> }>;
		/** the props the loaded page takes */
		props: P;
		/** what is loading, as it reads in a sentence: "the import", "the Import inbox" */
		noun: string;
		/** the placeholder while it loads; the default is two skeleton bars */
		skeleton?: Snippet;
	};
	let { load, props, noun, skeleton }: Props = $props();

	let page = $state.raw<Component<P> | undefined>(undefined);
	let error = $state.raw<NetworkError | null>(null);
	let fetching = $state(false);

	function request(): void {
		if (fetching) return;
		fetching = true;
		void load().then(
			(m) => {
				page = m.default;
				error = null;
				fetching = false;
			},
			// a chunk that does not arrive is a connection problem, worded as one
			(cause: unknown) => {
				error = new NetworkError(cause);
				fetching = false;
			}
		);
	}

	onMount(request);

	const query: QueryLike<Component<P>> = {
		get isPending() {
			return page === undefined && error === null;
		},
		get isError() {
			return error !== null;
		},
		get error() {
			return error;
		},
		get data() {
			return page;
		},
		get isFetching() {
			return fetching;
		},
		refetch: request
	};
</script>

<QueryState {query} {noun} {skeleton}>
	{#snippet children(Page)}
		<Page {...props} />
	{/snippet}
</QueryState>
