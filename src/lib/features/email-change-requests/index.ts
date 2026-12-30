/**
 * Email-change requests (ADR 0078): a member asks for a different sign-in email, their company admin decides it
 * (LeadKart staff for an owner). LeadKart sends no email, so this is the only way an address changes besides an admin's
 * direct edit. Its pieces are the Email changes section of the Approvals app (`features/approvals`, which owns the app:
 * this barrel), LeadKart staff's queue in the People app (`staff-email-change-exports.ts`: only its page renders it), and the panel on
 * Account → Security (`own-email-change-panel.ts`: only that page renders it). The last two are not in this barrel, which loads
 * wherever it is read.
 */
export type { EmailChangeApprover, EmailChangeRequest } from './schemas';
export { EMAIL_CHANGE_BOXES, emailChangeRow } from './view-models';
export { emailChangeList } from './queries';
export { default as EmailChangeDetail } from './components/EmailChangeDetail.svelte';
