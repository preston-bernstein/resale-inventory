import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  CONNECTION_ID,
  EXTERNAL_LISTING_ID,
  ITEM_ID,
  beforeEachRealWithSession,
  beforeEachDepopPlaywrightAction,
  buildBookListingInput,
  buildListingInput,
  fakePage,
  makeFakePage,
  mockWithSession,
  wireFreshPage,
  depopSubject,
} from './depop.fixtures';
import * as depop from '@/lib/connectors/depop';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { createListing, updateListing, delist, depopConnector } from '@/lib/connectors/depop';
import {
  itFallsBackWhenBrandAndSizeMissing,
  itOmitsNullBookLines,
  itHandlesPhotoUploads,
  itRunsWiredUpdates,
  describeWiredMarkSold,
  itLogsInAndValidatesSession,
  itWiresExportedConnector,
} from './playwrightWiredSessionCases';
import { expectBookDescription } from './playwrightCreateCases';

const subject = depopSubject(depop);

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  // The describes below make mockWithSession actually INVOKE the action
  // callback passed to it (instead of just recording that it was called),
  // against a fake Playwright page -- so the real navigation/fill/click/
  // extraction logic inside createListingAction/updateListingAction/
  // markSoldAction/delistAction executes under test.
  describe('createListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    itFallsBackWhenBrandAndSizeMissing(subject);

    it('checks the fallback "other" category field (and fills the book description) for a book listing, never brand/size/color', async () => {
      await createListing(buildBookListingInput());

      expect(fakePage.check).toHaveBeenCalledWith('[data-testid="listing-category-other"]');
      expectBookDescription(fakePage);
    });

    itOmitsNullBookLines(subject, () => buildBookListingInput());

    itHandlesPhotoUploads(subject);

    it('clicks submit and waits for the /products/ URL redirect', async () => {
      await createListing(buildListingInput());

      expect(fakePage.click).toHaveBeenCalledWith('[data-testid="list-item-submit-button"]');
      expect(fakePage.waitForURL).toHaveBeenCalledWith(/\/products\//);
    });

    it('extracts the listing id from a post-submit URL with a trailing query string', async () => {
      fakePage.url = () => 'https://www.depop.com/products/abc123?ref=share';

      const result = await createListing(buildListingInput());

      expect(result).toEqual({ externalListingId: 'abc123' });
    });

    it('falls back to input.itemId when the post-submit URL cannot be parsed for a listing id', async () => {
      fakePage.url = () => 'https://www.depop.com/error';

      const result = await createListing(buildListingInput());

      expect(result).toEqual({ externalListingId: ITEM_ID });
    });
  });
});

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  describe('updateListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('navigates to the listing edit page keyed by externalListingId', async () => {
      fakePage.isVisible = vi.fn().mockResolvedValue(false);

      await updateListing(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID, { title: 'New title' });

      expect(fakePage.goto).toHaveBeenCalledWith(`https://www.depop.com/products/${EXTERNAL_LISTING_ID}/edit/`);
    });

    itRunsWiredUpdates(subject, {
      notFoundName: 'returns not_found and never fills/clicks when the product-not-found element is visible',
      notFoundSelector: '[data-testid="product-not-found"]',
    });

  });
});

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  describeWiredMarkSold(subject, {
    detailUrl: (id) => `https://www.depop.com/products/${id}/`,
    wirePage: wireFreshPage,
  });

  describe('delistAction (real withSession callback invoked)', () => {
    let fakePage: ReturnType<typeof makeFakePage>;

    beforeEach(() => {
      fakePage = makeFakePage();
      mockWithSession.mockImplementation((_tenantId: string, _connectionId: string, action: (page: unknown) => unknown) =>
        action(fakePage),
      );
    });

    it('navigates to the listing detail page and clicks delist when found', async () => {
      fakePage.isVisible = vi.fn().mockResolvedValue(false);

      const result = await delist(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID);

      expect(fakePage.goto).toHaveBeenCalledWith(`https://www.depop.com/products/${EXTERNAL_LISTING_ID}/`);
      expect(fakePage.click).toHaveBeenCalledWith('[data-testid="listing-delist-button"]');
      expect(result).toEqual({ ok: true });
    });

    it('returns not_found and never clicks delist when the listing is missing', async () => {
      fakePage.isVisible = vi.fn().mockResolvedValue(true);

      const result = await delist(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID);

      expect(result).toEqual({ ok: false, reason: 'not_found' });
      expect(fakePage.click).not.toHaveBeenCalled();
    });
  });

  describe('performDepopLogin and session auth check (via captured SessionHooks)', () => {
    itLogsInAndValidatesSession(subject, {
      loginUrl: 'https://www.depop.com/login/',
      navSelector: '[data-testid="shop-nav-link"]',
      chrome: 'shop',
      makeFakePage,
    });

  });
});

describe('depop playwright action layer', () => {
  beforeEach(beforeEachDepopPlaywrightAction);

  describe('depopConnector export', () => {
    itWiresExportedConnector(subject, depopConnector);
  });
});
