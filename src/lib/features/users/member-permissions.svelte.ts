import { ACTION, isBelowAdminTier, session } from '#lib/features/auth/index.ts';
import { offers } from '#lib/api/impersonation-offered-actions.ts';

/**
 * What the caller may do to a team member, by the permission each Go route needs
 * (`ACTION` in auth/permissions.ts, one rule everywhere). Reactive getters over the session:
 * an action is shown when its permission is held, and Go's per-target refusal
 * (`insufficient_rank`, `self_modification_forbidden`, ...) is rendered through the copy map;
 * the UI does not predict rank outcomes. One factory for the list, the detail page and its tabs.
 */
export function createMemberPermissions() {
	const may = (rule: readonly string[]): boolean => session.canAny(...rule);
	return {
		get create() {
			return may(ACTION.userCreate);
		},
		/** Import team members from a file, and read the company's past imports (Go's `identity.users.import`). */
		get import() {
			return may(ACTION.userImport);
		},
		/** Profile edit, set / remove manager. */
		get update() {
			return may(ACTION.userUpdate);
		},
		/** Set a member's joining date and employment type. */
		get employment() {
			return may(ACTION.userEmployment);
		},
		/** The roles drawer assigns and revokes: either route is reason enough to open it. */
		get manageRoles() {
			return may(ACTION.roleAssign) || may(ACTION.roleRevoke);
		},
		get assignRoles() {
			return may(ACTION.roleAssign);
		},
		get revokeRoles() {
			return may(ACTION.roleRevoke);
		},
		/**
		 * Go's `PATCH /v1/users/{id}/permission-overrides` REPLACES the whole set and needs the `overrides_version` of
		 * the read it was made from: the panel reads the member first (`GET /v1/users/{id}` sends the overrides only
		 * to a caller who may act on that member) and seeds the form from it.
		 */
		get overrides() {
			return may(ACTION.userOverrides);
		},
		/**
		 * A leaver's leads are handed over by someone who may assign leads (`crm.leads.assign`) AND read them
		 * (`crm.leads.read`: the handover page lists the leaver's leads before it moves them).
		 */
		get handoverLeads() {
			return may(ACTION.leadAssign) && may(ACTION.leadRead);
		},
		/** Their open tasks are handed over the same way: `tasks.work_items.reassign` and `tasks.work_items.read`. */
		get handoverTasks() {
			return may(ACTION.taskReassign) && may(ACTION.taskRead);
		},
		/** The handover page is worth opening for either kind of work. */
		get handover() {
			return this.handoverLeads || this.handoverTasks;
		},
		/**
		 * Change a member's sign-in email or reset their password (ADR 0078): `identity.users.update` at the Administrator
		 * tier or above, and never in an impersonation session. Whose account (not the caller's own, an active member, a
		 * lower rank, not an owner's) is Go's call per target, said by the dialog that asked.
		 */
		get recoverAccounts() {
			const caps = session.capabilities;
			return (
				may(ACTION.userUpdate) &&
				caps !== null &&
				offers(caps, 'PUT /v1/users/{userId}/email') &&
				offers(caps, 'POST /v1/users/{userId}/password-resets') &&
				!isBelowAdminTier(caps.rank)
			);
		},
		/**
		 * Set another member's mobile (lane OW): `identity.users.update` at the Administrator tier or above, or LeadKart
		 * staff in the company's scope with the platform equivalent; below the tier Go answers `admin_tier_required`.
		 */
		setMobileIn(scope: 'own' | 'operator'): boolean {
			const caps = session.capabilities;
			if (!may(ACTION.userUpdate) || caps === null) return false;
			return scope === 'operator' || !isBelowAdminTier(caps.rank);
		},
		get deactivate() {
			return may(ACTION.userDeactivate);
		},
		/** Switch a member off: the same permission as marking them as left (`identity.users.deactivate`). */
		get switchOff() {
			return this.deactivate;
		},
		/** Activate switched-off members in this company: who may bring a member back here at all (the target's rule is Go's). */
		activateIn(scope: 'own' | 'operator'): boolean {
			return this.mayReturnIn(scope) && offers(session.capabilities, 'POST /v1/users/activations');
		},
		/**
		 * The mark-as-left dialog's "Someone else" names a receiver through the assignee search (`GET /v1/users/search`),
		 * which needs `crm.leads.assign` and is bounded by the caller's lead scope: offered only to a caller who may
		 * search (LVR-I9; Go checks the receiver's permissions and the caller's write scope again).
		 */
		get pickReceiver() {
			return may(ACTION.leadAssign);
		},
		get reactivate() {
			return may(ACTION.userReactivate);
		},
		/**
		 * The part of bringing a leaver back that needs no target (ADR 0078, re-review 2: it issues a temporary password, so it
		 * is the reset's authority): from inside the company `users.reactivate` with the Administrator tier and `users.update`;
		 * as LeadKart staff in a company's scope (Go: `MayReturnMembersIn`) `platform.users.manage`; the company's own
		 * permission is not enough there. Whose account is the target's rule (rank, owner), Go's last.
		 */
		mayReactivateIn(scope: 'own' | 'operator'): boolean {
			return (
				this.mayReturnIn(scope) &&
				offers(session.capabilities, 'POST /v1/users/{userId}/reactivate')
			);
		},
		/** The authority to bring a member back, shared by activate and reactivate; each then asks `offers` for its own call. */
		mayReturnIn(scope: 'own' | 'operator'): boolean {
			return scope === 'operator'
				? may(ACTION.userReactivateAsStaff)
				: may(ACTION.userReactivate) && this.recoverAccounts;
		},
		/** Reactivating an owner from outside the company also needs `platform.tenants.ownership`. */
		get ownership() {
			return may(ACTION.tenantOwnership);
		},
		/**
		 * Go's super-user flag: from outside the company a super-admin member is a super user's only (Go `MayActOn`), and no
		 * permission says so. Like `isBlockedInTenantContext`, a literal Go rule that names the flag, not a shortcut.
		 */
		get superUser() {
			return session.capabilities?.is_super_user === true;
		}
	};
}
