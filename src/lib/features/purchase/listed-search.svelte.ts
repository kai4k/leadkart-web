/** A picker over one of Purchase's option lists, which Go cuts at 500 entries and can search by the start of a name. */
interface Listed<T> {
	readonly data?: { items: T[]; truncated: boolean };
	readonly isPending: boolean;
	readonly isFetching: boolean;
	readonly isError: boolean;
}

export function createListedSearch<T extends { id: string; name: string }>(
	optionsQuery: (enabled?: () => boolean, q?: () => string) => Listed<T>,
	wanted: () => boolean = () => true
) {
	let typed = $state('');
	// Go takes 2 to 100 characters
	const term = $derived(typed.trim().slice(0, 100));
	const listed = optionsQuery(wanted);
	const beyond = $derived(Boolean(listed.data?.truncated) && term.length >= 2);
	const found = optionsQuery(
		() => wanted() && beyond,
		() => term
	);
	const rows = $derived.by(() => {
		const needle = term.toLowerCase();
		const here = (listed.data?.items ?? []).filter((r) => r.name.toLowerCase().includes(needle));
		if (!beyond) return here;
		const ids = new Set(here.map((r) => r.id));
		return [...here, ...(found.data?.items ?? []).filter((r) => !ids.has(r.id))];
	});

	return {
		setQuery(q: string): void {
			typed = q;
		},
		get rows() {
			return rows;
		},
		get truncated() {
			return Boolean(listed.data?.truncated);
		},
		get isPending() {
			return listed.isPending;
		},
		get isFetching() {
			return listed.isFetching || (beyond && found.isFetching);
		},
		get isError() {
			return listed.isError || (beyond && found.isError);
		}
	};
}
