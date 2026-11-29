import { LabeledInput, PLACEHOLDER_CONTROL_CLASS } from './formFields';

interface AcquisitionFieldsProps {
  cost: string;
  onCostChange: (value: string) => void;
  costError?: string;
  date: string;
  onDateChange: (value: string) => void;
  dateError?: string;
}

/**
 * Acquisition Cost + Acquisition Date fields — byte-for-byte identical
 * markup and behavior between the book and clothing forms.
 */
export function AcquisitionFields({
  cost,
  onCostChange,
  costError,
  date,
  onDateChange,
  dateError,
}: AcquisitionFieldsProps) {
  return (
    <>
      <LabeledInput
        label="Acquisition Cost (USD) *"
        type="number"
        required
        min="0"
        step="0.01"
        value={cost}
        onValueChange={onCostChange}
        placeholder="0.00"
        className={PLACEHOLDER_CONTROL_CLASS}
        error={costError}
      />

      <LabeledInput
        label="Acquisition Date *"
        type="date"
        required
        value={date}
        onValueChange={onDateChange}
        error={dateError}
      />
    </>
  );
}
