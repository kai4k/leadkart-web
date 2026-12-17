import { grievance } from './documents/grievance.ts';
import { privacy } from './documents/privacy.ts';
import { terms } from './documents/terms.ts';
import type { LegalDocument as LegalDocumentData, LegalDocumentKey } from './types.ts';

export type { LegalDocumentKey, LegalSection } from './types.ts';
export type { LegalDocumentData };
export { default as LegalDocument } from './components/LegalDocument.svelte';

export const LEGAL_DOCUMENTS: Record<LegalDocumentKey, LegalDocumentData> = {
	privacy,
	terms,
	grievance
};
