import { describe, it, expect, vi, beforeEach } from 'vitest';
// Registers the gate mocks: must come before the registry import. They let the
// tests below flip the gate to "blocked", proving getConnector() returns the
// gated connector, and inspect the platform string each entry records.
import {
  fakeConnector,
  makeListingInput,
  mockAssertCanAutomate,
  mockRecordListingCreated,
} from './gateMocks';
import { SUPPORTED_PLATFORMS } from '@/lib/constants';
import { ConnectorGatingError, UnsupportedPlatformError } from '@/lib/connectors/types';
import { captureThrown } from './captureThrown';

// Each real platform connector module (ebay.ts, etsy.ts, ...) does real
// network/browser work in createListing. registry.ts's only job is to wire
// the RIGHT platform-name string literal into buildConnector() for each
// entry (gate.ts#buildConnector threads that string straight into
// recordListingCreated on a successful createListing) -- it's not this
// suite's job to re-verify each platform connector's own business logic
// (that's <platform>.test.ts's job). So every platform connector module is
// replaced with a bare fake exposing the same 5 Connector methods, letting
// the tests below drive createListing() through the real registry + real
// gate.ts wiring and observe exactly which platform string comes out the
// other end.
vi.mock('@/lib/connectors/ebay', () => ({ ebayConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/etsy', () => ({ etsyConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/amazon', () => ({ amazonConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/poshmark', () => ({ poshmarkConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/depop', () => ({ depopConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/mercari', () => ({ mercariConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/vinted', () => ({ vintedConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/grailed', () => ({ grailedConnector: fakeConnector('ext-fake') }));
vi.mock('@/lib/connectors/swappa', () => ({ swappaConnector: fakeConnector('ext-fake') }));

import { getConnector } from '@/lib/connectors/registry';

beforeEach(() => {
  vi.clearAllMocks();
  mockAssertCanAutomate.mockReturnValue({ ok: true });
});

function expectAllConnectorMethods(connector: ReturnType<typeof getConnector>) {
  expect(typeof connector.createListing).toBe('function');
  expect(typeof connector.updateListing).toBe('function');
  expect(typeof connector.markSold).toBe('function');
  expect(typeof connector.delist).toBe('function');
  expect(typeof connector.checkConnectionHealth).toBe('function');
}

describe('registry#getConnector', () => {
  it('returns an object with all 5 Connector methods for a valid platform', () => {
    const connector = getConnector('ebay');

    expectAllConnectorMethods(connector);
  });

  it('throws UnsupportedPlatformError for an unknown platform string', async () => {
    const caught = await captureThrown(() => getConnector('invalid_platform_xyz'));

    expect(caught).toBeInstanceOf(UnsupportedPlatformError);
    expect((caught as UnsupportedPlatformError).message).toBe(
      'Unsupported platform: invalid_platform_xyz',
    );
  });

  // The guard is `!SUPPORTED_PLATFORMS.includes(platform)`. A mutant that
  // flips `includes` to always return true (or that flips the `!`) would
  // still pass a single garbage-string test if that test only checks "some
  // exception is thrown" -- these boundary cases (empty string, a supported
  // platform name with different casing, a prefix/suffix of a real platform,
  // and a real platform name with trailing whitespace) all must independently
  // resolve to "unsupported" for the guard to be doing real work.
  it.each(['', 'Ebay', 'ebay ', ' ebay', 'ebayy', 'eba', 'EBAY', 'null', 'undefined'])(
    'throws UnsupportedPlatformError for garbage input %j',
    async (garbage) => {
      const caught = await captureThrown(() => getConnector(garbage));

      expect(caught).toBeInstanceOf(UnsupportedPlatformError);
      expect((caught as UnsupportedPlatformError).message).toBe(`Unsupported platform: ${garbage}`);
    },
  );
});

describe('registry#getConnector', () => {
  it('returns a connector for every SUPPORTED_PLATFORMS entry -- none missing', () => {
    for (const platform of SUPPORTED_PLATFORMS) {
      const connector = getConnector(platform);

      expect(connector).toBeDefined();
      expectAllConnectorMethods(connector);
    }
  });

  it('returns a GATED connector -- updateListing throws ConnectorGatingError when the automation gate blocks the call', async () => {
    mockAssertCanAutomate.mockReturnValue({ ok: false, reason: 'consent_required' });

    const connector = getConnector('ebay');

    const caught = await captureThrown(() => connector.updateListing('ext-1', 'tenant-1', 'conn-1', { title: 'New Title' }));

    expect(caught).toBeInstanceOf(ConnectorGatingError);
    expect((caught as ConnectorGatingError).kind).toBe('missing_consent');
  });
});

describe('registry#getConnector', () => {
  // registry.ts's CONNECTORS map pairs each platform key with its OWN
  // platform-name string literal passed into buildConnector(), e.g.
  // `vinted: buildConnector('vinted', vintedConnector)`. A mutant that
  // swaps that literal for the empty string (or any other platform's name)
  // is invisible to assertions that only check "a function came back" --
  // it only shows up in what gate.ts#buildConnector threads through to
  // recordListingCreated on a successful createListing. Driving createListing
  // through the real registry + real gate.ts wiring for every single
  // platform and asserting the exact platform string recorded is the only
  // way to pin each of the 8 map entries to its own distinct literal.
  it.each(SUPPORTED_PLATFORMS)(
    'wires the %s registry entry to its own platform-name literal, verified via recordListingCreated',
    async (platform) => {
      const connector = getConnector(platform);

      await connector.createListing(makeListingInput());

      expect(mockRecordListingCreated).toHaveBeenCalledWith(
        'tenant-1',
        'item-1',
        platform,
        'ext-fake',
      );
    },
  );
});
