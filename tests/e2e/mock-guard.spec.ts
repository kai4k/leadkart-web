import { assertNoUnregisteredCalls, expect, test } from './helpers/test';
import { registerMock, resetMock } from './helpers/mock';
import { mockOrigin } from './helpers/worker-ports';

const MOCK_BASE = mockOrigin();

test.describe('mock guard: an unregistered call fails the test that triggered it', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test.describe('a call provoked on purpose', () => {
		// these tests make the one unanswered call themselves and check it
		test.use({ unanswered: ['GET /api/v1/never/registered'] });

		test('an unanswered call is reported', async () => {
			const resp = await fetch(`${MOCK_BASE}/api/v1/never/registered`);
			expect(resp.status).toBe(404);
			await expect(assertNoUnregisteredCalls()).rejects.toThrow(/GET \/api\/v1\/never\/registered/);
		});

		test('a call the spec names passes; any other still fails', async () => {
			await fetch(`${MOCK_BASE}/api/v1/never/registered`);
			await assertNoUnregisteredCalls(undefined, ['GET /api/v1/never/registered']);
			await expect(
				assertNoUnregisteredCalls(undefined, ['POST /api/v1/never/registered'])
			).rejects.toThrow(/GET \/api\/v1\/never\/registered/);
		});

		test('a name that was never called fails too', async () => {
			await expect(
				assertNoUnregisteredCalls(undefined, ['GET /api/v1/never/registered'])
			).rejects.toThrow(/never called/);
			await fetch(`${MOCK_BASE}/api/v1/never/registered`);
		});
	});

	test('a registered call is not', async () => {
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: { users: [], has_more: false }
		});
		await fetch(`${MOCK_BASE}/api/v1/users`);
		await assertNoUnregisteredCalls();
	});

	test('reset clears the record', async () => {
		await fetch(`${MOCK_BASE}/api/v1/never/registered`);
		await resetMock();
		await assertNoUnregisteredCalls();
	});
});
