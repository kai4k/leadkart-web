/**
 * What LeadKart staff's email-change queue (the People app, `operator/people` `StaffEmailChanges`) shows of a request,
 * for its page to hand in: the list row and the pane. Staff decide through their own routes, so the queue never loads
 * the company side (the members' and their admins' reads and decisions), which the barrel carries for the Approvals
 * app.
 */
export { emailChangeRow } from './view-models';
export { default as EmailChangePane } from './components/EmailChangePane.svelte';
