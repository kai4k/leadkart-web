/**
 * The checkout of the cart, as state the sheet renders: running, the outcomes, or why the whole cart was refused. At
 * most one is in flight, and an answer that lands after the company changed touches nothing: it belongs to a cart that
 * is no longer on screen. No component lifecycle here; the sheet hands in `send`, `remove` and `company`.
 */
import { ApiError, describeError } from '#lib/api/api-errors.ts';
import { settledLine, type LineOutcome } from './checkout';
import type { CheckoutBody } from './schemas';

export interface CheckoutRunDeps {
	ids: () => readonly string[];
	send: (body: CheckoutBody) => Promise<LineOutcome[]>;
	remove: (leadId: string) => void;
	/** the company the cart belongs to right now */
	company: () => string;
}

export interface CheckoutRun {
	readonly running: boolean;
	readonly outcomes: LineOutcome[] | null;
	/** why nothing could be bought, or that the answer was lost */
	readonly refusal: string | null;
	start(assignTo?: string): Promise<void>;
	clear(): void;
}

/** A 4xx wrote nothing; anything else may have stopped part way, and pressing Checkout again tells which. */
const refusalOf = (e: unknown): string =>
	e instanceof ApiError && e.status !== undefined && e.status >= 400 && e.status < 500
		? describeError(e)
		: 'Checkout could not finish. Some leads may already be requested: press Checkout again to see each one.';

export function createCheckoutRun(deps: CheckoutRunDeps): CheckoutRun {
	let running = $state(false);
	let outcomes = $state<LineOutcome[] | null>(null);
	let refusal = $state<string | null>(null);
	const clear = () => {
		outcomes = null;
		refusal = null;
	};

	return {
		get running() {
			return running;
		},
		get outcomes() {
			return outcomes;
		},
		get refusal() {
			return refusal;
		},
		async start(assignTo) {
			if (running) return;
			const company = deps.company();
			running = true;
			clear();
			try {
				const result = await deps.send({
					lead_ids: [...deps.ids()],
					...(assignTo ? { assign_to_membership_id: assignTo } : {})
				});
				if (deps.company() !== company) return;
				for (const line of result) if (settledLine(line)) deps.remove(line.leadId);
				outcomes = result;
			} catch (e) {
				if (deps.company() === company) refusal = refusalOf(e);
			} finally {
				running = false;
			}
		},
		clear
	};
}
