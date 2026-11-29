'use client';

import { BOOK_CONDITIONS } from '@/lib/constants';
import { BOOK_ANCHORS } from '@/lib/tourAnchors';
import { useSubmitItemForm } from './useSubmitItemForm';
import { useFields } from './useFields';
import { useIsbnLookup } from './useIsbnLookup';
import { IsbnField } from './IsbnField';
import { BookDetailFields } from './BookDetailFields';
import { ConditionSelect } from './ConditionSelect';
import { ItemFormEnd } from './ItemFormEnd';
import { buildBookBody, INITIAL_BOOK_VALUES } from './bookForm';

export default function AddBookForm() {
  const { values, update, bind } = useFields(INITIAL_BOOK_VALUES);
  const isbn = useIsbnLookup(values.isbn, update);
  const status = useSubmitItemForm();
  const { fieldErrors, submit } = status;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isbn.rejectInvalid()) return;
    await submit({
      acquisitionCost: values.acquisitionCost,
      buildBody: (costCents) => buildBookBody(values, costCents),
    });
  }

  return (
    <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-5 max-w-lg">
      <IsbnField
        value={values.isbn}
        onChange={bind('isbn')}
        onLookup={isbn.lookup}
        loading={isbn.loading}
        message={isbn.message}
        error={isbn.checksumError || fieldErrors.isbn}
      />

      <BookDetailFields values={values} bind={bind} errors={fieldErrors} />

      <div data-tour={BOOK_ANCHORS.condition}>
        <ConditionSelect
          conditions={BOOK_CONDITIONS}
          value={values.condition}
          onChange={bind('condition')}
          error={fieldErrors.condition}
        />
      </div>

      <ItemFormEnd anchors={BOOK_ANCHORS} values={values} bind={bind} status={status} submitLabel="Add Book" />
    </form>
  );
}
