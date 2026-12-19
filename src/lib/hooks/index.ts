/**
 * Reusable hooks barrel — runes-based, factory-shaped composables that
 * resource list pages consume to stay under ~200 lines apiece.
 *
 * Each hook exports its factory function (`createX`), its returned-
 * interface type (`X`), and any options/result types. Consumers call
 * the factory in component setup and store the returned object
 * directly. No classes, no `new`, no `this` — runes track reactivity
 * through closures (the Svelte 5 canon for shared reactive logic).
 */
export {
	createUrlFilters,
	readUrlFilters,
	type UrlFilters,
	type UrlFilterValue,
	type UrlFiltersBase,
	type UrlFilterFieldSchema,
	type UrlFiltersSchema,
	type UrlFilterAccept,
	type UrlFilterChip
} from './use-url-filters.svelte';

export {
	createInfiniteList,
	type InfiniteList,
	type InfiniteListState,
	type InfiniteListOptions,
	type InfiniteListQuery
} from './use-infinite-list.svelte';

export { narrowList } from './use-narrowed-list.svelte';

export {
	createListSort,
	readListSort,
	type ListSort,
	type ListSortDir,
	type ListSortOption,
	type ListSortSpec
} from './use-list-sort.svelte';

export {
	createKeyboardListNav,
	type KeyboardListNav,
	type KeyableItem,
	type KeyboardListNavOptions
} from './use-keyboard-list-nav.svelte';

export { useUrlTab, type UseUrlTab } from './use-url-tab.svelte';

export { createSavedViews, type SavedViews, type SavedView } from './use-saved-views.svelte';

export {
	useOptimisticMutation,
	type UseOptimisticMutationOptions,
	type OptimisticMutationHandle
} from './use-optimistic-mutation.svelte';

export {
	createBulkSelection,
	filtersScopeKey,
	type BulkSelection,
	type SelectableItem
} from './use-bulk-selection.svelte';

export {
	createListPagination,
	type ListPagination,
	type ListPaginationOptions
} from './use-list-pagination.svelte';

export {
	createStaleGuard,
	useRefreshOnFocus,
	type StaleGuard
} from './use-refresh-on-focus.svelte';

export { useResetOnChange } from './use-reset-on-change.svelte';

export { createPwa, type Pwa } from './use-pwa.svelte';

export { useForm, type Form, type FormOpts, type FieldErrors } from './use-form.svelte';

export { createDialogState, type DialogState } from './use-dialog-state.svelte';

export { useLeaveGuard, releaseLeaveGuards } from './use-leave-guard.svelte';

export { createListSearch, type ListSearch } from './use-list-search.svelte';

export { createCallReturn, type CallReturn } from './use-call-return.svelte';
export { createContactText, type ContactText } from './use-contact-text.svelte';
export { createListState, type ListState } from './use-list-state.svelte';
export { createNewParam, openCreate } from './use-new-param.svelte';

export {
	createPageFilters,
	type PageFilterChip,
	type PageFilters,
	type PageFiltersBase,
	type PageFiltersSchema,
	type PageFilterFieldSchema,
	type PageFilterValue
} from './use-page-filters.svelte';

export { createDraft, type Draft } from './use-draft.svelte';

export {
	createPaneSelection,
	gotoPaneEntry,
	listQuery,
	paneEntryClick,
	paneEntryState,
	type PaneSelection,
	type PaneState,
	type PathPane
} from './use-pane-selection.svelte';

export { createCountdown } from './use-countdown.svelte';
export { createDownload, type Download } from './use-download.svelte';
export { createListLayout, type ListLayoutState } from './use-list-layout.svelte';
