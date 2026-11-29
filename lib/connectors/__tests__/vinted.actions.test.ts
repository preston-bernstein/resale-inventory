import { describe, it, expect, beforeEach, beforeAll } from 'vitest';
import {
  ITEM_ID,
  beforeAllVintedPlaywrightAction,
  beforeEachVintedPlaywrightAction,
  buildBookListingInput,
  buildListingInput,
  makeFakePage,
  mockScrubSecrets,
  wireRealSession,
  vintedSubject,
} from './vinted.fixtures';
import * as vinted from '@/lib/connectors/vinted';
import { createListing, classifyVintedSuspension, vintedConnector } from '@/lib/connectors/vinted';
import { itExposesAllConnectorMethods } from './playwrightSessionCases';
import { itScrubsWithEmptySecrets, itChecksAuthSelector, itPerformsLogin } from './playwrightHookCases';
import {
  itReturnsNotFoundOnUpdate,
  itFillsOnlyPatchedFields,
  itClicksMarkSoldOnlyWhenFound,
  itClicksDelistOnlyWhenFound,
} from './playwrightPageActionCases';

import type { ActionPages } from './playwrightPageActionCases';
import type { FormCase } from './playwrightDescriptionCases';
import { describeDescriptionCases } from './playwrightDescriptionCases';

const subject = vintedSubject(vinted);
const pages: ActionPages = {
  noun: 'item',
  missingId: '404-listing',
  editUrl: (id) => `https://www.vinted.com/items/${id}/edit`,
  detailUrl: (id) => `https://www.vinted.com/items/${id}`,
  notFoundSelector: '[data-testid="item-not-found"]',
  form: 'upload',
  detail: 'item',
};
const form: FormCase = { form: 'upload', clothing: buildListingInput, book: buildBookListingInput };

describe('vinted playwright action layer', () => {
  beforeAll(beforeAllVintedPlaywrightAction);
  beforeEach(beforeEachVintedPlaywrightAction);

  describe('updateListingAction (real callback invoked via a wired withSession)', () => {
    itReturnsNotFoundOnUpdate(
      subject,
      pages,
      'navigates to the item edit page and returns not_found without filling/clicking anything when the item is missing',
    );

    itFillsOnlyPatchedFields(subject, pages);
  });

  describe('markSoldAction / delistAction (real callback invoked via a wired withSession)', () => {
    itClicksMarkSoldOnlyWhenFound(subject, pages);

    itClicksDelistOnlyWhenFound(subject, pages);
  });

  describe('suspension regex: \\s+ (one-or-more) vs \\s (exactly-one) boundary cases', () => {
    it('vinted pattern 1 (account has been disabled/banned) matches with double spaces at every gap', () => {
      expect(classifyVintedSuspension('Your account  has  been  banned.')).not.toBeNull();
    });

    it('vinted pattern 2 (your account is/has been ... blocked/restricted/suspended) matches with double spaces at every gap', () => {
      expect(
        classifyVintedSuspension('your  account  has  been  temporarily  blocked for review.'),
      ).not.toBeNull();
    });

    it('vinted pattern 2 matches without "temporarily" -- that group is optional, not mandatory', () => {
      expect(classifyVintedSuspension('Your account is blocked.')).not.toBeNull();
    });

    it('vinted pattern 3 (this account is/has been closed) matches with double spaces at every gap', () => {
      expect(classifyVintedSuspension('this  account  has  been  closed permanently.')).not.toBeNull();
    });

    it('vinted pattern 4 (violated of our/vinted\'s terms/polic) matches with double spaces at every gap', () => {
      expect(classifyVintedSuspension('This is a violation  of  our  terms of service.')).not.toBeNull();
    });

    it('vinted pattern 4 matches "vinteds" (no apostrophe) -- the apostrophe is optional, not mandatory', () => {
      expect(classifyVintedSuspension('This is a violation of vinteds policy.')).not.toBeNull();
    });
  });
});

describe('vinted playwright action layer', () => {
  beforeAll(beforeAllVintedPlaywrightAction);
  beforeEach(beforeEachVintedPlaywrightAction);

  describe('detectAndRecordSuspension scrubs with an empty secrets list', () => {
    itScrubsWithEmptySecrets(subject, {
      banner: 'Your account has been banned.',
      scrubSecrets: mockScrubSecrets,
    });
  });

  describe('isAuthenticatedVintedSession / isItemNotFound check the EXACT selector string', () => {
    itChecksAuthSelector(
      subject,
      '[data-testid="wardrobe-nav-link"]',
      'validateSession reports authenticated only when isVisible is asked for the real wardrobe-nav selector',
    );

  });

  describe('performLogin session hook (invoked directly against a fake page)', () => {
    itPerformsLogin(subject, {
      name: 'navigates to /member/login, fills the credential VALUE, submits, and waits for the wardrobe-nav selector',
      loginUrl: 'https://www.vinted.com/member/login',
      navSelector: '[data-testid="wardrobe-nav-link"]',
    });
  });

  describeDescriptionCases(subject, form, 'Blue');
});

describe('vinted playwright action layer', () => {
  beforeAll(beforeAllVintedPlaywrightAction);
  beforeEach(beforeEachVintedPlaywrightAction);

  describe('extractListingIdFromUrl anchor behavior (exercised via createListing)', () => {
    it('extracts the id when the URL has no trailing slash', async () => {
      const page = makeFakePage({ url: () => 'https://www.vinted.com/items/555666' });
      wireRealSession(page);

      const result = await createListing(buildListingInput());

      expect(result).toEqual({ externalListingId: '555666' });
    });

    it('extracts the id when a "-slug" suffix follows the digits', async () => {
      const page = makeFakePage({ url: () => 'https://www.vinted.com/items/555666-cool-jacket' });
      wireRealSession(page);

      const result = await createListing(buildListingInput());

      expect(result).toEqual({ externalListingId: '555666' });
    });

    it('falls back to input.itemId when trailing non-slug path segments follow the id', async () => {
      const page = makeFakePage({ url: () => 'https://www.vinted.com/items/555666/reviews' });
      wireRealSession(page);

      const result = await createListing(buildListingInput());

      expect(result).toEqual({ externalListingId: ITEM_ID });
    });
  });

  describe('vintedConnector', () => {
    itExposesAllConnectorMethods(vintedConnector, vinted);
  });
});
