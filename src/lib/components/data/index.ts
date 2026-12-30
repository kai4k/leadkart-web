/**
 * Composition primitives for data-heavy pages.
 *
 * These primitives compose the `#lib/components/ui/index.ts` namespace's atoms (Button,
 * Drawer, Dialog, etc.) with the hooks under `#lib/hooks/index.ts` so that
 * each feature's list page reduces to ~200 lines of declarative
 * config rather than 800 lines of hand-rolled wiring.
 *
 * Usage:
 *   import * as Data from '#lib/components/data/index.ts';
 *   // or named:
 *   import { ResourceListPage, FilterBar } from '#lib/components/data/index.ts';
 *
 * Nearly every app reads this barrel, and a Svelte component module is never tree-shaken, so every piece here loads
 * in the chunks all apps share. A piece only one app renders, or only the catalogue, is imported by its own file
 * (tests/unit/contract/component-barrels-one-reader.test.ts): RowActionsMenu (Stock), MoneyCell (the targets grids),
 * WidgetGrid (Home), IdentityCell (the catalogue), EditableCell (the import wizard).
 */
export { default as Toolbar } from './Toolbar.svelte';
export { default as FilterBar, filterAccept } from './FilterBar.svelte';
export type { FilterBarField, FilterBarFieldType, FilterBarOption } from './FilterBar.svelte';
export { default as FilterChips, type PageFilterChip } from './FilterChips.svelte';
export { default as ListToolbar, type ListLayout } from './ListToolbar.svelte';
export { ownerTeamFields } from './list-config.ts';
export type {
	ListConfig,
	ListConfigSort,
	ListSort,
	ListSortDir,
	ListSortOption,
	ListSortSpec
} from './list-config.ts';
export type { RegisterColumn } from './list-register-columns.ts';
export { default as SearchInput } from './SearchInput.svelte';
export { default as StatusChips } from './StatusChips.svelte';
export { default as BulkActionBar } from './BulkActionBar.svelte';
export type { BulkAction, BulkActionSubItem } from './BulkActionBar.svelte';
export { default as Pagination } from './Pagination.svelte';
export type { PaginationChange } from './Pagination.svelte';
export { default as InfiniteListFooter } from './InfiniteListFooter.svelte';
export { default as ResourceListPage } from './ResourceListPage.svelte';
export type { ResourceListAction } from './ResourceListPage.svelte';
// `DataTable` itself is NOT re-exported here: a barrel import is not tree-shaken away, so it would put TanStack
// Table into every page that imports anything from this barrel. Import it from `data/data-table/index.ts`.
export type {
	DataTableColumn,
	DataTableProps,
	DataTableSorting,
	DataTablePagination,
	Density as DataTableDensity,
	SortState as DataTableSortState
} from './data-table/index.ts';
export { default as IdChip } from './IdChip.svelte';
export { default as BackLink } from './BackLink.svelte';
export { default as ContactActions } from './ContactActions.svelte';
export { default as ListRow } from './ListRow.svelte';
export { default as ListPane } from './ListPane.svelte';
export { default as PaneHeader } from './PaneHeader.svelte';
export { default as OneTimeSecret } from './OneTimeSecret.svelte';
export { default as StatusListRow } from './StatusListRow.svelte';
export type { StatusRow } from './status-row';
export { default as PagedList } from './PagedList.svelte';
export { default as LinkedRecords } from './LinkedRecords.svelte';
