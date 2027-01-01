// SPDX-License-Identifier: AGPL-3.0-or-later

// Echowire: knowing an address must not be enough to lock its owner out.

import {createTestAccount, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {getConfig} from '@app/api/Config';
import {getInstanceConfigRepository} from '@app/api/middleware/ServiceSingletons';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';

const OWNER_IP = '127.0.0.1';

describe('email sign-in limits', () => {
	let harness: ApiTestHarness;
	let saved: {testModeEnabled: boolean; disableRateLimits: boolean};
	let owner: TestAccount;

	beforeEach(async () => {
		harness = await createApiTestHarness();
		owner = await createTestAccount(harness);
		await getInstanceConfigRepository().updateCaptchaConfig({provider: 'none'});
		const dev = getConfig().dev;
		saved = {testModeEnabled: dev.testModeEnabled, disableRateLimits: dev.disableRateLimits};
		expect((await login(owner.password, OWNER_IP)).status).toBe(200);
		dev.testModeEnabled = false;
		dev.disableRateLimits = false;
	});

	afterEach(async () => {
		Object.assign(getConfig().dev, saved);
		await harness.shutdown();
	});

	async function login(password: string, ip: string) {
		const response = await harness.requestJson({
			path: '/auth/login',
			method: 'POST',
			headers: {'x-forwarded-for': ip},
			body: {email: owner.email, password},
		});
		return {status: response.status};
	}

	it('does not let a few wrong passwords from elsewhere lock the owner out', async () => {
		for (let i = 1; i <= 6; i++) await login('WrongPassword123!', `203.0.113.${i}`);

		expect((await login(owner.password, OWNER_IP)).status).toBe(200);
	});

	it('still limits one source to five attempts', async () => {
		for (let i = 1; i <= 5; i++) expect((await login('WrongPassword123!', '203.0.113.9')).status).toBe(400);

		expect((await login(owner.password, '203.0.113.9')).status).toBe(429);
	});

	it('closes an attacked address to unknown networks but not to a known one', async () => {
		for (let source = 1; source <= 20; source++) {
			for (let i = 0; i < 5; i++) await login('WrongPassword123!', `198.51.100.${source}`);
		}

		expect((await login('WrongPassword123!', '203.0.113.20')).status).toBe(429);
		expect((await login(owner.password, '203.0.113.21')).status).toBe(429);
		expect((await login(owner.password, OWNER_IP)).status).toBe(200);
	});
});
