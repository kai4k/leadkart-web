/**
 * Email-change requests (ADR 0078): a member asks for a different sign-in email, their company admin decides it
 * (LeadKart staff for an owner). LeadKart sends no email, so this is the only way an address changes besides an admin's
 * direct edit. Its pieces are the Email changes section of the Approvals app (`features/approvals`, which owns the app),
 * LeadKart staff's queue in the People app, and the panel on Account → Security (`panel.ts`: only that page renders it,
 * so it is not in this barrel, which loads wherever it is read).
 */
export type { EmailChangeRequest } from './schemas';
export type { StaffDecisions } from './types';
export { EMAIL_CHANGE_BOXES, emailChangeRow } from './view-models';
export { emailChangeList } from './queries';
export { default as EmailChangeDetail } from './components/EmailChangeDetail.svelte';
export { default as EmailChangeRow } from './components/EmailChangeRow.svelte';
