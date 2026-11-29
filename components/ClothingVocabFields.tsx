import { VocabCombobox } from './VocabCombobox';
import type { ClothingFieldsProps } from './clothingForm';

export function ClothingVocabFields({ values, bind, errors }: Omit<ClothingFieldsProps, 'update'>) {
  return (
    <>
      <div>
        <VocabCombobox
          value={values.color}
          onChange={bind('color')}
          error={errors.color}
          endpoint="/api/colors"
          responseKey="colors"
          suggestionField="color"
          label="Color"
          maxLength={255}
        />
      </div>

      <div>
        <VocabCombobox
          value={values.material}
          onChange={bind('material')}
          error={errors.material}
          endpoint="/api/materials"
          responseKey="materials"
          suggestionField="material"
          label="Material"
          maxLength={255}
        />
      </div>

      <div>
        <VocabCombobox
          value={values.genderDepartment}
          onChange={bind('genderDepartment')}
          error={errors.gender_department}
          endpoint="/api/departments"
          responseKey="departments"
          suggestionField="gender_department"
          label="Department"
          maxLength={255}
        />
      </div>
    </>
  );
}
