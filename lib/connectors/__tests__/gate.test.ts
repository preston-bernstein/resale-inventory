import { describe, it, expect, vi, beforeEach } from 'vitest';
// Registers the gate mocks: must come before the gate import.
import {
  fakeConnector,
  makeListingInput,
  mockAssertCanAutomate,
  mockRecordListingCreated,
} from './gateMocks';
import { ConnectorGatingError } from '@/lib/connectors/types';
import { buildConnector } from '@/lib/connectors/gate';
import { captureThrown } from './captureThrown';

// This suite exercises only lib/connectors/gate.ts's wrapping and mapping
// logic against a fake raw connector, never a real platform connector or DB.
const makeFakeRaw = () => fakeConnector('ext-123');

const listingInput = makeListingInput();

beforeEach(() => {
  vi.clearAllMocks();
});

describe('buildConnector gating', () => {
  it('throws ConnectorGatingError(missing_consent) and never calls raw.updateListing when consent is missing', async () => {
    mockAssertCanAutomate.mockReturnValue({ ok: false, reason: 'consent_required' });
    const fakeRaw = makeFakeRaw();
    const connector = buildConnector('ebay', fakeRaw);

    const caught = await captureThrown(() => connector.updateListing('ext-1', 'tenant-1', 'conn-1', { title: 'New Title' }));

    expect(caught).toBeInstanceOf(ConnectorGatingError);
    expect((caught as ConnectorGatingError).kind).toBe('missing_consent');
    expect(fakeRaw.updateListing).not.toHaveBeenCalled();
  });

  it('throws ConnectorGatingError(connection_not_active) and never calls raw.updateListing when the connection is not active', async () => {
    mockAssertCanAutomate.mockReturnValue({ ok: false, reason: 'connection_not_active' });
    const fakeRaw = makeFakeRaw();
    const connector = buildConnector('ebay', fakeRaw);

    const caught = await captureThrown(() => connector.updateListing('ext-1', 'tenant-1', 'conn-1', { title: 'New Title' }));

    expect(caught).toBeInstanceOf(ConnectorGatingError);
    expect((caught as ConnectorGatingError).kind).toBe('connection_not_active');
    expect(fakeRaw.updateListing).not.toHaveBeenCalled();
  });

  it('calls raw.createListing and records the listing when the gate allows it', async () => {
    mockAssertCanAutomate.mockReturnValue({ ok: true });
    const fakeRaw = makeFakeRaw();
    const connector = buildConnector('ebay', fakeRaw);

    const result = await connector.createListing(listingInput);

    expect(result).toEqual({ externalListingId: 'ext-123' });
    expect(fakeRaw.createListing).toHaveBeenCalledWith(listingInput);
    expect(mockRecordListingCreated).toHaveBeenCalledWith('tenant-1', 'item-1', 'ebay', 'ext-123');
  });
});

describe('buildConnector gating', () => {
  it('checkConnectionHealth calls the raw method directly, without ever consulting the gate', async () => {
    mockAssertCanAutomate.mockReturnValue({ ok: true });
    const fakeRaw = makeFakeRaw();
    const connector = buildConnector('ebay', fakeRaw);

    mockAssertCanAutomate.mockClear();

    const result = await connector.checkConnectionHealth('tenant-1', 'conn-1');

    expect(result).toEqual({ healthy: true });
    expect(fakeRaw.checkConnectionHealth).toHaveBeenCalledWith('tenant-1', 'conn-1');
    expect(mockAssertCanAutomate).not.toHaveBeenCalled();
  });

  it('re-checks the gate fresh on every call: first call succeeds, second call throws once the gate flips', async () => {
    mockAssertCanAutomate
      .mockReturnValueOnce({ ok: true })
      .mockReturnValueOnce({ ok: false, reason: 'connection_not_active' });

    const fakeRaw = makeFakeRaw();
    const connector = buildConnector('ebay', fakeRaw);

    const firstResult = await connector.updateListing('ext-1', 'tenant-1', 'conn-1', {
      title: 'New Title',
    });
    expect(firstResult).toEqual({ ok: true });

    const caught = await captureThrown(() => connector.updateListing('ext-1', 'tenant-1', 'conn-1', { title: 'Another Title' }));

    expect(caught).toBeInstanceOf(ConnectorGatingError);
    expect((caught as ConnectorGatingError).kind).toBe('connection_not_active');
    expect(fakeRaw.updateListing).toHaveBeenCalledTimes(1);
    expect(mockAssertCanAutomate).toHaveBeenCalledTimes(2);
  });
});
