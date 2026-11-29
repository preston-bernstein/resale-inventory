import { vi, expect, beforeEach, afterEach } from 'vitest';
import { apiFetch } from '../apiFetch';
import { recordSuspensionSignal } from '@/lib/connections';
import type { ListingInput } from '../types';
import { respond } from './apiResponses';
import { checkConnectionHealth, createListing } from '../amazon';
import { ConnectorPlatformError } from '../types';
import { buildElectronicsInput } from './playwrightListingBuilders';

// amazon.ts's transport dependency is apiFetch and its suspension-signal
// dependency is lib/connections.ts's recordSuspensionSignal -- both mocked
// at the module boundary so this file tests only amazon.ts's own
// gating/request-shaping/error-mapping/suspension-classification logic, not
// apiFetch.ts's retry/timeout behavior (apiFetch.test.ts) or
// lib/connections.ts's DB-backed transition logic (tests/api/kill-switch.test.ts).
vi.mock('../apiFetch', () => ({
  apiFetch: vi.fn(),
}));

vi.mock('@/lib/connections', () => ({
  recordSuspensionSignal: vi.fn(),
}));

export const DEFAULT_MARKETPLACE_ID = 'ATVPDKIKX0DER';

export const CLIENT_ID_VAR = 'AMAZON_LWA_CLIENT_ID';

export const CLIENT_SECRET_VAR = 'AMAZON_LWA_CLIENT_SECRET';

export const REFRESH_TOKEN_VAR = 'AMAZON_SP_API_REFRESH_TOKEN';

const AMAZON_ENV_VARS = [CLIENT_ID_VAR, CLIENT_SECRET_VAR, REFRESH_TOKEN_VAR] as const;

export const TEST_CLIENT_ID = 'amzn1.application-oa2-client.test-client-id';

export const TEST_CLIENT_SECRET = 'test-client-secret-value';

export const TEST_REFRESH_TOKEN = 'Atzr|test-refresh-token-value';

export const TEST_ACCESS_TOKEN = 'Atza|test-access-token-value';

export function buildListingInput(overrides: Partial<ListingInput> = {}): ListingInput {
  return {
    itemId: 'item-123',
    tenantId: 'tenant-abc',
    connectionId: 'connection-xyz',
    title: 'The Great Gatsby',
    priceCents: 1299,
    category: 'book',
    details: {
      isbn: '9780743273565',
      author: 'F. Scott Fitzgerald',
      publisher: 'Scribner',
      condition: 'Good',
    },
    photos: [],
    ...overrides,
  };
}

export function buildElectronicsListingInput(): ListingInput {
  return { ...buildElectronicsInput('connection-xyz', 'item-elec-456'), tenantId: 'tenant-abc' };
}

export function mockSuccessfulLwaExchange() {
  vi.mocked(apiFetch).mockResolvedValueOnce({
    status: 200,
    ok: true,
    body: {
      access_token: TEST_ACCESS_TOKEN,
      refresh_token: TEST_REFRESH_TOKEN,
      token_type: 'bearer',
      expires_in: 3600,
    },
  });
}

/** Queues a good LWA exchange, then one SP-API response. */
export function respondSp(status: number, body: unknown): void {
  mockSuccessfulLwaExchange();
  respond(status, body);
}

const originalEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const v of AMAZON_ENV_VARS) {
    originalEnv[v] = process.env[v];
  }
  vi.mocked(apiFetch).mockReset();
  vi.mocked(recordSuspensionSignal).mockReset();
});

afterEach(() => {
  for (const v of AMAZON_ENV_VARS) {
    if (originalEnv[v] === undefined) {
      delete process.env[v];
    } else {
      process.env[v] = originalEnv[v];
    }
  }
});

// ---------------------------------------------------------------------------
// Inert by default: all 5 methods must throw AmazonNotConfiguredError before
// ever attempting an HTTP call, when any/all of the 3 required env vars are
// unset.
// ---------------------------------------------------------------------------

export const beforeEachAmazonInertNot = () => {
  for (const v of AMAZON_ENV_VARS) {
    delete process.env[v];
  }
};

// Full body equality -- a mutant that guts productType, drops a
// required attribute, or corrupts the price/description shape would
// slip past a toMatchObject() partial check but not this.
export function expectedBookCreateBody(input: ListingInput) {
  const tagged = (value: string) => [{ value, marketplace_id: DEFAULT_MARKETPLACE_ID }];
  return {
    productType: 'BOOKS',
    requirements: 'LISTING',
    attributes: {
      item_name: tagged(input.title),
      product_description: tagged(
        'By F. Scott Fitzgerald\nPublisher: Scribner\nISBN: 9780743273565\nCondition: Good',
      ),
      condition_type: tagged('used_good'),
      purchasable_offer: [
        {
          marketplace_id: DEFAULT_MARKETPLACE_ID,
          currency: 'USD',
          our_price: [{ schedule: [{ value_with_tax: input.priceCents / 100 }] }],
        },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Wired, not just guarded: with all 3 env vars set, exercise the real
// request-building / error-mapping / suspension-classification logic against
// mocked HTTP responses. No live SP-API calls anywhere in this file.
// ---------------------------------------------------------------------------

export const beforeEachAmazonConfigured = () => {
  process.env[CLIENT_ID_VAR] = TEST_CLIENT_ID;
  process.env[CLIENT_SECRET_VAR] = TEST_CLIENT_SECRET;
  process.env[REFRESH_TOKEN_VAR] = TEST_REFRESH_TOKEN;
};

export async function expectUnhealthy() {
  await expect(checkConnectionHealth('tenant-abc', 'connection-xyz')).resolves.toMatchObject({
    healthy: false,
  });
}

export async function expectCreateRejectedUnflagged() {
  await expect(createListing(buildListingInput())).rejects.toThrow(ConnectorPlatformError);
  expect(recordSuspensionSignal).not.toHaveBeenCalled();
}

/** `call` rejects with a platform error whose message never carries the access token. */
export async function expectScrubbedFailure(call: Promise<unknown>) {
  const err = await call.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ConnectorPlatformError);
  expect((err as ConnectorPlatformError).message).not.toContain(TEST_ACCESS_TOKEN);
}

/** A 403 SP-API failure whose body echoes the access token back. */
export function respondTokenEcho() {
  respondSp(403, {
    errors: [{ code: 'Unauthorized', message: `token ${TEST_ACCESS_TOKEN} -- account terminated` }],
  });
}
