import { answered, asRecord, retryOptions, type Api } from './api.ts';
import { expect, liveApi, liveName, signedInAsOwnPerson, test } from './live-spec-actions.ts';
import { endImpersonation, impersonate, scopeFingerprint } from './flows.ts';

/**
 * The follow-ups worklist against the real Go (W3 lists 4, Task 4): a reminder made through Go is listed with its lead's
 * name and phone, rescheduled to a later time (Go answers the row), and done (it leaves the list). The file makes its own
 * lead; records are never deleted: the lead stays, named for the run, and its reminder ends sent.
 */
signedInAsOwnPerson(import.meta.filename);

const HOUR = 3_600_000;
// a mobile number no other run holds: the digits come from the clock
const phoneOf = () => `+919${String(Date.now() % 1_000_000_000).padStart(9, '0')}`;

test('a reminder is listed with its lead, rescheduled and done', async ({ page }) => {
	test.setTimeout(120_000);
	await impersonate(page);
	let api: Api | undefined;
	try {
		api = liveApi(page, await scopeFingerprint(page, '/settings/users'));
		const opts = retryOptions();
		const call = (method: 'GET' | 'POST', path: string, body?: unknown) =>
			answered(api!, method, path, body, opts);
		const name = liveName('follow-up-lead');
		const phone = phoneOf();

		const lead = asRecord(
			(
				await call('POST', '/api/v1/crm/leads', {
					contact_name: name,
					phone_e164: phone,
					pincode: '452001',
					city: 'Indore'
				})
			).body
		);
		const leadId = String(lead.id);
		const me = String(
			asRecord((await call('GET', '/api/v1/auth/me/capabilities')).body).membership_id
		);
		const dueAt = new Date(Date.now() + 2 * HOUR).toISOString();
		const made = asRecord(
			(
				await call('POST', `/api/v1/crm/leads/${leadId}/reminders`, {
					assigned_to_membership_id: me,
					due_at: dueAt,
					notes: 'Ask about the Azee order'
				})
			).body
		);
		const reminderId = String(made.reminder_id);

		// the row names its lead: the worklist needs no second read
		const listed = async () =>
			(asRecord((await call('GET', `/api/v1/crm/reminders?lead_id=${leadId}`)).body).items ??
				[]) as Array<Record<string, unknown>>;
		const row = (await listed()).find((r) => r.id === reminderId);
		expect(row?.lead_name).toBe(name);
		expect(row?.lead_phone_e164).toBe(phone);

		// moved later: Go answers the reminder as its row, with the new time
		const later = new Date(Date.now() + 30 * HOUR).toISOString();
		const moved = asRecord(
			(await call('POST', `/api/v1/crm/reminders/${reminderId}/reschedule`, { due_at: later })).body
		);
		expect(moved.id).toBe(reminderId);
		expect(new Date(String(moved.due_at)).getTime()).toBe(new Date(later).getTime());

		// the screen lists it under Upcoming
		await page.goto('/leads/followups?due=upcoming');
		await expect(page.getByTestId('follow-ups-list')).toContainText(name);

		// done: it leaves the list
		await call('POST', `/api/v1/crm/reminders/${reminderId}/sent`, {});
		expect((await listed()).some((r) => r.id === reminderId)).toBe(false);
	} finally {
		await endImpersonation(page);
	}
});
