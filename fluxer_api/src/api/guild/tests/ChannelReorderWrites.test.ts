// SPDX-License-Identifier: AGPL-3.0-or-later

import {createTestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {ChannelDataRepository} from '@app/api/channel/repositories/ChannelDataRepository';
import {createChannel, createGuild, getGuildChannels} from '@app/api/guild/tests/GuildTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {NoopGatewayService} from '@app/api/test/NoopGatewayService';
import {HTTP_STATUS} from '@app/api/test/TestConstants';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {ChannelTypes} from '@fluxer/constants/src/ChannelConstants';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

describe('Guild channel reorder writes', () => {
	let harness: ApiTestHarness;
	beforeEach(async () => {
		harness = await createApiTestHarness();
	});
	afterEach(async () => {
		vi.restoreAllMocks();
		await harness?.shutdown();
	});

	async function setup() {
		const owner = await createTestAccount(harness);
		const guild = await createGuild(harness, owner.token, 'reorder');
		const category = await createChannel(harness, owner.token, guild.id, 'cat', ChannelTypes.GUILD_CATEGORY);
		const ids: Array<string> = [];
		for (let i = 0; i < 4; i++) ids.push((await createChannel(harness, owner.token, guild.id, `c${i}`)).id);
		return {owner, guild, category, ids};
	}

	function spies() {
		const upsert = vi.spyOn(ChannelDataRepository.prototype, 'upsert');
		const dispatch = vi.spyOn(NoopGatewayService.prototype, 'dispatchGuild');
		const bulk = () => dispatch.mock.calls.filter(([p]) => p.event === 'CHANNEL_UPDATE_BULK').length;
		return {upsert, bulk};
	}

	test('rejects a channel listed more than once and writes nothing', async () => {
		const {owner, guild, ids} = await setup();
		const {upsert, bulk} = spies();
		await createBuilder(harness, owner.token)
			.patch(`/guilds/${guild.id}/channels`)
			.body([
				{id: ids[0], position: 100},
				{id: ids[0], position: 0},
			])
			.expect(HTTP_STATUS.BAD_REQUEST)
			.execute();
		expect(upsert).not.toHaveBeenCalled();
		expect(bulk()).toBe(0);
	});

	test('writes each changed channel once and dispatches once for a batch', async () => {
		const {owner, guild, category, ids} = await setup();
		const {upsert, bulk} = spies();
		await createBuilder(harness, owner.token)
			.patch(`/guilds/${guild.id}/channels`)
			.body(ids.map((id) => ({id, parent_id: category.id, position: 0})))
			.expect(HTTP_STATUS.NO_CONTENT)
			.execute();
		const written = upsert.mock.calls.map(([row]) => row.channel_id.toString());
		expect(new Set(written).size).toBe(written.length);
		expect(bulk()).toBe(1);
		const children = (await getGuildChannels(harness, owner.token, guild.id))
			.filter((channel) => channel.parent_id === category.id)
			.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
		expect(children.map((channel) => channel.id)).toEqual([...ids].reverse());
	});

	test('writes nothing when the batch leaves the layout as it was', async () => {
		const {owner, guild, ids} = await setup();
		await createBuilder(harness, owner.token)
			.patch(`/guilds/${guild.id}/channels`)
			.body([{id: ids[3], position: 100}])
			.expect(HTTP_STATUS.NO_CONTENT)
			.execute();
		const {upsert, bulk} = spies();
		await createBuilder(harness, owner.token)
			.patch(`/guilds/${guild.id}/channels`)
			.body([{id: ids[3], position: 100}])
			.expect(HTTP_STATUS.NO_CONTENT)
			.execute();
		expect(upsert).not.toHaveBeenCalled();
		expect(bulk()).toBe(0);
	});
});
