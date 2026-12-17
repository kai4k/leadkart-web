/**
 * The credit pieces other features draw, as the loaders their `LazyComponent` is handed. They are not exports of the
 * barrel: a Svelte component in a barrel loads wherever the barrel is read (`feature-barrels-no-app.test.ts`), and
 * these are fetched only when a record that has credit is opened.
 */
import type { CreditSide } from './sides';
import type { ApplicationFilter, CreditSource } from './schemas';

export const loadApplyCreditSheet = () => import('./components/ApplyCreditSheet.svelte');
export const loadCreditToApply = () => import('./components/CreditToApply.svelte');
export const loadCreditApplications = () => import('./components/CreditApplications.svelte');

/** What `ApplyCreditSheet` takes (the sheet's own `open` is the caller's dialog state). */
export interface ApplyCreditSheetProps {
	side: CreditSide;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	party: { id: string; name: string };
	source: CreditSource;
}

/** What `CreditApplications` takes. */
export interface CreditApplicationsProps {
	side: CreditSide;
	filter: ApplicationFilter;
	heading: string;
	emptyText?: string;
	/** the caller may record payments (`purchase.payments.record` / `orders.payments.record`) */
	canUndo: boolean;
}

/** What `CreditToApply` takes. */
export interface CreditToApplyProps {
	side: CreditSide;
	party: { id: string; name: string };
	/** a bill of this party is overdue while credit lies unapplied */
	overdue: boolean;
	/** the caller may record payments (apply is a write of that permission) */
	canApply: boolean;
}
