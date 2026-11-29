import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import {
  CONNECTION_ID,
  EXTERNAL_LISTING_ID,
  ITEM_ID,
  beforeAllVintedPlaywrightAction,
  beforeEachVintedPlaywrightAction,
  buildBookListingInput,
  buildListingInput,
  makeFakePage,
  wireRealSession,
  vintedSubject,
} from './vinted.fixtures';
import * as vinted from '@/lib/connectors/vinted';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import { createListing, markSold, classifyVintedSuspension } from '@/lib/connectors/vinted';
import { itGatesEveryMutationOnPacing } from './playwrightSessionCases';
import { itRecordsOneSuspensionSignal, itIgnoresTransientFailures } from './playwrightHookCases';
import { expectStaticSelectors, itSkipsUploadWithoutPhotos } from './playwrightCreateCases';
import { expectSortedPhotoUpload } from './playwrightCreateCases';
import { describeSessionDelegation } from './playwrightSessionCases';

const subject = vintedSubject(vinted);

describe('vinted playwright action layer', () => {
  beforeAll(beforeAllVintedPlaywrightAction);
  beforeEach(beforeEachVintedPlaywrightAction);

  describe('pacing gate -- checked before any Playwright action', () => {
    itGatesEveryMutationOnPacing(subject);

  });

  describeSessionDelegation(subject, 'Vinted');

  describe('suspension classification', () => {
    it('classifyVintedSuspension matches known Vinted suspension/restriction banner text', () => {
      expect(classifyVintedSuspension('Your account has been disabled.')).not.toBeNull();
      expect(classifyVintedSuspension('This account has been banned for policy violations.')).not.toBeNull();
      expect(classifyVintedSuspension('Sorry, your account is temporarily blocked.')).not.toBeNull();
      expect(classifyVintedSuspension('This account has been closed.')).not.toBeNull();
    });

    it('classifyVintedSuspension returns null for ambiguous/generic content', () => {
      expect(classifyVintedSuspension('')).toBeNull();
      expect(classifyVintedSuspension('<html><body>Welcome back!</body></html>')).toBeNull();
      expect(classifyVintedSuspension('Navigation timeout of 30000ms exceeded')).toBeNull();
    });

    itRecordsOneSuspensionSignal(subject, {
      banner: 'Your account has been disabled for policy violations.',
    });

    itIgnoresTransientFailures(
      subject,
      'does not record a suspension signal for a transient/ambiguous failure (e.g. navigation timeout)',
    );
  });
});

describe('vinted playwright action layer', () => {
  beforeAll(beforeAllVintedPlaywrightAction);
  beforeEach(beforeEachVintedPlaywrightAction);

  describe('createListingAction (real callback invoked via a wired withSession)', () => {
    it('navigates to the upload form, fills title/description/price by VALUE, submits, and extracts the id from the resulting URL', async () => {
      const page = makeFakePage({ url: () => 'https://www.vinted.com/items/998877' });
      wireRealSession(page);

      const input = buildListingInput();
      const result = await createListing(input);

      expect(page.goto).toHaveBeenCalledWith('https://www.vinted.com/items/new');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="upload-title-input"]', 'Test Jacket');
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="upload-description-input"]',
        expect.stringContaining('Brand: Acme'),
      );
      expect(page.fill).toHaveBeenCalledWith('[data-testid="upload-price-input"]', '45.00');
      expect(page.click).toHaveBeenCalledWith('[data-testid="upload-submit-button"]');
      expect(result).toEqual({ externalListingId: '998877' });

      expectStaticSelectors(page, input.title);
    });

    it('falls back to input.itemId when the post-submit URL does not match the expected /items/<digits> shape', async () => {
      const page = makeFakePage({ url: () => 'https://www.vinted.com/items/new' });
      wireRealSession(page);

      const result = await createListing(buildListingInput());

      expect(result).toEqual({ externalListingId: ITEM_ID });
    });

    it('fills brand/size/color for a clothing listing using the details VALUES', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildListingInput());

      expect(page.fill).toHaveBeenCalledWith('[data-testid="upload-brand-input"]', 'Acme');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="upload-size-input"]', 'M');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="upload-color-input"]', 'Blue');
    });
  });
});

describe('vinted playwright action layer', () => {
  beforeAll(beforeAllVintedPlaywrightAction);
  beforeEach(beforeEachVintedPlaywrightAction);

  describe('createListingAction (real callback invoked via a wired withSession)', () => {
    it('is a no-op for category-specific fields on a book listing (Vinted has no book category fields)', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildBookListingInput());

      const categoryFillCalls = page.fill.mock.calls.filter(([selector]) =>
        selector.startsWith('[data-testid="upload-brand-input"]'),
      );
      expect(categoryFillCalls).toHaveLength(0);
      expect(page.check).not.toHaveBeenCalled();
    });

    it('uploads photos sorted by sort_order, passing paths by VALUE to setInputFiles, without mutating the caller\'s photos array', async () => {
      await expectSortedPhotoUpload(subject, buildListingInput(), '[data-testid="upload-photo-input"]');
    });

    itSkipsUploadWithoutPhotos(subject, buildListingInput);

    it('waits for the URL to match /items/<digits>, not just any /items/ path', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildListingInput());

      expect(page.waitForURL).toHaveBeenCalledWith(/\/items\/\d+/);
    });

    it('catches an isVisible rejection in isItemNotFound (via createListing\'s downstream update/markSold/delist path) and treats the item as found rather than throwing', async () => {
      const page = makeFakePage({ isVisible: vi.fn().mockRejectedValue(new Error('closed page')) });
      wireRealSession(page);

      const result = await markSold(EXTERNAL_LISTING_ID, DEFAULT_TENANT_ID, CONNECTION_ID);

      expect(result).toEqual({ ok: true });
    });
  });
});
