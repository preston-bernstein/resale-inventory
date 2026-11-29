import type { SizeSystem } from '@/lib/clothing';
import { FieldError } from './FieldError';
import { CONTROL_CLASS, LABEL_CLASS } from './formFields';

interface SizeSystemPickerProps {
  value: SizeSystem | null;
  onChange: (value: SizeSystem | null) => void;
  error?: string;
}

export function SizeSystemPicker({ value, onChange, error }: SizeSystemPickerProps) {
  return (
    <div>
      <label className={LABEL_CLASS}>Size system</label>
      <select
        value={value ?? ''}
        onChange={e => onChange(e.target.value === '' ? null : e.target.value as SizeSystem)}
        className={CONTROL_CLASS}
      >
        <option value="">Free text</option>
        <option value="letter">Letter (XS–XXL)</option>
        <option value="shoe">Shoe size</option>
        <option value="numeric_waist_inseam">Numeric (waist × inseam)</option>
      </select>
      <FieldError message={error} />
    </div>
  );
}
