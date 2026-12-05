/**
 * LeadKart staff's email-change queue (the People app, `features/operator/people`) renders the pane itself, with the
 * decisions of its own routes. It reads nothing of the company side (`company.ts`: the member's and their admin's reads
 * and decisions), so that code loads only in the Approvals app, and the pane is not in the barrel, which loads wherever
 * it is read.
 */
export { default as EmailChangePane } from './components/EmailChangePane.svelte';
