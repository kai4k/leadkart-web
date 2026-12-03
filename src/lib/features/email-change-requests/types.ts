import type { EmailChangeRequest } from './schemas';

/** What the pane needs of a decision, whoever's route it is: the mutation's call, whether it is in flight, and its failure. */
interface Decision<V> {
	mutateAsync: (vars: V) => Promise<EmailChangeRequest | null>;
	readonly isPending: boolean;
	readonly error: Error | null;
}

/** What the pane calls to act on a request: the member's own and their company's through `withdraw`, staff's without it. */
export interface EmailChangeDecisions {
	approve: Decision<{ id: string }>;
	deny: Decision<{ id: string; reason: string }>;
	/** the requester withdraws their own pending request (never staff's queue) */
	withdraw?: Decision<{ id: string }>;
	/** staff's queue keeps the decided request to show how it ended */
	onDecided?: (decided: EmailChangeRequest | null) => void;
}

/**
 * LeadKart staff decide a request through their own routes (the People app owns them, `features/operator/people`): the
 * People app hands the pane its decisions, and the decided request, so the pane can show how it ended after the
 * queue (which lists pending requests only) drops it. A null answer is a 204: the caller can no longer read it.
 */
export interface StaffDecisions {
	approve: Decision<{ id: string }>;
	deny: Decision<{ id: string; reason: string }>;
	onDecided: (decided: EmailChangeRequest | null) => void;
}
