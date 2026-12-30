/**
 * Users feature barrel — tenant user management surface: what other features and another app's pages use (names,
 * pickers, the member reads, the view models). It carries no component: nine apps read it, and a Svelte component
 * module is never tree-shaken, so each one here would load in all of them. The Team app and its pieces are `users-screens.ts`.
 */
export * from './api';
export * from './schemas';
export * from './types';
export * from './view-models';
export * from './view-models-lifecycle';
export * from './view-models-team';
export { holdingsLines } from './view-models-handover';
export * from './queries';
export { createMemberPermissions } from './member-permissions.svelte.ts';
export { createMemberPicker, type MemberPicker } from './member-picker.svelte.ts';
export { createDirectoryPicker, type DirectoryPicker } from './directory-picker.svelte.ts';
export { nameMemberFilters } from './member-filter-names.svelte.ts';
