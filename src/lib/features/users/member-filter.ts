/**
 * The member filter field (owner, team, requester) a list's `FilterBar` is handed as its `member` component. Its own
 * entry, not the barrel: a Svelte component in the barrel would load in every app that reads it for names and
 * pickers (`feature-barrels-no-app.test.ts`). A list's page imports it and passes it to its app.
 */
export { default as MemberFilterField } from './components/MemberFilterField.svelte';
export { default as TaskMemberFilterField } from './components/TaskMemberFilterField.svelte';
