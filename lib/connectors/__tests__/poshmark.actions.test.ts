import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  beforeEachRealWithSession,
  beforeEachPoshmarkPlaywrightAction,
  buildBookListingInput,
  buildListingInput,
  fakePage,
  insertConnection,
  insertItem,
  linkItemPlatform,
  makeFakePage,
  wireFreshPage,
  poshmarkSubject,
} from './poshmark.fixtures';
import * as poshmark from '@/lib/connectors/poshmark';
import db from '@/lib/db';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import {
  checkRelistCooldown,
  createListing,
  updateListing,
  delist,
  poshmarkConnector,
} from '@/lib/connectors/poshmark';
import {
  itFallsBackWhenBrandAndSizeMissing,
  itOmitsNullBookLines,
  itHandlesPhotoUploads,
  itRunsWiredUpdates,
  describeWiredMarkSold,
  itLogsInAndValidatesSession,
  itWiresExportedConnector,
} from './playwrightWiredSessionCases';

const subject = poshmarkSubject(poshmark);

describe('poshmark playwright action layer', () => {
  beforeEach(beforeEachPoshmarkPlaywrightAction);

  // The describes below make mockWithSession actually INVOKE the action
  // callback passed to it (instead of just recording that it was called),
  // against a fake Playwright page -- so the real navigation/fill/click/
  // extraction logic inside createListingAction/updateListingAction/
  // markSoldAction/delistAction executes under test.
  describe('createListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    itFallsBackWhenBrandAndSizeMissing(subject);

    itOmitsNullBookLines(subject, () => buildBookListingInput(insertConnection(), insertItem()));

    itHandlesPhotoUploads(subject);
  });
});

describe('poshmark playwright action layer', () => {
  beforeEach(beforeEachPoshmarkPlaywrightAction);

  // The describes below make mockWithSession actually INVOKE the action
  // callback passed to it (instead of just recording that it was called),
  // against a fake Playwright page -- so the real navigation/fill/click/
  // extraction logic inside createListingAction/updateListingAction/
  // markSoldAction/delistAction executes under test.
  describe('createListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('clicks submit and waits for the /listing/ URL redirect', async () => {
      const connectionId = insertConnection();
      const itemId = insertItem();

      await createListing(buildListingInput(connectionId, itemId));

      expect(fakePage.click).toHaveBeenCalledWith('[data-testid="list-item-submit-button"]');
      expect(fakePage.waitForURL).toHaveBeenCalledWith(/\/listing\//);
    });

    it('extracts the listing id from a post-submit URL with a trailing slash', async () => {
      fakePage.url = () => 'https://poshmark.com/listing/blue-jacket-XyZ789/';
      const connectionId = insertConnection();
      const itemId = insertItem();

      const result = await createListing(buildListingInput(connectionId, itemId));

      expect(result).toEqual({ externalListingId: 'XyZ789' });
    });

    it('falls back to input.itemId when the post-submit URL cannot be parsed for a listing id', async () => {
      fakePage.url = () => 'https://poshmark.com/create-listing/error';
      const connectionId = insertConnection();
      const itemId = insertItem();

      const result = await createListing(buildListingInput(connectionId, itemId));

      expect(result).toEqual({ externalListingId: itemId });
    });
  });
});

describe('poshmark playwright action layer', () => {
  beforeEach(beforeEachPoshmarkPlaywrightAction);

  describe('createListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('falls back to input.itemId when the listing-slug segment is followed by extra path (id must anchor the end of the URL)', async () => {
      // Distinguishes the trailing `$` anchor in extractListingIdFromUrl's
      // regex: without it, `[^/]*-([a-zA-Z0-9]+)` would happily match the
      // "abc123" segment inside a URL that continues past it (e.g. an
      // edit-page redirect), silently harvesting the wrong id.
      fakePage.url = () => 'https://poshmark.com/listing/blue-jacket-abc123/edit';
      const connectionId = insertConnection();
      const itemId = insertItem();

      const result = await createListing(buildListingInput(connectionId, itemId));

      expect(result).toEqual({ externalListingId: itemId });
    });
  });

  describe('updateListingAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('navigates to the listing edit page keyed by externalListingId', async () => {
      const connectionId = insertConnection();
      fakePage.isVisible = vi.fn().mockResolvedValue(false);

      await updateListing('POSH-EDIT-1', DEFAULT_TENANT_ID, connectionId, { title: 'New title' });

      expect(fakePage.goto).toHaveBeenCalledWith('https://poshmark.com/listing/POSH-EDIT-1/edit');
    });

    itRunsWiredUpdates(subject, {
      notFoundName: 'returns not_found and never fills/clicks when the listing-not-found element is visible',
      notFoundSelector: '[data-testid="listing-not-found"]',
    });

  });
});

describe('poshmark playwright action layer', () => {
  beforeEach(beforeEachPoshmarkPlaywrightAction);

  describeWiredMarkSold(subject, {
    detailUrl: (id) => `https://poshmark.com/listing/${id}`,
    wirePage: wireFreshPage,
  });

  describe('delistAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('navigates to the listing detail page, clicks delist, and starts the relist cooldown on success', async () => {
      fakePage.isVisible = vi.fn().mockResolvedValue(false);
      const connectionId = insertConnection();
      const itemId = insertItem();
      const externalListingId = 'POSH-REALDELIST-1';
      linkItemPlatform(itemId, externalListingId);

      const result = await delist(externalListingId, DEFAULT_TENANT_ID, connectionId);

      expect(fakePage.goto).toHaveBeenCalledWith(`https://poshmark.com/listing/${externalListingId}`);
      expect(fakePage.click).toHaveBeenCalledWith('[data-testid="listing-delist-button"]');
      expect(result).toEqual({ ok: true });
      expect(checkRelistCooldown(connectionId, itemId)).toBe(true);
    });

    it('returns not_found and never clicks delist (or starts a cooldown) when the listing is missing', async () => {
      fakePage.isVisible = vi.fn().mockResolvedValue(true);
      const connectionId = insertConnection();
      const itemId = insertItem();
      const externalListingId = 'POSH-REALDELIST-2';
      linkItemPlatform(itemId, externalListingId);

      const result = await delist(externalListingId, DEFAULT_TENANT_ID, connectionId);

      expect(result).toEqual({ ok: false, reason: 'not_found' });
      expect(fakePage.click).not.toHaveBeenCalled();
      expect(checkRelistCooldown(connectionId, itemId)).toBe(false);
    });
  });
});

describe('poshmark playwright action layer', () => {
  beforeEach(beforeEachPoshmarkPlaywrightAction);

  describe('delistAction (real withSession callback invoked)', () => {
    beforeEach(beforeEachRealWithSession);

    it('succeeds without crashing and records no cooldown row when no item_platforms mapping exists for the externalListingId', async () => {
      fakePage.isVisible = vi.fn().mockResolvedValue(false);
      const connectionId = insertConnection();
      // Deliberately no linkItemPlatform call -- lookupItemIdForListing must
      // return null (never throw on the missing row) and recordDelistEvent
      // must never be called in that case.
      const externalListingId = 'POSH-REALDELIST-NOLINK';

      const result = await delist(externalListingId, DEFAULT_TENANT_ID, connectionId);

      expect(result).toEqual({ ok: true });
      const rows = db
        .prepare('SELECT COUNT(*) AS count FROM poshmark_delist_events WHERE connection_id = ?')
        .get(connectionId) as { count: number };
      expect(rows.count).toBe(0);
    });
  });

  describe('performPoshmarkLogin and session auth check (via captured SessionHooks)', () => {
    itLogsInAndValidatesSession(subject, {
      loginUrl: 'https://poshmark.com/login',
      navSelector: '[data-testid="closet-nav-link"]',
      chrome: 'closet',
      makeFakePage,
    });

  });

  describe('poshmarkConnector export', () => {
    itWiresExportedConnector(subject, poshmarkConnector);
  });
});
