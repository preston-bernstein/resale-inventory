// Registers the shared mocks: must stay the first import.
import { CONNECTION_ID, TENANT_ID } from './apiConnectorMocks';
import { vi, beforeEach, afterEach } from 'vitest';
import type { ListingInput } from '../types';
import { recordSuspensionSignal } from '@/lib/connections';
import { getFreshAccessToken } from '../apiCredential';
import { apiFetch } from '../apiFetch';
import { respond } from './apiResponses';
import { buildElectronicsInput as buildElectronics } from './playwrightListingBuilders';

export const FAKE_SECRET_TOKEN = 'sekrit-ebay-access-token-xyz789';

export function buildElectronicsInput(): ListingInput {
  return { ...buildElectronics(CONNECTION_ID, 'item-elec-1'), tenantId: TENANT_ID };
}

const originalEbayEnv = process.env.EBAY_ENV;

beforeEach(() => {
  vi.mocked(recordSuspensionSignal).mockReset();
  vi.mocked(getFreshAccessToken).mockReset();
  vi.mocked(apiFetch).mockReset();

  process.env.EBAY_ENV = 'sandbox';
  vi.mocked(getFreshAccessToken).mockResolvedValue(FAKE_SECRET_TOKEN);
});

afterEach(() => {
  if (originalEbayEnv === undefined) {
    delete process.env.EBAY_ENV;
  } else {
    process.env.EBAY_ENV = originalEbayEnv;
  }
});


export { CONNECTION_ID, TENANT_ID, baseInput } from './apiConnectorMocks';

/** Queues the first two create steps: inventory item, then offer. */
export function respondOfferCreated(): void {
  respond(200, {});
  respond(201, { offerId: 'offer-abc' });
}

/** Queues all three create steps, ending in a published listing. */
export function respondPublished(): void {
  respondOfferCreated();
  respond(200, { listingId: 'listing-999' });
}

/** Queues the GET offer lookup that updateListing starts with. */
export function respondOfferLookup(listingDescription = 'desc'): void {
  respond(200, { sku: 'item-1-abc123', listingDescription });
}
export { captureThrown } from './captureThrown';
