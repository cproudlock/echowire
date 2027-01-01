// SPDX-License-Identifier: AGPL-3.0-or-later

// Echowire: a data export asks who is asking.

import {createTestAccount, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';

describe('data export confirmation', () => {
	let harness: ApiTestHarness;
	beforeEach(async () => {
		harness = await createApiTestHarness();
	});
	afterEach(async () => {
		await harness.shutdown();
	});

	async function request(account: TestAccount, path: string, body: Record<string, unknown>) {
		const response = await harness.requestJson({
			path,
			method: 'POST',
			headers: {authorization: account.token},
			body,
		});
		return {status: response.status, body: (await response.json()) as {code?: string; harvest_id?: string}};
	}

	for (const path of ['/users/@me/harvest', '/users/@me/harvest/filtered']) {
		it(`refuses POST ${path} without the password`, async () => {
			const account = await createTestAccount(harness);

			const bare = await request(account, path, {});
			expect(bare.status).toBe(403);
			expect(bare.body.code).toBe('SUDO_MODE_REQUIRED');
			const wrong = await request(account, path, {password: 'not-the-password-1'});
			expect(wrong.status).toBe(400);

			const proven = await request(account, path, {password: account.password});
			expect(proven.status).toBe(200);
			expect(proven.body.harvest_id).toBeDefined();
		});
	}
});
