/**
 * Watches one purchase until it is done. A request answers `201` with the purchase PENDING: Go's worker confirms it
 * (stock, allowance, the CRM lead) a moment later. The watch reads the purchase every 1.5 s while it is `pending`, or
 * `confirmed` without its CRM lead yet, and stops when it is `failed`, when the CRM lead is linked, after 20 s (the
 * pane then says it is still confirming and the purchase shows in My purchases) or when its owner stops it.
 * The owner calls `stop()` on leave; a watch never outlives its pane.
 */
import type { Purchase } from './schemas';
import { purchaseSettled } from './view-models';

export const WATCH_INTERVAL_MS = 1500;
export const WATCH_TIMEOUT_MS = 20_000;

export type WatchState = 'idle' | 'watching' | 'settled' | 'timed-out';

export interface PurchaseWatch {
	/** the last read of the purchase (the request's own answer first, when the caller may read it) */
	readonly purchase: Purchase | null;
	readonly state: WatchState;
	start(id: string, first?: Purchase | null): void;
	stop(): void;
}

export function createPurchaseWatch(options: {
	read: (id: string) => Promise<Purchase>;
	/** called once when the watch ends by itself (settled or out of time), so the screen re-reads what it changed */
	onDone?: (purchase: Purchase | null) => void;
	intervalMs?: number;
	timeoutMs?: number;
}): PurchaseWatch {
	const { read, onDone, intervalMs = WATCH_INTERVAL_MS, timeoutMs = WATCH_TIMEOUT_MS } = options;
	let purchase = $state<Purchase | null>(null);
	let state = $state<WatchState>('idle');
	let timer: ReturnType<typeof setTimeout> | undefined;
	// each start is a run of its own: a read that lands after stop() or a newer start() is dropped
	let run = 0;

	const clear = () => {
		if (timer !== undefined) clearTimeout(timer);
		timer = undefined;
	};

	function settle(p: Purchase) {
		clear();
		state = 'settled';
		onDone?.(p);
	}

	function start(id: string, first?: Purchase | null) {
		clear();
		const mine = ++run;
		const began = Date.now();
		purchase = first ?? null;
		if (first && purchaseSettled(first)) {
			settle(first);
			return;
		}
		state = 'watching';
		const tick = async () => {
			try {
				const p = await read(id);
				if (mine !== run) return;
				purchase = p;
				if (purchaseSettled(p)) return settle(p);
			} catch {
				if (mine !== run) return;
				// a read that failed is tried again until the time is up
			}
			if (Date.now() - began >= timeoutMs) {
				state = 'timed-out';
				onDone?.(purchase);
				return;
			}
			timer = setTimeout(() => void tick(), intervalMs);
		};
		timer = setTimeout(() => void tick(), intervalMs);
	}

	return {
		get purchase() {
			return purchase;
		},
		get state() {
			return state;
		},
		start,
		stop() {
			run++;
			clear();
			if (state === 'watching') state = 'idle';
		}
	};
}
