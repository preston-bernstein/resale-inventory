import { SIZE_SYSTEMS, type SizeSystem } from '@/lib/clothing';
import { CLOTHING_ANCHORS } from '@/lib/tourAnchors';
import { SizeSystemPicker } from './SizeSystemPicker';
import { FieldError } from './FieldError';
import { LABEL_CLASS, LabeledInput, SelectControl, SuggestionInput } from './formFields';
import type { ClothingFieldsProps } from './clothingForm';

type SizeProps = Pick<ClothingFieldsProps, 'values' | 'bind'>;

function FreeTextSize({ values, bind, sizeOptions }: SizeProps & { sizeOptions: string[] }) {
  return (
    <SuggestionInput
      label="Size *"
      required
      list="size-options"
      options={sizeOptions}
      value={values.sizeLabel}
      onValueChange={bind('sizeLabel')}
    >
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
        Enter exactly as shown on the tag — sizes aren&apos;t standardized across brands
        {sizeOptions.length > 0 && ' — suggestions below are sizes you\'ve used for this brand before'}
      </p>
    </SuggestionInput>
  );
}

function WaistInseamInputs({ values, bind }: SizeProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <LabeledInput label="Waist *" type="number" min="0" required value={values.waist} onValueChange={bind('waist')} />
      <LabeledInput label="Inseam *" type="number" min="0" required value={values.inseam} onValueChange={bind('inseam')} />
    </div>
  );
}

export function ClothingSizeSection({ values, bind, update, errors, sizeOptions }: ClothingFieldsProps & { sizeOptions: string[] }) {
  const { sizeSystem } = values;

  // Switching size systems clears any size data entered under the previous
  // system — a stale free-text or waist/inseam value isn't valid once the
  // vocabulary changes.
  function handleSizeSystemChange(next: SizeSystem | null) {
    update({ sizeSystem: next, sizeLabel: '', waist: '', inseam: '' });
  }

  return (
    <div data-tour={CLOTHING_ANCHORS.size}>
      <SizeSystemPicker value={sizeSystem} onChange={handleSizeSystemChange} />

      {sizeSystem === null && <FreeTextSize values={values} bind={bind} sizeOptions={sizeOptions} />}

      {(sizeSystem === 'letter' || sizeSystem === 'shoe') && (
        <div>
          <label className={LABEL_CLASS}>Size *</label>
          <SelectControl
            required
            value={values.sizeLabel}
            onValueChange={bind('sizeLabel')}
            options={SIZE_SYSTEMS[sizeSystem]}
            emptyLabel="Select..."
          />
        </div>
      )}

      {sizeSystem === 'numeric_waist_inseam' && <WaistInseamInputs values={values} bind={bind} />}

      <FieldError message={errors.size_label} />
    </div>
  );
}
