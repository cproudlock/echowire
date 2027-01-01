// SPDX-License-Identifier: AGPL-3.0-or-later

// Echowire: account deletion removes animated images.

import {createTestAccount, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {Config} from '@app/api/Config';
import {getGifDataUrl, VALID_GIF_BASE64} from '@app/api/emoji/tests/EmojiTestUtils';
import {ensureSessionStarted} from '@app/api/message/tests/MessageTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {
	deleteAccount,
	grantPremium,
	setPendingDeletionAt,
	triggerDeletionWorker,
	updateAvatar,
	updateBanner,
	waitForDeletionCompletion,
} from '@app/api/user/tests/UserTestUtils';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';

describe('account deletion', () => {
	let harness: ApiTestHarness;
	beforeEach(async () => {
		harness = await createApiTestHarness();
	});
	afterEach(async () => {
		await harness.shutdown();
	});

	async function stored(account: TestAccount): Promise<Array<string>> {
		const lists = await Promise.all(
			['avatars', 'banners'].map((prefix) =>
				harness.storageService.listObjects({bucket: Config.s3.buckets.cdn, prefix: `${prefix}/${account.userId}/`}),
			),
		);
		return lists.flat().map((object) => object.key);
	}

	it('deletes an animated avatar and banner with the account', async () => {
		const account = await createTestAccount(harness);
		await ensureSessionStarted(harness, account.token);
		await grantPremium(harness, account.userId, 2);
		await updateAvatar(harness, account.token, getGifDataUrl(VALID_GIF_BASE64));
		await updateBanner(harness, account.token, getGifDataUrl(VALID_GIF_BASE64));
		expect(await stored(account)).toHaveLength(2);

		await deleteAccount(harness, account.token, account.password);
		await setPendingDeletionAt(harness, account.userId, new Date(Date.now() - 60000));
		await triggerDeletionWorker(harness);
		await waitForDeletionCompletion(harness, account.userId);

		expect(await stored(account)).toEqual([]);
	});
});
