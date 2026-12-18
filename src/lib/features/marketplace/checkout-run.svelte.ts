/**
 * One checkout run of the cart, as state the sheet renders: running / answered of total / stopping / the outcomes. It
 * starts at most one run at a time, is bound to the company it started under (a switch stops it at its next line and no
 * later line touches the other company's cart), and every line leaves the cart the moment it is answered.
 * The component feeds it the pure pieces (`send` over `checkoutMutation`, `remove` of the cart) and calls `syncCompany`
 * from an effect and `destroy` on teardown, so it holds no component lifecycle itself.
 */
import { settledLine, type LineOutcome } from './checkout';

export interface CheckoutRunDeps {
	ids: () => readonly string[];
	send: (
		ids: readonly string[],
		signal: AbortSignal,
		onLine: (outcome: LineOutcome) => void
	) => Promise<LineOutcome[]>;
	remove: (leadId: string) => void;
	/** the company the cart belongs to right now */
	company: () => string;
	notify: { warn: (text: string) => void; error: (text: string) => void };
}

export interface CheckoutRun {
	readonly running: boolean;
	readonly answered: number;
	readonly total: number;
	readonly stopping: boolean;
	readonly outcomes: LineOutcome[] | null;
	start(): Promise<void>;
	stop(): void;
	/** Call when the company may have changed: a run started under another one stops. */
	syncCompany(): void;
	clearOutcomes(): void;
	destroy(): void;
}

export function createCheckoutRun(deps: CheckoutRunDeps): CheckoutRun {
	let running = $state(false);
	let answered = $state(0);
	let total = $state(0);
	let stopping = $state(false);
	let outcomes = $state<LineOutcome[] | null>(null);
	let controller: AbortController | undefined;
	let startedFor = '';

	function stop() {
		stopping = true;
		controller?.abort();
	}

	async function start() {
		if (running) return;
		const stopSignal = (controller = new AbortController()).signal;
		const company = (startedFor = deps.company());
		const ids = [...deps.ids()];
		stopping = false;
		running = true;
		answered = 0;
		total = ids.length;
		outcomes = null;
		try {
			const result = await deps.send(ids, stopSignal, (line) => {
				answered += 1;
				// a line answered after the company changed belongs to a cart that is no longer on screen
				if (settledLine(line) && deps.company() === company) deps.remove(line.leadId);
			});
			outcomes = result;
			const unsent = result.filter((o) => o.kind === 'stopped').length;
			if (unsent > 0)
				deps.notify.warn(
					`Checkout stopped. ${unsent} lead${unsent === 1 ? ' is' : 's are'} still in your cart.`
				);
		} catch {
			// the run itself failed (not a line): the lines answered so far already left the cart
			deps.notify.error('Checkout could not finish. The leads not bought are still in your cart.');
		} finally {
			running = false;
		}
	}

	return {
		get running() {
			return running;
		},
		get answered() {
			return answered;
		},
		get total() {
			return total;
		},
		get stopping() {
			return stopping;
		},
		get outcomes() {
			return outcomes;
		},
		start,
		stop,
		syncCompany() {
			if (running && deps.company() !== startedFor) stop();
		},
		clearOutcomes() {
			outcomes = null;
		},
		destroy() {
			controller?.abort();
		}
	};
}
