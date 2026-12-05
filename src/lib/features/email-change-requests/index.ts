/**
 * Email-change requests (ADR 0078): a member asks for a different sign-in email, their company admin decides it
 * (LeadKart staff for an owner). LeadKart sends no email, so this is the only way an address changes besides an admin's
 * direct edit. Its pieces are the Email changes section of the Approvals app (`features/approvals`, which owns the app:
 * `company.ts`), LeadKart staff's queue in the People app (`staff.ts`), and the panel on Account → Security
 * (`panel.ts`). Each page reads its own entry; this barrel, which both apps read, holds no component and no gateway.
 */
export type { EmailChangeApprover, EmailChangeRequest } from './schemas';
export { EMAIL_CHANGE_BOXES, emailChangeRow } from './view-models';
