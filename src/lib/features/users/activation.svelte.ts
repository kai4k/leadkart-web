/**
 * Activating switched-off members (ADR 0079): the chosen ones, in calls of at most 50, or every one, in calls until Go
 * says nothing remains. Go answers each temporary password once; they are kept here, in this factory's own state,
 * and nowhere else (not the query cache: the mutation is reset after each run, so its answer is dropped; not a URL,
 * `page.state`, storage, a log or a toast). A call that fails ends the run and keeps what the earlier calls
 * activated, so every password received is still shown. `clear` forgets them all.
 */
import type {
	ActivatedUserDto,
	ActivateUsersRequest,
	ActivateUsersResponse,
	SkippedUserDto
} from './types';

/** The most members one call names (Go's cap; `all_inactive` takes as many). */
const PER_CALL = 50;

export interface Activation {
	readonly running: boolean;
	/** A run ended and its result has not been cleared: the result is there to show. */
	readonly done: boolean;
	readonly activated: ActivatedUserDto[];
	readonly skipped: SkippedUserDto[];
	/** Switched-off members this caller may not activate (an "all" run). */
	readonly notAllowed: number;
	/** Switched-off members the last call of an "all" run left for later (Go's `remaining`; review M6). */
	readonly remaining: number;
	/**
	 * Leaving now would lose something (review I2): a run is in flight, or its result holds a temporary password nobody
	 * has closed (the passwords cannot be shown again).
	 */
	readonly unsaved: boolean;
	/** What stopped the run; what it activated before is kept. */
	readonly error: unknown | null;
	selected(ids: readonly string[]): Promise<void>;
	all(): Promise<void>;
	clear(): void;
}

export function createActivation(mutation: {
	mutateAsync: (req: ActivateUsersRequest) => Promise<ActivateUsersResponse>;
	reset: () => void;
}): Activation {
	let running = $state(false);
	let done = $state(false);
	let activated = $state.raw<ActivatedUserDto[]>([]);
	let skipped = $state.raw<SkippedUserDto[]>([]);
	let notAllowed = $state(0);
	let remaining = $state(0);
	let error = $state.raw<unknown | null>(null);

	function forget() {
		activated = [];
		skipped = [];
		notAllowed = 0;
		remaining = 0;
		error = null;
		done = false;
	}

	/**
	 * One call; what it did is added to the run. Go may skip a member again on a later call (or activate one it skipped
	 * before): each member is listed once, with what the latest call said about them.
	 */
	async function call(req: ActivateUsersRequest): Promise<ActivateUsersResponse> {
		const answer = await mutation.mutateAsync(req);
		const latest = [...answer.activated, ...answer.skipped].map((member) => member.membership_id);
		activated = [...activated, ...answer.activated];
		skipped = [...skipped.filter((s) => !latest.includes(s.membership_id)), ...answer.skipped];
		notAllowed = answer.not_allowed;
		remaining = answer.remaining;
		return answer;
	}

	/**
	 * The calls of one run; the first failure ends it and is kept. A run starts only from a clear state: never while
	 * one is in flight, and never over a result nobody has closed (its passwords would be lost unseen).
	 */
	async function run(calls: () => Promise<void>) {
		if (running || done) return;
		forget();
		running = true;
		try {
			await calls();
		} catch (err) {
			error = err;
		} finally {
			// the answers are copied here: the mutation lets go of the last one (gcTime 0 drops it)
			mutation.reset();
			running = false;
			done = true;
		}
	}

	return {
		get running() {
			return running;
		},
		get done() {
			return done;
		},
		get activated() {
			return activated;
		},
		get skipped() {
			return skipped;
		},
		get notAllowed() {
			return notAllowed;
		},
		get remaining() {
			return remaining;
		},
		get unsaved() {
			return (
				running ||
				(done && activated.some((a) => !a.person_existed && Boolean(a.temporary_password)))
			);
		},
		get error() {
			return error;
		},
		selected(ids) {
			return run(async () => {
				for (let i = 0; i < ids.length; i += PER_CALL) {
					await call({ membership_ids: ids.slice(i, i + PER_CALL), all_inactive: false });
				}
			});
		},
		all() {
			return run(async () => {
				// Go counts what it did not take in `remaining` (never the members this caller may not activate); a call
				// that activates nobody ends the run, so a member who stays switched off cannot make it spin
				for (;;) {
					const answer = await call({ membership_ids: null, all_inactive: true });
					if (answer.remaining === 0 || answer.activated.length === 0) return;
				}
			});
		},
		clear() {
			forget();
			mutation.reset();
		}
	};
}
