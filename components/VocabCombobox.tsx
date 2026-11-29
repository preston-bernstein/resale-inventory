'use client';

import { useId } from 'react';
import { FieldError } from './FieldError';
import { CONTROL_CLASS, LABEL_CLASS } from './formFields';
import { ComboboxListbox } from './ComboboxListbox';
import {
  rankByFrequency,
  moveHighlightIndex,
  buildComboOptions,
  hasExactCanonicalMatch,
  formatFieldLabel,
  computeAriaControls,
  computeActiveDescendant,
  shouldShowListbox,
} from './comboboxOptions';
import { useVocabItems, useComboboxNavigation } from './useVocabCombobox';

interface VocabComboboxProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  endpoint: string; // e.g. '/api/colors'
  responseKey: string; // e.g. 'colors' — matches the endpoint's JSON key
  suggestionField: string; // fetchFieldSuggestions field key, e.g. 'color'
  label: string; // e.g. 'Color'
  required?: boolean; // default false
  maxLength: number; // e.g. 255
}

export { rankByFrequency, moveHighlightIndex, buildComboOptions };

/** Fetches the vocabulary and builds the listbox options for the typed value. */
function useVocabOptions(props: VocabComboboxProps) {
  const { items, frequency } = useVocabItems(props.endpoint, props.responseKey, props.suggestionField);

  const trimmedValue = props.value.trim();
  const lowerValue = trimmedValue.toLowerCase();

  const filtered = items.filter(item => item.canonical_name.toLowerCase().includes(lowerValue));
  const ranked = rankByFrequency(filtered, frequency);

  const hasExactMatch = hasExactCanonicalMatch(items, trimmedValue);
  return buildComboOptions(ranked, trimmedValue, hasExactMatch, props.label);
}

function LengthHint({ label, value, maxLength }: { label: string; value: string; maxLength: number }) {
  if (value.length <= maxLength) return null;
  return (
    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
      {label} is longer than the {maxLength}-character limit.
    </p>
  );
}

interface ComboboxControlProps {
  inputId: string;
  value: string;
  required: boolean;
  onChange: (value: string) => void;
  options: ReturnType<typeof buildComboOptions>;
}

/** The input and its listbox. */
function ComboboxControl({ inputId, value, required, onChange, options }: ComboboxControlProps) {
  const listboxId = useId();
  const { open, setOpen, highlightedIndex, setHighlightedIndex, selectOption, handleKeyDown } =
    useComboboxNavigation(options, onChange);

  return (
    <div className="relative">
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={computeAriaControls(open, options.length, listboxId)}
        aria-autocomplete="list"
        aria-activedescendant={computeActiveDescendant(open, highlightedIndex, listboxId)}
        autoComplete="off"
        required={required}
        value={value}
        onChange={e => {
          onChange(e.target.value);
          setOpen(true);
          setHighlightedIndex(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={e => {
          onChange(e.target.value);
          setOpen(false);
        }}
        onKeyDown={handleKeyDown}
        className={CONTROL_CLASS}
      />
      {shouldShowListbox(open, options.length) && (
        <ComboboxListbox
          listboxId={listboxId}
          options={options}
          highlightedIndex={highlightedIndex}
          onSelect={selectOption}
          onHighlight={setHighlightedIndex}
        />
      )}
    </div>
  );
}

export function VocabCombobox(props: VocabComboboxProps) {
  const { value, onChange, error, label, required = false, maxLength } = props;
  const inputId = useId();
  const options = useVocabOptions(props);

  return (
    <div>
      <label htmlFor={inputId} className={LABEL_CLASS}>
        {formatFieldLabel(label, required)}
      </label>
      <ComboboxControl inputId={inputId} value={value} required={required} onChange={onChange} options={options} />
      <LengthHint label={label} value={value} maxLength={maxLength} />
      <FieldError message={error} />
    </div>
  );
}
