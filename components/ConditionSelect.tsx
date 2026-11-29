import { FieldError } from './FieldError';
import { LABEL_CLASS, SelectControl } from './formFields';

interface ConditionSelectProps {
  conditions: readonly string[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * The condition <select> rendering pattern is identical between the book
 * and clothing forms — only the vocabulary (BOOK_CONDITIONS vs
 * CLOTHING_CONDITIONS) and current value differ.
 */
export function ConditionSelect({ conditions, value, onChange, error }: ConditionSelectProps) {
  return (
    <div>
      <label className={LABEL_CLASS}>Condition *</label>
      <SelectControl required value={value} onValueChange={onChange} options={conditions} />
      <FieldError message={error} />
    </div>
  );
}
