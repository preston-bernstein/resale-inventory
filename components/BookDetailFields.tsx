'use client';

import { useEffect, useState } from 'react';
import { BOOK_ANCHORS } from '@/lib/tourAnchors';
import { fetchFieldSuggestions } from '@/lib/suggestions';
import { LabeledInput, SuggestionInput } from './formFields';
import type { BookValues } from './bookForm';

interface BookDetailFieldsProps {
  values: BookValues;
  bind: (key: keyof BookValues) => (value: string) => void;
  errors: Record<string, string>;
}

// Autocomplete suggestion lists — fetched once from the operator's own
// past entries. This is a fallback for when ISBN lookup fails, isn't
// used, or the operator wants to see their own past entries.
function useBookSuggestions() {
  const [authors, setAuthors] = useState<string[]>([]);
  const [publishers, setPublishers] = useState<string[]>([]);

  useEffect(() => {
    // fetchFieldSuggestions swallows its own errors and resolves to [] on
    // failure and never rejects, so `.then()` alone is complete handling;
    // `void` just satisfies the linter's static (can't-see-that) analysis.
    void fetchFieldSuggestions('author').then(setAuthors);
    void fetchFieldSuggestions('publisher').then(setPublishers);
  }, []);

  return { authors, publishers };
}

export function BookDetailFields({ values, bind, errors }: BookDetailFieldsProps) {
  const { authors, publishers } = useBookSuggestions();
  return (
    <>
      <LabeledInput
        tour={BOOK_ANCHORS.title}
        label="Title *"
        required
        value={values.title}
        onValueChange={bind('title')}
        error={errors.title}
      />

      <SuggestionInput
        tour={BOOK_ANCHORS.author}
        label="Author *"
        required
        list="author-options"
        options={authors}
        value={values.author}
        onValueChange={bind('author')}
        error={errors.author}
      />

      <SuggestionInput
        label="Publisher"
        list="publisher-options"
        options={publishers}
        value={values.publisher}
        onValueChange={bind('publisher')}
      />
    </>
  );
}
