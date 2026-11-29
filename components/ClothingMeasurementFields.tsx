import { CLOTHING_MEASUREMENT_FIELDS, type ClothingMeasurementField } from '@/lib/clothing';
import { CLOTHING_ANCHORS } from '@/lib/tourAnchors';
import { LabeledInput } from './formFields';
import type { ClothingFieldsProps } from './clothingForm';

// Title-Case label for each measurement field, e.g. pit_to_pit_in -> "Pit to Pit (in)".
const MEASUREMENT_LABELS: Record<ClothingMeasurementField, string> = {
  pit_to_pit_in: 'Pit to Pit (in)',
  length_in: 'Length (in)',
  sleeve_length_in: 'Sleeve Length (in)',
  waist_in: 'Waist (in)',
  rise_in: 'Rise (in)',
  inseam_in: 'Inseam (in)',
  leg_opening_in: 'Leg Opening (in)',
  hip_in: 'Hip (in)',
};

export function ClothingMeasurementFields({ values, update, errors }: Omit<ClothingFieldsProps, 'bind'>) {
  return (
    <div data-tour={CLOTHING_ANCHORS.measurements}>
      {CLOTHING_MEASUREMENT_FIELDS.map(field => (
        <LabeledInput
          key={field}
          label={MEASUREMENT_LABELS[field]}
          type="number"
          step="0.1"
          min="0"
          value={values.measurements[field]}
          onValueChange={value => update({ measurements: { ...values.measurements, [field]: value } })}
          error={errors[field]}
        />
      ))}
    </div>
  );
}
