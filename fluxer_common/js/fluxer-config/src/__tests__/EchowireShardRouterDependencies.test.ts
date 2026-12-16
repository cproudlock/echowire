// SPDX-License-Identifier: AGPL-3.0-or-later

import {composeService, serviceNames} from '@fluxer/config/src/__tests__/SelfHostingCompose';
import {isConfigObject} from '@fluxer/config/src/config_loader/ConfigObject';
import {describe, expect, test} from 'vitest';

function dependencies(name: string): Record<string, unknown> {
	const dependsOn = composeService(name).depends_on;
	return isConfigObject(dependsOn) ? dependsOn : {};
}

describe('services wait for the router, not only the shard', () => {
	test('a service that waits on a shard also waits on its router being healthy', () => {
		const missing: Array<string> = [];
		for (const name of serviceNames) {
			const deps = dependencies(name);
			for (const dep of Object.keys(deps)) {
				if (!dep.endsWith('-shard')) continue;
				const router = dep.slice(0, -'-shard'.length);
				if (!serviceNames.includes(router)) continue;
				const entry = deps[router];
				if (!isConfigObject(entry) || entry.condition !== 'service_healthy') missing.push(`${name} -> ${router}`);
			}
		}
		expect(missing).toEqual([]);
	});

	test('the worker cron cannot call svc.snowflakes before the router listens', () => {
		expect(dependencies('worker')).toMatchObject({snowflakes: {condition: 'service_healthy'}});
	});
});
