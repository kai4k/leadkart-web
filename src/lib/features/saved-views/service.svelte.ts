/**
 * The saved views of one list: reads what the list holds now, applies a view in one replace navigation, and applies
 * the reader's default once to a bare address. Call it during component setup.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { toast } from 'svelte-sonner';
import type { ListLayout } from '#lib/components/data/index.ts';
import { savedViewMutations, savedViewsQuery } from './queries';
import type { SavedView, SavedViewVisibility, ViewTarget } from './schemas';
import { applyPlan, buildPayload, isBareUrl } from './view-models';
import type { ViewSource } from './saved-view-source.ts';

export interface SavedViews {
	readonly views: SavedView[];
	/** the view last applied here: what rename, default and remove act on */
	readonly current: SavedView | undefined;
	apply(view: SavedView): void;
	save(name: string, visibility: SavedViewVisibility): Promise<void>;
	rename(name: string): Promise<void>;
	remove(): Promise<void>;
	toggleDefault(): void;
	toggleAlerts(): void;
}

export function createSavedViews(getSource: () => ViewSource): SavedViews {
	const listKey = () => getSource().list.config.key;
	const read = savedViewsQuery(listKey);
	const writes = savedViewMutations(listKey);
	let currentId = $state<string | undefined>(undefined);
	let defaulted = false;

	const current = () => read.data?.find((v) => v.id === currentId);

	function target(): ViewTarget {
		const { list, layout } = getSource();
		const spec = list.sort.spec;
		return {
			saved: list.config.saved ?? {},
			url: list.filters.filters,
			urlSchema: list.filters.schema,
			page: list.page?.memberValues ?? {},
			pageSchema: list.page?.schema ?? {},
			sort: list.sort.value,
			defaultSort: spec.default ?? spec.options[0]?.value ?? '',
			layout: layout?.value ?? ('list' satisfies ListLayout),
			columns: layout?.columns ?? []
		};
	}

	function apply(view: SavedView): void {
		const { list, layout } = getSource();
		// still picked, so it can be renamed or removed; the list keeps what it shows
		currentId = view.id;
		if (!view.payload) {
			toast.error(`"${view.name}" can't be opened here. Your filters are unchanged.`);
			return;
		}
		const plan = applyPlan(view.payload, target(), page.url.searchParams);
		list.search.value = '';
		list.page?.clearAll();
		list.page?.setMany(plan.page);
		layout?.toggle?.set(plan.layout);
		if (layout && plan.columns) layout.columns = plan.columns;
		const search = plan.search.size > 0 ? `?${plan.search}` : '';
		if (search === page.url.search) return;
		void goto(`${page.url.pathname}${search}` as ResolvedPathname, {
			reset: false,
			replace: true,
			state: page.state
		});
	}

	$effect(() => {
		const views = read.data;
		if (defaulted || !views) return;
		defaulted = true;
		const chosen = views.find((v) => v.is_default);
		// a default that arrives late never wipes what the person has searched or filtered by since
		const { list } = getSource();
		if (chosen && isBareUrl(page.url.searchParams) && !list.search.value && !list.page?.hasActive) {
			apply(chosen);
		}
	});

	return {
		get views() {
			return read.data ?? [];
		},
		get current() {
			return current();
		},
		apply,
		async save(name, visibility) {
			const made = await writes.create.mutateAsync({
				list_key: listKey(),
				name,
				visibility,
				payload: buildPayload(target())
			});
			if (made && 'id' in made) currentId = String(made.id);
		},
		async rename(name) {
			const view = current();
			if (view) await writes.rename.mutateAsync({ id: view.id, name });
		},
		async remove() {
			const view = current();
			if (!view) return;
			await writes.remove.mutateAsync(view.id);
			currentId = undefined;
		},
		toggleDefault() {
			const view = current();
			if (view) writes.choose.mutate(view.is_default ? null : view.id);
		},
		toggleAlerts() {
			const view = current();
			if (view) writes.alerts.mutate({ id: view.id, alerts: !view.alerts });
		}
	};
}
