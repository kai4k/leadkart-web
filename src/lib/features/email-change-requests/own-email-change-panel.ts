/**
 * The member's own email-change panel, for Account → Security only. It is not in the barrel: the Approvals app and the
 * People app read the barrel for the request pane and its rows, and a Svelte component module is never tree-shaken.
 */
export { default as EmailChangePanel } from './components/EmailChangePanel.svelte';
