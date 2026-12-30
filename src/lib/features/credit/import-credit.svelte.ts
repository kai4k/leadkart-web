/**
 * An import's credits applied for every party: one confirm of the preview's fingerprint, then the follow-ups Go asks
 * for. A confirm stops starting parties after about six seconds and answers `remaining_parties` with `next_fingerprint`;
 * the run confirms that one too, under a new command id, until Go answers neither (each confirm tries at least one
 * party, so it always goes on). It sums what every answer did, says how many parties are done and how many are left,
 * and `stop()` ends it after the confirm in flight.
 *
 * What a failure means: a first confirm Go refuses (a fingerprint that is not the preview's, or nothing left to apply)
 * is `refused`, and the screen reads the preview again; a follow-up that finds nothing left (someone settled the rest)
 * is the run finished. Any other failure (the network, a server error) stops the run as `failed` with the counts kept,
 * and never sends again by itself: what was applied is no longer proposed, so a new preview applies only the rest.
 */
import { ApiError, ValidationError } from '#lib/api/api-errors.ts';
import type { ApplyImportCreditsResponse } from './schemas';

type ImportCreditRunState = 'idle' | 'running' | 'stopped' | 'failed' | 'refused' | 'done';

type SkippedParty = ApplyImportCreditsResponse['skipped'][number];

export interface ImportCreditRun {
	readonly state: ImportCreditRunState;
	/** parties applied, summed over the confirms */
	readonly applied: number;
	/** credit entries written */
	readonly applications: number;
	readonly amountPaise: number;
	readonly skipped: readonly SkippedParty[];
	/** parties not reached yet, as Go last said */
	readonly remaining: number;
	/** applied and skipped: the parties settled so far */
	readonly done: number;
	/** the parties of the run: settled and still to do */
	readonly total: number;
	/** what ended it when it `failed` */
	readonly error: unknown;
	start(fingerprint: string, parties: number): Promise<void>;
	stop(): void;
	/** back to `idle`, the counts cleared (a new preview) */
	reset(): void;
}

/** Go's refusal of a confirm: a fingerprint that is not a preview's (422 on it), or nothing left to apply (409). */
const refusedByGo = (error: unknown): boolean =>
	error instanceof ApiError &&
	(error.code === 'nothing_to_apply' ||
		(error instanceof ValidationError && 'fingerprint' in error.fields));

export function createImportCreditRun(o: {
	apply: (fingerprint: string, commandId: string) => Promise<ApplyImportCreditsResponse>;
	newId?: () => string;
}): ImportCreditRun {
	const newId = o.newId ?? (() => crypto.randomUUID());
	let state = $state<ImportCreditRunState>('idle');
	let applied = $state(0);
	let applications = $state(0);
	let amountPaise = $state(0);
	let skipped = $state.raw<readonly SkippedParty[]>([]);
	let remaining = $state(0);
	let parties = $state(0);
	let error = $state.raw<unknown>();
	let stopping = false;

	function reset() {
		state = 'idle';
		applied = applications = amountPaise = remaining = parties = 0;
		skipped = [];
		error = undefined;
		stopping = false;
	}

	return {
		get state() {
			return state;
		},
		get applied() {
			return applied;
		},
		get applications() {
			return applications;
		},
		get amountPaise() {
			return amountPaise;
		},
		get skipped() {
			return skipped;
		},
		get remaining() {
			return remaining;
		},
		get done() {
			return applied + skipped.length;
		},
		get total() {
			return Math.max(parties, applied + skipped.length + remaining);
		},
		get error() {
			return error;
		},
		reset,
		stop() {
			if (state === 'running') stopping = true;
		},
		async start(fingerprint, count) {
			if (state === 'running') return;
			reset();
			state = 'running';
			parties = count;
			remaining = count;
			let next: string | undefined = fingerprint;
			let first = true;
			while (next !== undefined) {
				let answer: ApplyImportCreditsResponse;
				try {
					answer = await o.apply(next, newId());
				} catch (e) {
					if (refusedByGo(e)) {
						// nothing left on a follow-up is the run finished; on the first confirm it is a stale preview
						state = first ? 'refused' : 'done';
						if (!first) remaining = 0;
						else error = e;
						return;
					}
					error = e;
					state = 'failed';
					return;
				}
				first = false;
				applied += answer.applied_parties;
				applications += answer.applications;
				amountPaise += answer.amount_paise;
				skipped = [...skipped, ...answer.skipped];
				remaining = answer.remaining_parties ?? 0;
				next = answer.next_fingerprint;
				if (next !== undefined && stopping) {
					state = 'stopped';
					return;
				}
			}
			state = 'done';
		}
	};
}
