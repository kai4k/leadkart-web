/**
 * A legal page as typed data (spec call 12): the owner edits the text here, nothing renders markdown or HTML. A text
 * the owner must still supply is written `[[owner: what goes here]]`. Nothing blocks a release while one is left.
 */
export type LegalDocumentKey = 'privacy' | 'terms' | 'grievance';

export interface LegalSection {
	heading: string;
	paragraphs: string[];
	list?: string[];
}

export interface LegalDocument {
	key: LegalDocumentKey;
	title: string;
	/** `YYYY-MM-DD`: the day this text took effect. */
	updatedOn: string;
	sections: LegalSection[];
}
