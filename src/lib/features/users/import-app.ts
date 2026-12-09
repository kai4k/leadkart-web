/**
 * The team import page (`TeamImport`), for the two import routes only (a company's own Team, the operator's company
 * scope): they are one size area of their own (`.size-limit.mjs`, `teamImport`), so neither Team's chunks, Companies'
 * nor the shared ones carry the kind. The wizard it mounts is fetched apart (`loadImportWizard`).
 */
export { default as TeamImport } from './components/TeamImport.svelte';
