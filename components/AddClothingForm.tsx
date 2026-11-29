'use client';

import { CLOTHING_CONDITIONS } from '@/lib/constants';
import { CLOTHING_ANCHORS } from '@/lib/tourAnchors';
import { useSubmitItemForm } from './useSubmitItemForm';
import { useClothingForm } from './useClothingForm';
import { BrandCombobox } from './BrandCombobox';
import { ClothingSizeSection } from './ClothingSizeSection';
import { ClothingVocabFields } from './ClothingVocabFields';
import { ClothingTitleField } from './ClothingTitleField';
import { ClothingMeasurementFields } from './ClothingMeasurementFields';
import { ConditionSelect } from './ConditionSelect';
import { ItemFormEnd } from './ItemFormEnd';
import { LabeledInput } from './formFields';
import { buildClothingBody } from './clothingForm';

export default function AddClothingForm() {
  const { values, update, bind, sizeOptions } = useClothingForm();
  const status = useSubmitItemForm();
  const { fieldErrors, submit } = status;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submit({
      acquisitionCost: values.acquisitionCost,
      buildBody: (costCents) => buildClothingBody(values, costCents),
    });
  }

  const fieldProps = { values, bind, update, errors: fieldErrors };

  return (
    <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-5 max-w-lg">
      <div data-tour={CLOTHING_ANCHORS.brand}>
        <BrandCombobox value={values.brand} onChange={bind('brand')} error={fieldErrors.brand} />
      </div>

      <ClothingSizeSection {...fieldProps} sizeOptions={sizeOptions} />

      <ClothingVocabFields {...fieldProps} />

      <ClothingTitleField value={values.title} onChange={title => update({ title, titleTouched: true })} />

      <div data-tour={CLOTHING_ANCHORS.condition}>
        <ConditionSelect conditions={CLOTHING_CONDITIONS} value={values.condition} onChange={bind('condition')} error={fieldErrors.condition} />
      </div>

      <LabeledInput
        label="Weight (oz)"
        type="number"
        step="1"
        min="0"
        value={values.weightOz}
        onValueChange={bind('weightOz')}
        error={fieldErrors.weight_oz}
      />

      <ClothingMeasurementFields {...fieldProps} />

      <ItemFormEnd anchors={CLOTHING_ANCHORS} values={values} bind={bind} status={status} submitLabel="Add Clothing Item" />
    </form>
  );
}
