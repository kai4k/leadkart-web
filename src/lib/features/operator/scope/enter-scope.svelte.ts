/**
 * `createEnterScope`: THE entry into a company for LeadKart staff (ADR 0076 P3), created once by each surface that
 * offers it (the tenants list, a person's page, the command palette) and rendered with `<EnterScopeDialog {entry} />`.
 *
 *   const enter = createEnterScope();
 *   <Button onclick={() => enter.start(tenant)} loading={enter.entering?.slug === tenant.slug}>…
 *
 * `start(company)` is the only way in, and a user action calls it; nothing is written from an effect:
 *   - unsaved input on the page is asked about first (entering a company moves the page);
 *   - the operator's own company is entered at once with the slug alone (Go asks no reason there; this only
 *     chooses what to ASK, the BFF decides "own" again by tenant id and refuses a reasonless entry elsewhere);
 *   - any other company opens the reason dialog, whose submit enters with the reason given.
 * One entry at a time: while one runs (`entering`), a second `start` or submit does nothing. The landing is the
 * scope page the entry opens on (the profile unless the caller asks for another).
 */
import { describeError } from '#lib/api/api-errors.ts';
import { toast } from '#lib/components/ui/index.ts';
import { createStepUp, session, type StepUp } from '#lib/features/auth/index.ts';
import { createDialogState, type DialogState } from '#lib/hooks/use-dialog-state.svelte.ts';
import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';
import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
import type { EnterScopeRequest } from './api';
import { enterScopeMutation } from './queries';
import { isOwnCompany, type EnterScopeTarget, type ScopeLanding } from './view-models';

/** The reason dialog's subject: the company, and where its entry lands. */
export interface PendingEntry {
	company: EnterScopeTarget;
	landing: ScopeLanding;
}

export interface EnterScope {
	/** The reason dialog (another company): open while it asks; its target is the company being asked about. */
	readonly dialog: DialogState<PendingEntry>;
	/** The second factor the dialog asks when the BFF answers `step_up_required`. */
	readonly stepUp: StepUp;
	/** The company whose entry is running (its call to the BFF and the move), else null. */
	readonly entering: EnterScopeTarget | null;
	/** Enter `company`. False when nothing started: an entry is already running, or the user kept unsaved input. */
	start(company: EnterScopeTarget, landing?: ScopeLanding): boolean;
	/** The reason dialog's submit: enter its company with `reason`. Throws the BFF's refusal (shown in the dialog). */
	submit(reason: string): Promise<void>;
}

export function createEnterScope(): EnterScope {
	const mutation = enterScopeMutation();
	const dialog = createDialogState<PendingEntry>();
	// The dialog shows a refusal itself only while it is open: detach the observer when it opens or closes.
	useResetOnChange(() => dialog.open, mutation);
	const stepUp = createStepUp();
	useResetOnChange(() => dialog.open, stepUp);
	let entering = $state<EnterScopeTarget | null>(null);

	async function enter(
		company: EnterScopeTarget,
		request: EnterScopeRequest,
		landing: ScopeLanding
	) {
		entering = company;
		try {
			await mutation.mutateAsync({ request, landing });
		} finally {
			entering = null;
		}
	}

	return {
		dialog,
		stepUp,
		get entering() {
			return entering;
		},
		start(company, landing = 'operator/scope/profile') {
			if (entering !== null || !confirmLeave()) return false;
			if (!isOwnCompany(company, session.capabilities?.tenant_slug)) {
				dialog.show({ company, landing });
				return true;
			}
			// No dialog renders this failure inline, so it is said here.
			void enter(company, { slug: company.slug }, landing).catch((error: unknown) =>
				toast.error(describeError(error))
			);
			return true;
		},
		async submit(reason) {
			const pending = dialog.target;
			if (pending === null || entering !== null) return;
			await stepUp.watch(() => {
				// the BFF steps up with the code and enters in the one call
				const code = stepUp.answer();
				return enter(
					pending.company,
					{ slug: pending.company.slug, reason, ...(code ? { code } : {}) },
					pending.landing
				);
			});
		}
	};
}
