import {
  fillClothingFields,
  type PlaywrightPageLike,
} from '@/lib/connectors/playwrightSession';
import {
  asPage,
  buildPlaywrightConnector,
  pacedGuards,
  LISTING_FORM_SELECTORS,
  LISTING_CLOTHING_SELECTORS,
  sellFormAction,
  sessionHooksFor,
  suspensionClassifier,
  type PlaywrightSite,
} from '@/lib/connectors/playwrightConnector';
import type { ClothingDetails, ElectronicsDetails } from '@/lib/types';
import type {
  Connector,
  ListingInput,
} from '@/lib/connectors/types';

// Mercari connector. It drives Mercari through the shared Playwright module;
// see playwrightConnector.ts for the 5 Connector methods, the guards and the
// selector rules.
//
// Mercari publishes no relist-cooldown or share-cap policy, so there is no
// durable ban-risk state. The one mitigation is enforcePacing('mercari',
// connectionId), which runs before any browser action in the 4 mutating
// methods.
//
// No live Mercari seller account exists, so every selector below is a best-effort
// guess for a maintainer with account access to correct.

const MERCARI_BASE_URL = 'https://www.mercari.com';

/**
 * True if the current page looks like an authenticated Mercari seller view
 * (account/sell-dashboard chrome visible), rather than a login/signin
 * redirect. Real selector TBD against a live account -- placeholder checks
 * for a "My Page"/account nav element assumed to exist on Mercari's
 * authenticated header. Any failure reading the page (closed page,
 * navigation error) is treated as "not authenticated" rather than thrown,
 * matching playwrightSession.ts's SessionHooks#validateSession contract (a
 * boolean, never a throw).
 */
async function isAuthenticatedMercariSession(page: PlaywrightPageLike): Promise<boolean> {
  try {
    return await page.isVisible('[data-testid="account-nav-link"]');
  } catch {
    return false;
  }
}

/**
 * Mercari login flow -- exactly one navigate+submit attempt, invoked by
 * withSession() only when the persisted session fails validation.
 * validateSessionReadOnly() never calls this (see playwrightSession.ts).
 * Fills the credential VALUE only, never interpolated into a selector.
 *
 * NOTE: this increment's credential payload (playwrightSession.ts's
 * PlaywrightCredentialPayload) only threads through a single `credential`
 * string, matching every other Playwright-driven connector's
 * SessionHooks#performLogin contract. A maintainer wiring this against a
 * live Mercari account will also need a login-identifier (email/phone)
 * field on the stored credential to fill the login form's first input --
 * not modeled here since no connection payload carries one yet.
 */
async function performMercariLogin(page: unknown, credential: string): Promise<void> {
  const p = asPage(page);
  await p.goto(`${MERCARI_BASE_URL}/login`);
  await p.fill('[data-testid="login-form-password-input"]', credential);
  await p.click('[data-testid="login-form-submit-button"]');
  await p.waitForSelector('[data-testid="account-nav-link"]', { timeout: 15000 }).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Suspension classification
// ---------------------------------------------------------------------------

/**
 * Best-effort, documented-as-such text patterns Mercari is known to show on
 * a deactivated/suspended/restricted account. Matched against raw page
 * content (not a specific selector) since the exact banner markup for this
 * state hasn't been verified against a live account in this increment -- a
 * maintainer with account access should replace this with a real selector
 * check once one is confirmed. Deliberately narrow: generic error/timeout
 * text must NOT match here, or a transient navigation hiccup would wrongly
 * suspend a healthy connection.
 */
const MERCARI_SUSPENSION_PATTERNS: RegExp[] = [
  /account\s+has\s+been\s+(?:deactivated|disabled)/i,
  /your\s+account\s+(?:is|has\s+been)\s+(?:temporarily\s+)?(?:restricted|suspended|locked)/i,
  /account\s+suspension/i,
  /violat(?:ed|ion)s?\s+of\s+(?:our|mercari'?s)\s+(?:terms|polic)/i,
];

export const classifyMercariSuspension = suspensionClassifier('mercari', MERCARI_SUSPENSION_PATTERNS);

// ---------------------------------------------------------------------------
// Listing content helpers
// ---------------------------------------------------------------------------

/**
 * Fills Mercari's category-specific fields (brand/size/color for clothing,
 * brand/model for electronics, a "Books" category checkbox for books). Real
 * Mercari category-picker selectors are a multi-step dropdown/typeahead flow
 * not modeled in detail here -- documented as the maintainer's next step
 * against a live account; this best-effort version fills the fields the
 * create-listing form is known to expose as plain inputs.
 */
async function fillCategoryFields(page: PlaywrightPageLike, input: ListingInput): Promise<void> {
  if (input.category === 'clothing') {
    await fillClothingFields(page, input.details as ClothingDetails, LISTING_CLOTHING_SELECTORS);
    return;
  }

  if (input.category === 'electronics') {
    await fillElectronicsFields(page, input.details as ElectronicsDetails);
    return;
  }

  await page.check('[data-testid="listing-category-books"]');
}

/**
 * Fills Mercari's electronics-specific fields (brand/model). The remaining
 * spec fields (processor/ram/storage/screen size/battery health/cycle
 * count) and condition ride along in the free-text description via
 * buildListingDescription rather than separate structured fields, same
 * convention as swappa.ts's fillDeviceSpecFields.
 */
async function fillElectronicsFields(page: PlaywrightPageLike, details: ElectronicsDetails): Promise<void> {
  await page.fill('[data-testid="listing-brand-input"]', details.brand);
  await page.fill('[data-testid="listing-model-input"]', details.model);
}

/**
 * Mercari listing URLs are shaped
 * https://www.mercari.com/us/item/<listingId>/ -- the id is the last
 * slash-delimited path segment. Best-effort/documented shape, not confirmed
 * against a live account.
 */
function extractListingIdFromUrl(url: string): string | null {
  const match = url.match(/\/item\/([a-zA-Z0-9]+)\/?$/);
  return match ? match[1] : null;
}

function listingPageUrl(externalListingId: string): string {
  return `${MERCARI_BASE_URL}/us/item/${externalListingId}/`;
}

function listingEditPageUrl(externalListingId: string): string {
  return `${MERCARI_BASE_URL}/us/sell/edit/${externalListingId}/`;
}

// ---------------------------------------------------------------------------
// Connector methods
// ---------------------------------------------------------------------------

const createListingAction = sellFormAction({
  createUrl: `${MERCARI_BASE_URL}/sell/`,
  inputPrefix: 'listing',
  fillDetails: fillCategoryFields,
  photoInput: '[data-testid="listing-photo-upload-input"]',
  submitButton: '[data-testid="list-item-submit-button"]',
  createdUrl: /\/item\//,
  extractListingId: extractListingIdFromUrl,
});

const SITE: PlaywrightSite = {
  platform: 'mercari',
  buildHooks: sessionHooksFor({
    isAuthenticated: isAuthenticatedMercariSession,
    performLogin: performMercariLogin,
    classifySuspension: classifyMercariSuspension,
  }),
  detailPageUrl: listingPageUrl,
  editPageUrl: listingEditPageUrl,
  selectors: { ...LISTING_FORM_SELECTORS, notFound: '[data-testid="item-not-found"]' },
};

/**
 * Raw (ungated) Mercari Connector implementation -- wrap with
 * gate.ts#buildConnector('mercari', mercariConnector) before exposing to
 * callers, same convention as every other platform.
 */
export const mercariConnector: Connector = buildPlaywrightConnector(SITE, createListingAction, pacedGuards('mercari'));

export const { createListing, updateListing, markSold, delist, checkConnectionHealth } = mercariConnector;
