import { it, expect, describe } from 'vitest';
import type { ListingInput } from '@/lib/connectors/types';
import type { FakePage, PageSubject } from './playwrightSubject';

// Description-building and category-field cases (grailed, mercari, vinted).

export interface FormCase {
  /** Prefix of the form's test ids. */
  form: 'listing' | 'upload';
  clothing: () => ListingInput;
  book: () => ListingInput;
}

async function createOnFakePage(subject: PageSubject, input: ListingInput): Promise<FakePage> {
  const page = subject.makeFakePage();
  subject.wireRealSession(page);
  await subject.connector.createListing(input);
  return page;
}

async function expectDescription(
  subject: PageSubject,
  { form }: FormCase,
  { input, expected }: { input: ListingInput; expected: string },
) {
  const page = await createOnFakePage(subject, input);
  expect(page.fill).toHaveBeenCalledWith(`[data-testid="${form}-description-input"]`, expected);
}

function withNullDetails(input: ListingInput, ...fields: string[]): ListingInput {
  const details = input.details as unknown as Record<string, unknown>;
  for (const field of fields) details[field] = null;
  return input;
}

export function itJoinsClothingFields(subject: PageSubject, form: FormCase, color: string) {
  it('joins all present clothing fields with newlines, in brand/size/color/condition order', async () => {
    await expectDescription(subject, form, {
      input: form.clothing(),
      expected: `Brand: Acme\nSize: M\nColor: ${color}\nCondition: GUC`,
    });
  });
}

export function itOmitsNullClothingField(subject: PageSubject, form: FormCase, name: string) {
  it(name, async () => {
    await expectDescription(subject, form, {
      input: withNullDetails(form.clothing(), 'color'),
      expected: 'Brand: Acme\nSize: M\nCondition: GUC',
    });
  });
}

export function itJoinsBookFields(subject: PageSubject, form: FormCase) {
  it('joins all present book fields with newlines, in author/publisher/isbn/condition order', async () => {
    await expectDescription(subject, form, {
      input: form.book(),
      expected: 'By Jane Author\nPublisher: Acme Press\nISBN: 9780000000000\nCondition: Good',
    });
  });
}

export function itOmitsMissingBookFields(subject: PageSubject, form: FormCase) {
  it('omits missing book fields (publisher/isbn null) rather than leaving blank lines', async () => {
    await expectDescription(subject, form, {
      input: withNullDetails(form.book(), 'publisher', 'isbn'),
      expected: 'By Jane Author\nCondition: Good',
    });
  });
}

export function itFallsBackForNullCategoryFields(subject: PageSubject, { form, clothing }: FormCase) {
  const cases = [
    { field: 'brand', id: 'brand' },
    { field: 'size_label', id: 'size' },
  ];
  for (const { field, id } of cases) {
    it(`falls back to an empty string for ${field} when null, never a placeholder value`, async () => {
      const page = await createOnFakePage(subject, withNullDetails(clothing(), field));

      expect(page.fill).toHaveBeenCalledWith(`[data-testid="${form}-${id}-input"]`, '');
    });
  }
}

export function itSkipsNullColor(subject: PageSubject, { form, clothing }: FormCase, name: string) {
  it(name, async () => {
    const page = await createOnFakePage(subject, withNullDetails(clothing(), 'color'));

    // expect.anything() excludes null/undefined, so assert on the selectors
    // actually used.
    const colorFillCalls = page.fill.mock.calls.filter(
      ([selector]) => selector === `[data-testid="${form}-color-input"]`,
    );
    expect(colorFillCalls).toHaveLength(0);
  });
}

/** The description and category-field blocks shared by grailed and vinted. */
export function describeDescriptionCases(subject: PageSubject, form: FormCase, color: string) {
  describe('buildListingDescription (exercised via createListing)', () => {
    itJoinsClothingFields(subject, form, color);
    itOmitsNullClothingField(subject, form, 'omits a clothing field entirely (no blank line) when its value is null');
    itJoinsBookFields(subject, form);
    itOmitsMissingBookFields(subject, form);
  });

  describe('fillCategoryFields null/undefined fallbacks', () => {
    itFallsBackForNullCategoryFields(subject, form);
    itSkipsNullColor(subject, form, 'never fills the color field at all when color is null (guarded by `if (d.color)`)');
  });
}
