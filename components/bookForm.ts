import { assignOptionalText } from './itemBody';

export const INITIAL_BOOK_VALUES = {
  isbn: '',
  title: '',
  author: '',
  publisher: '',
  condition: 'Good',
  acquisitionCost: '',
  acquisitionDate: '',
};

export type BookValues = typeof INITIAL_BOOK_VALUES;

export function buildBookBody(values: BookValues, costCents: number): Record<string, unknown> {
  const body: Record<string, unknown> = {
    category: 'book',
    title: values.title.trim(),
    author: values.author.trim(),
    condition: values.condition,
    acquisition_cost: costCents,
    acquisition_date: values.acquisitionDate,
  };
  assignOptionalText(body, 'isbn', values.isbn);
  assignOptionalText(body, 'publisher', values.publisher);
  return body;
}
