import { it, expect } from 'vitest';
import type { ListingInput } from '@/lib/connectors/types';
import { expectElectronicsText } from './electronicsAssertions';
import type { FakePage, PageSubject } from './playwrightSubject';

// Assertions and cases about the create-listing action, shared across the
// Playwright connector suites.

/**
 * Selector safety: every fill() selector is a static data-testid string, never
 * the tenant's title or description text interpolated into a selector.
 */
export function expectStaticSelectors(page: FakePage, title: string) {
  for (const call of page.fill.mock.calls) {
    const [selector] = call;
    expect(selector).toMatch(/^\[data-testid="/);
    expect(selector).not.toContain(title);
  }
}

export function expectClothingFills(page: FakePage, color: string) {
  expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-brand-input"]', 'Acme');
  expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-size-input"]', 'M');
  expect(page.fill).toHaveBeenCalledWith('[data-testid="listing-color-input"]', color);
}

export function expectElectronicsDescription(page: FakePage) {
  const descCalls = page.fill.mock.calls.filter((call) => call[0] === '[data-testid="listing-description-input"]');
  expect(descCalls.length).toBeGreaterThan(0);
  const description = descCalls[0][1];
  expectElectronicsText(description);
}

interface IdAnchorCase {
  /** A listing URL that ends in the id 445566. */
  listingUrl: string;
  inputFor: (itemId: string) => ListingInput;
}

export function itAnchorsListingId(subject: PageSubject, { listingUrl, inputFor }: IdAnchorCase) {
  const createAt = (url: string, itemId: string) => {
    subject.wireRealSession(subject.makeFakePage({ url: () => url }));
    return subject.connector.createListing(inputFor(itemId));
  };

  it('extracts the id when the URL has no trailing slug or slash', async () => {
    const result = await createAt(listingUrl, 'item-1');

    expect(result).toEqual({ externalListingId: '445566' });
  });

  it('falls back to input.itemId when trailing non-slug path segments follow the id', async () => {
    const result = await createAt(`${listingUrl}/reviews`, 'item-anchor-fallback');

    expect(result).toEqual({ externalListingId: 'item-anchor-fallback' });
  });
}

export function itSkipsUploadWithoutPhotos(subject: PageSubject, input: () => ListingInput) {
  it('never calls setInputFiles when there are no photos', async () => {
    const page = subject.makeFakePage();
    subject.wireRealSession(page);

    await subject.connector.createListing(input());

    expect(page.setInputFiles).not.toHaveBeenCalled();
  });
}

export function expectBookDescription(page: FakePage) {
  expect(page.fill).toHaveBeenCalledWith(
    '[data-testid="listing-description-input"]',
    'By Jane Author\nPublisher: Acme Press\nISBN: 9780000000000\nCondition: Good',
  );
  expect(page.fill).not.toHaveBeenCalledWith('[data-testid="listing-brand-input"]', expect.anything());
  expect(page.fill).not.toHaveBeenCalledWith('[data-testid="listing-size-input"]', expect.anything());
}

/** The submit click, the redirect wait and the id harvested from a /listings/998877 URL. */
export function expectSubmittedListing(page: FakePage, result: unknown) {
  expect(page.click).toHaveBeenCalledWith('[data-testid="list-item-submit-button"]');
  expect(page.waitForURL).toHaveBeenCalledWith(/\/listings\//);
  expect(result).toEqual({ externalListingId: '998877' });
}

/** Creates a listing with two photos given out of order, and checks the upload is sorted. */
export async function expectSortedPhotoUpload(
  subject: PageSubject,
  input: ListingInput,
  selector: string,
) {
  const page = subject.makeFakePage();
  subject.wireRealSession(page);
  const originalPhotos = [
    { id: 'p2', path: '/tmp/second.jpg', sort_order: 2 },
    { id: 'p1', path: '/tmp/first.jpg', sort_order: 1 },
  ];
  input.photos = originalPhotos;

  await subject.connector.createListing(input);

  expect(page.setInputFiles).toHaveBeenCalledWith(selector, ['/tmp/first.jpg', '/tmp/second.jpg']);
  // The `.slice()` before `.sort()` must copy: the caller's array is never
  // replaced or reordered in place.
  expect(input.photos).toBe(originalPhotos);
  expect(originalPhotos.map((p) => p.id)).toEqual(['p2', 'p1']);
}
