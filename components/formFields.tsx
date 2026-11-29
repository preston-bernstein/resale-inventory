import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { FieldError } from './FieldError';

export const LABEL_CLASS = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

const CONTROL_BASE =
  'border border-gray-300 dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100';
const FOCUS_CLASS = 'focus:outline-none focus:ring-1 focus:ring-gray-400 dark:focus:ring-gray-500';

export const CONTROL_CLASS = `w-full ${CONTROL_BASE} ${FOCUS_CLASS}`;
export const PLACEHOLDER_CONTROL_CLASS = `w-full ${CONTROL_BASE} dark:placeholder-gray-500 ${FOCUS_CLASS}`;
export const INLINE_CONTROL_CLASS = `flex-1 ${CONTROL_BASE} dark:placeholder-gray-500 ${FOCUS_CLASS}`;

type NativeInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'className'>;

interface TextInputProps extends NativeInputProps {
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function TextInput({ value, onValueChange, className = CONTROL_CLASS, type = 'text', ...rest }: TextInputProps) {
  return (
    <input {...rest} type={type} value={value} onChange={e => onValueChange(e.target.value)} className={className} />
  );
}

interface LabeledInputProps extends TextInputProps {
  label: ReactNode;
  error?: string;
  /** Presale-tour anchor, set on the field's wrapper. */
  tour?: string;
  /** Extra content under the input, e.g. a datalist or a hint. */
  children?: ReactNode;
}

/** A label, one input, optional extra content and the field's error. */
export function LabeledInput({ label, error, tour, children, ...input }: LabeledInputProps) {
  return (
    <div data-tour={tour}>
      <label className={LABEL_CLASS}>{label}</label>
      <TextInput {...input} />
      {children}
      <FieldError message={error} />
    </div>
  );
}

/** Free-text input with a datalist of the operator's past entries. */
export function SuggestionInput({ options, list, children, ...props }: LabeledInputProps & { options: string[]; list: string }) {
  return (
    <LabeledInput {...props} list={list}>
      <datalist id={list}>
        {options.map(o => <option key={o} value={o} />)}
      </datalist>
      {children}
    </LabeledInput>
  );
}

interface SelectControlProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'className'> {
  onValueChange: (value: string) => void;
  options: readonly string[];
  /** Text of a leading empty-value option, when the select has one. */
  emptyLabel?: string;
}

export function SelectControl({ onValueChange, options, emptyLabel, ...rest }: SelectControlProps) {
  return (
    <select {...rest} onChange={e => onValueChange(e.target.value)} className={CONTROL_CLASS}>
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
