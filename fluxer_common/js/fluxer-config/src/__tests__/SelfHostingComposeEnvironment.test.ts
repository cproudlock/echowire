// SPDX-License-Identifier: AGPL-3.0-or-later

import {serviceEnvironment, serviceNames} from '@fluxer/config/src/__tests__/SelfHostingCompose';
import {NAMED_FLUXER_ENV_NAMES} from '@fluxer/config/src/config_loader/EnvironmentOverrides';
import {describe, expect, test} from 'vitest';

const API_SETTINGS_NOT_FORWARDED: Record<string, string> = {
	FLUXER_VOICE_DIRECT_TURN_URLS: 'direct calls for the new voice engine, which this stack leaves off',
	FLUXER_VOICE_DIRECT_TURN_SECRET: 'direct calls for the new voice engine, which this stack leaves off',
	FLUXER_VOICE_DIRECT_TURN_STUN_URLS: 'direct calls for the new voice engine, which this stack leaves off',
	// Echowire: added by upstream between 2026-12-04 and 2026-12-15, not passed by our compose. The
	// loader default applies; the media proxy key rings fall back to FLUXER_MEDIA_PROXY_SECRET_KEY.
	FLUXER_API_ADMIN_SESSION_TOKENS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_API_ADMIN_KEY_MAX_DAYS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_API_ADMIN_SERVICE_KEY_IDS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_OPERATOR_SOCKET_ENABLED: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_MEDIA_PROXY_INTERNAL_KEYS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_MEDIA_PROXY_URL_SIGNING_KEYS:
		'upstream setting added after this stack was written; the loader default applies',
	FLUXER_ADMIN_SESSION_TTL_HOURS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_ADMIN_SSO_SUBJECTS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_ADMIN_SSO_MAX_AUTH_AGE_SECONDS:
		'upstream setting added after this stack was written; the loader default applies',
	FLUXER_EMAIL_SENDGRID_WEBHOOK_PUBLIC_KEY:
		'upstream setting added after this stack was written; the loader default applies',
	FLUXER_EMAIL_SMTP_HEADERS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_DEFAULT_CURRENCY: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_COUNTRY_CURRENCIES: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_PAYMENT_METHODS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_AUTOMATIC_TAX: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_TAX_ID_COLLECTION: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_TERMS_CONSENT_REQUIRED:
		'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_ADAPTIVE_PRICING: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_STRIPE_CHECKOUT_NOTICES: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_BILLING_EMAILS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_BILLING_SELLER_LINE: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_BILLING_SELLER_ADDRESS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_BILLING_SELLER_DETAILS: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_BILLING_SELLER_EMAIL: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_PREMIUM_LIFETIME_GIFT_CODES: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_PREMIUM_PRODUCT_NAME: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_PREMIUM_INFO_URL: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_PREMIUM_UPI_MANDATE_DESCRIPTION:
		'upstream setting added after this stack was written; the loader default applies',
	FLUXER_DISCOVERY_APPLICATIONS_PAUSED:
		'upstream setting added after this stack was written; the loader default applies',
	// Echowire: added by upstream up to 2026-12-28; unset keeps admin routes on the public port and the
	// default SSO session lifetime.
	FLUXER_API_ADMIN_PORT: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_API_ADMIN_ON_PUBLIC_PORT: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_SSO_SESSION_LIFETIME_MODE: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_SSO_SESSION_LIFETIME_DAYS: 'upstream setting added after this stack was written; the loader default applies',
	// Echowire: added by upstream 6c7fd85eb (#5049); API keys stay enabled and service accounts stay off.
	FLUXER_API_ADMIN_KEYS_ENABLED: 'upstream setting added after this stack was written; the loader default applies',
	FLUXER_API_ADMIN_SERVICE_ACCOUNTS_FILE:
		'upstream setting added after this stack was written; the loader default applies',
	// Echowire: added by upstream fa41fdb62 (#setup seeding), not passed by our compose.
	FLUXER_SSO_ENABLED: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_ENFORCED: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_AUTO_PROVISION: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_ISSUER: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_CLIENT_ID: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_CLIENT_SECRET: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_SCOPE: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_DISPLAY_NAME: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_SSO_ALLOWED_DOMAINS: 'upstream fluxerd seeds SSO from settings; this stack configures SSO in the admin panel',
	FLUXER_INSTALL_METHOD: 'shown in the setup screen; set by fluxerd and rexctl installs, unset means compose',
	FLUXER_SETUP_COMMAND:
		'shown in the setup screen; set by fluxerd and rexctl installs, this instance is already set up',
	FLUXER_CASSANDRA_HOSTS: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_PORT: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_KEYSPACE: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_LOCAL_DC: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_USERNAME: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_PASSWORD: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_CONSISTENCY: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_SERIAL_CONSISTENCY: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_CAPTURE_MODE: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_CAPTURE_NATS_URL: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_CAPTURE_AUTH_TOKEN: 'the stack runs Postgres only',
	FLUXER_CASSANDRA_CAPTURE_STREAM: 'the stack runs Postgres only',
	FLUXER_API_WORKER_MODE: 'the one worker container runs every lane',
	FLUXER_API_WORKER_LANE: 'the one worker container runs every lane',
	FLUXER_API_WORKER_TASK: 'the one worker container runs every lane',
	FLUXER_API_WORKER_ENABLE_CRON_SCHEDULER: 'the one worker container hosts cron',
	FLUXER_API_WORKER_METRICS_PORT: 'the stack scrapes no worker metrics',
	FLUXER_API_METRICS_PORT: 'the stack scrapes no api metrics',
	FLUXER_S3_STORE_ID: 'the stack has one object store, no fallback store',
	FLUXER_S3_DUAL_STORE_ENABLED: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_READS_ENABLED: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_STORE_ID: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_ENDPOINT: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_PUBLIC_ENDPOINT: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_FORCE_PATH_STYLE: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_REGION: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_ACCESS_KEY_ID: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_SECRET_ACCESS_KEY: 'the stack has one object store, no fallback store',
	FLUXER_S3_FALLBACK_BUCKET_MAP: 'the stack has one object store, no fallback store',
	FLUXER_RELAX_REGISTRATION_RATE_LIMITS: 'test and development only',
	FLUXER_API_MAX_CONCURRENT_FORM_UPLOADS: 'the default of 16 fits the one api container',
	FLUXER_ADMIN_SSO_ISSUER: 'admin single sign-on is not configured: the admin panel keeps its own login',
	FLUXER_ADMIN_SSO_CLIENT_ID: 'admin single sign-on is not configured: the admin panel keeps its own login',
	FLUXER_DISABLE_RATE_LIMITS: 'test and development only',
	FLUXER_TEST_MODE_ENABLED: 'test and development only',
	FLUXER_EMAIL_SUPPORT_ALERT_EMAIL: 'optional billing support alert address; the stack sells nothing',
	FLUXER_AGE_POLICY_ENABLED: 'off for a self-hosted instance unless regions are set; the stack sets none',
	FLUXER_AGE_POLICY_RESTRICTED_REGIONS: 'no age restricted regions are configured for this stack',
	FLUXER_TEST_HARNESS_TOKEN: 'test and development only',
	FLUXER_VALIDATE_RESPONSES: 'test and development only',
	FLUXER_KV_POSTGRES_MAX_CONNECTIONS: 'the stack keeps key-value data in Valkey, not Postgres',
	FLUXER_KV_POSTGRES_MAX_BYTES: 'the stack keeps key-value data in Valkey, not Postgres',
	FLUXER_STORAGE_BACKEND: 'the stack stores objects in S3; the default backend is s3',
	FLUXER_STORAGE_ROOT: 'only the filesystem storage backend reads it; the stack uses s3',
	FLUXER_STORAGE_UPLOADS_TTL: 'only the filesystem storage backend reads it; the stack uses s3',
	FLUXER_STORAGE_READ_ONLY: 'the stack never mounts its storage read-only',
	FLUXER_API_HOST: 'the api container binds the compose default; only the single-process runtime sets it',
	// Echowire: fork-only settings the shipped self-hosting stack does not offer.
	FLUXER_S3_BUCKET_DOWNLOADS: 'downloads fall back to the main bucket unless overridden',
	FLUXER_S3_DOWNLOADS_ENDPOINT: 'downloads fall back to the main bucket unless overridden',
	FLUXER_S3_DOWNLOADS_PUBLIC_ENDPOINT: 'downloads fall back to the main bucket unless overridden',
	FLUXER_S3_DOWNLOADS_REGION: 'downloads fall back to the main bucket unless overridden',
	FLUXER_S3_DOWNLOADS_FORCE_PATH_STYLE: 'downloads fall back to the main bucket unless overridden',
	FLUXER_S3_DOWNLOADS_ACCESS_KEY_ID: 'downloads fall back to the main bucket unless overridden',
	FLUXER_S3_DOWNLOADS_SECRET_ACCESS_KEY: 'downloads fall back to the main bucket unless overridden',
	FLUXER_API_PRESIGNED_DOWNLOADS_ENABLED: 'set on this instance, not through the shipped stack',
	FLUXER_API_ADDITIONAL_CORS_ORIGINS: 'set on this instance, not through the shipped stack',
	FLUXER_API_DISCOVERY_PUBLIC_ENDPOINT:
		'discovery lists FLUXER_API_ENDPOINT as api_public unless a separate address is set; the shipped stack offers none',
	FLUXER_API_DISCOVERY_TRANSPORT_ENDPOINT:
		'discovery omits api_transport unless a separate transport address is set, which only the hosted service needs; the shipped stack offers none',
	FLUXER_API_DESKTOP_GITHUB_REDIRECT_COUNTRIES: 'set on this instance, not through the shipped stack',
	FLUXER_API_AUTOMATED_MESSAGE_DELETION_DELAY_DAYS: 'automated account actions run only on the hosted service',
	// Echowire: Operator Pass, the labs guild and payment dispute closure belong to the hosted service.
	FLUXER_PAYMENT_DISPUTE_CLOSURE_EFFECTIVE_AT: 'run only by the hosted service',
	...Object.fromEntries(
		NAMED_FLUXER_ENV_NAMES.filter((name) => name.startsWith('FLUXER_OPERATOR_PASS_')).map((name) => [
			name,
			'Operator Pass is sold only by the hosted service',
		]),
	),
	...Object.fromEntries(
		NAMED_FLUXER_ENV_NAMES.filter((name) =>
			['FLUXER_APP_STORE_', 'FLUXER_GOOGLE_PLAY_', 'FLUXER_STORE_BILLING_'].some((prefix) => name.startsWith(prefix)),
		).map((name) => [name, 'in-app purchases are sold only by the hosted service']),
	),
};

const INPUT_NAMES: Record<string, string> = {
	FLUXER_BASE_DOMAIN: 'FLUXER_DOMAIN',
	FLUXER_POSTGRES_PASSWORD: 'POSTGRES_PASSWORD',
	FLUXER_SEARCH_API_KEY: 'MEILI_MASTER_KEY',
	FLUXER_S3_ACCESS_KEY_ID: 'FLUXER_S3_ACCESS_KEY',
	FLUXER_S3_SECRET_ACCESS_KEY: 'FLUXER_S3_SECRET_KEY',
	FLUXER_LIVEKIT_API_KEY: 'LIVEKIT_API_KEY',
	FLUXER_LIVEKIT_API_SECRET: 'LIVEKIT_API_SECRET',
	POSTGRES_DB: 'FLUXER_POSTGRES_DATABASE',
	POSTGRES_USER: 'FLUXER_POSTGRES_USERNAME',
	MEILI_ENV: 'FLUXER_MEILISEARCH_ENV',
	MEILI_NO_ANALYTICS: 'FLUXER_MEILISEARCH_NO_ANALYTICS',
	MEILI_MAX_INDEXING_MEMORY: 'FLUXER_MEILISEARCH_MAX_INDEXING_MEMORY',
	MEILI_MAX_INDEXING_THREADS: 'FLUXER_MEILISEARCH_MAX_INDEXING_THREADS',
	GOMEMLIMIT: 'FLUXER_SEAWEEDFS_GOMEMLIMIT',
	WEED_MASTER_VOLUME_GROWTH_COPY_1: 'FLUXER_SEAWEEDFS_VOLUME_GROWTH',
	LIVEKIT_KEYS: 'LIVEKIT_API_KEY',
	NODE_EXTRA_CA_CERTS: 'FLUXER_NODE_EXTRA_CA_CERTS',
};

const OWN_POOL_SIZES = new Set(['api', 'worker', 'users-shard', 'messages-shard']);

const INTERPOLATION = /^\$\{([A-Z][A-Z0-9_]*)/u;

function inputName(service: string, key: string): string {
	if (key === 'FLUXER_POSTGRES_MAX_CONNECTIONS' && OWN_POOL_SIZES.has(service)) {
		return `FLUXER_${service.toUpperCase().replace('-', '_')}_POSTGRES_MAX_CONNECTIONS`;
	}
	return INPUT_NAMES[key] ?? key;
}

function forwardedEntries(): Array<{service: string; key: string; name: string}> {
	return serviceNames.flatMap((service) =>
		Object.entries(serviceEnvironment(service)).flatMap(([key, value]) => {
			const match = INTERPOLATION.exec(value.trim());
			if (match == null) {
				return [];
			}
			return [{service, key, name: match[1]}];
		}),
	);
}

describe('the shipped compose stack forwards settings from .env', () => {
	test('the api is handed every setting its config loader reads', () => {
		const api = serviceEnvironment('api');
		const missing = NAMED_FLUXER_ENV_NAMES.filter((name) => !(name in api) && !(name in API_SETTINGS_NOT_FORWARDED));
		expect(missing).toEqual([]);
		expect(Object.keys(API_SETTINGS_NOT_FORWARDED).filter((name) => !NAMED_FLUXER_ENV_NAMES.includes(name))).toEqual(
			[],
		);
	});

	test('every forwarded setting is read from .env under the name the operator sets', () => {
		const renamed = forwardedEntries()
			.filter(({service, key, name}) => name !== inputName(service, key))
			.map(({service, key, name}) => `${service}.${key} reads ${name}`);
		expect(renamed).toEqual([]);
	});

	test.each(['FLUXER_REPORT_RETENTION_DAYS', 'FLUXER_REPORT_RETENTION_DRY_RUN'])(
		'the worker is handed %s and gets no value when .env leaves it out',
		(name) => {
			expect(serviceEnvironment('worker')[name]).toBe(`\${${name}:-}`);
		},
	);
});
