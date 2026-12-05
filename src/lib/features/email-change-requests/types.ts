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
	/**
	 * staff's queue (the People app, its own routes) keeps the decided request to show how it ended after the queue,
	 * which lists pending requests only, drops it; null is a 204: the caller can no longer read it
	 */
	onDecided?: (decided: EmailChangeRequest | null) => void;
}
