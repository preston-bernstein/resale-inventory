import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  beforeEachMercariPlaywrightAction,
  buildBookListingInput,
  buildElectronicsListingInput,
  buildListingInput,
  makeFakePage,
  mockScrubSecrets,
  wireRealSession,
  mercariSubject,
} from './mercari.fixtures';
import * as mercari from '@/lib/connectors/mercari';
import { DEFAULT_TENANT_ID } from '@/lib/constants';
import {
  createListing,
  updateListing,
  markSold,
  classifyMercariSuspension,
  mercariConnector,
} from '@/lib/connectors/mercari';
import { itExposesAllConnectorMethods } from './playwrightSessionCases';
import { itScrubsWithEmptySecrets, itChecksAuthSelector, itPerformsLogin } from './playwrightHookCases';
import {
  itJoinsClothingFields,
  itOmitsNullClothingField,
  itJoinsBookFields,
  itOmitsMissingBookFields,
  itFallsBackForNullCategoryFields,
  itSkipsNullColor,
} from './playwrightDescriptionCases';

import type { FormCase } from './playwrightDescriptionCases';

const subject = mercariSubject(mercari);
const form: FormCase = {
  form: 'listing',
  clothing: () => buildListingInput('conn-1', 'item-1'),
  book: () => buildBookListingInput('conn-1', 'item-book-1'),
};

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('suspension regex: \\s+ (one-or-more) vs \\s (exactly-one) boundary cases', () => {
    // Each string below deliberately puts TWO spaces at every \s+ gap in the
    // pattern it targets. The real \s+ regex still matches (one-or-more);
    // a mutant that narrows any of those gaps to a single \s fails to match
    // this specific input, so these strings distinguish real vs mutant.
    it('mercari pattern 1 (account has been deactivated) matches with double spaces at every gap', () => {
      expect(classifyMercariSuspension('Your account  has  been  deactivated.')).not.toBeNull();
    });

    it('mercari pattern 2 (your account is/has been ... restricted/suspended/locked) matches with double spaces at every gap', () => {
      expect(
        classifyMercariSuspension('your  account  has  been  temporarily  restricted for review.'),
      ).not.toBeNull();
    });

    it('mercari pattern 3 (account suspension) matches with a double space', () => {
      expect(classifyMercariSuspension('Reason: account  suspension')).not.toBeNull();
    });

    it('mercari pattern 4 (violated of our/mercari\'s terms/polic) matches with double spaces at every gap', () => {
      expect(classifyMercariSuspension('This is a violation  of  our  terms of service.')).not.toBeNull();
    });

    it('mercari pattern 4 matches "mercaris" (no apostrophe) -- the apostrophe is optional, not mandatory', () => {
      expect(classifyMercariSuspension('This is a violation of mercaris policy.')).not.toBeNull();
    });
  });

  describe('detectAndRecordSuspension scrubs with an empty secrets list', () => {
    itScrubsWithEmptySecrets(subject, {
      banner: 'Your account has been deactivated.',
      scrubSecrets: mockScrubSecrets,
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('isAuthenticatedMercariSession / isItemNotFound check the EXACT selector string', () => {
    itChecksAuthSelector(
      subject,
      '[data-testid="account-nav-link"]',
      'validateSession reports authenticated only when isVisible is asked for the real account-nav selector',
    );

    it('updateListing/markSold/delist only classify not_found when isVisible is asked for the real item-not-found selector', async () => {
      const page = makeFakePage({
        isVisible: vi.fn(async (selector: string) => selector === '[data-testid="item-not-found"]'),
      });
      wireRealSession(page);

      const result = await updateListing('MERC-1', DEFAULT_TENANT_ID, 'conn-1', { title: 'New title' });

      expect(result).toEqual({ ok: false, reason: 'not_found' });
    });

    it('catches an isVisible rejection in isItemNotFound and treats the item as found rather than throwing', async () => {
      const page = makeFakePage({
        isVisible: vi.fn().mockRejectedValue(new Error('closed page')),
      });
      wireRealSession(page);

      const result = await markSold('MERC-1', DEFAULT_TENANT_ID, 'conn-1');

      expect(result).toEqual({ ok: true });
    });
  });

  describe('performLogin session hook (invoked directly against a fake page)', () => {
    itPerformsLogin(subject, {
      name: 'navigates to /login, fills the credential VALUE (never the selector), submits, and waits for the account-nav selector',
      loginUrl: 'https://www.mercari.com/login',
      navSelector: '[data-testid="account-nav-link"]',
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('buildListingDescription (exercised via createListing)', () => {
    itJoinsClothingFields(subject, form, 'Blue');

    itOmitsNullClothingField(
      subject,
      form,
      'omits a clothing field entirely (no blank line) when its value is null, rather than leaving an empty entry',
    );

    itJoinsBookFields(subject, form);

    it('builds an electronics description including brand/model/processor/condition and excludes book/clothing fields', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildElectronicsListingInput('conn-1', 'item-elec-1'));

      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        expect.stringContaining('Apple'),
      );
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        expect.stringContaining('MacBook Pro'),
      );
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        expect.stringContaining('M2'),
      );
      expect(page.fill).toHaveBeenCalledWith(
        '[data-testid="listing-description-input"]',
        expect.stringContaining('Excellent'),
      );
      // Assert no book/clothing fields
      const descCalls = page.fill.mock.calls.filter((call) => call[0] === '[data-testid="listing-description-input"]');
      const description = descCalls.length > 0 ? descCalls[0][1] : '';
      expect(description).not.toContain('ISBN:');
      expect(description).not.toContain('Size:');
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('buildListingDescription (exercised via createListing)', () => {
    it('fills the electronics brand and model inputs with the matching selector and value', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      await createListing(buildElectronicsListingInput('conn-1', 'item-elec-2'));

      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-brand-input"]', 'Apple');
      expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-model-input"]', 'MacBook Pro');
    });

    itOmitsMissingBookFields(subject, form);
  });

  describe('fillCategoryFields null/undefined fallbacks', () => {
    itFallsBackForNullCategoryFields(subject, form);

    itSkipsNullColor(
      subject,
      form,
      'never fills the color field at all when color is null (guarded by `if (d.color)`, not filled with an empty string)',
    );
  });

  describe('extractListingIdFromUrl anchor behavior (exercised via createListing)', () => {
    it('extracts the id when the URL has no trailing slash -- the trailing slash is optional', async () => {
      const page = makeFakePage({ url: () => 'https://www.mercari.com/us/item/m55566677' });
      wireRealSession(page);

      const result = await createListing(buildListingInput('conn-1', 'item-1'));

      expect(result).toEqual({ externalListingId: 'm55566677' });
    });

    it('falls back to input.itemId when trailing path segments follow the id -- the match must reach the end of the string', async () => {
      const page = makeFakePage({
        url: () => 'https://www.mercari.com/us/item/m55566677/reviews',
      });
      wireRealSession(page);

      const input = buildListingInput('conn-1', 'item-anchor-fallback');
      const result = await createListing(input);

      expect(result).toEqual({ externalListingId: 'item-anchor-fallback' });
    });
  });
});

describe('mercari playwright action layer', () => {
  beforeEach(beforeEachMercariPlaywrightAction);

  describe('updateListingAction fills nothing when the patch is empty', () => {
    it('calls neither fill selector when patch has no title or priceCents, but still saves', async () => {
      const page = makeFakePage();
      wireRealSession(page);

      const result = await updateListing('MERC-1', DEFAULT_TENANT_ID, 'conn-1', {});

      expect(page.fill).not.toHaveBeenCalled();
      expect(page.click).toHaveBeenCalledWith('[data-testid="listing-save-button"]');
      expect(result).toEqual({ ok: true });
    });
  });

  describe('mercariConnector', () => {
    itExposesAllConnectorMethods(mercariConnector, mercari);
  });
});
