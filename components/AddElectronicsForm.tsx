'use client';

import { ELECTRONICS_CONDITIONS } from '@/lib/constants';
import { useSubmitItemForm } from './useSubmitItemForm';
import { useFields } from './useFields';
import { ConditionSelect } from './ConditionSelect';
import { AcquisitionFields } from './AcquisitionFields';
import { SubmitButton } from './SubmitButton';
import { SubmitError } from './SubmitError';
import { ElectronicsBatteryFields, ElectronicsHardwareFields, ElectronicsIdentityFields } from './ElectronicsFields';
import { buildElectronicsBody, INITIAL_ELECTRONICS_VALUES } from './electronicsForm';

export { assignOptionalNumber } from './itemBody';

export default function AddElectronicsForm() {
  const { values, bind } = useFields(INITIAL_ELECTRONICS_VALUES);
  const { submitLoading, fieldErrors, submitError, submit } = useSubmitItemForm();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submit({
      acquisitionCost: values.acquisitionCost,
      buildBody: (costCents) => buildElectronicsBody(values, costCents),
    });
  }

  const fieldProps = { values, bind, errors: fieldErrors };

  return (
    <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-5 max-w-lg">
      <ElectronicsIdentityFields {...fieldProps} />
      <ElectronicsHardwareFields {...fieldProps} />
      <ElectronicsBatteryFields {...fieldProps} />

      <ConditionSelect
        conditions={ELECTRONICS_CONDITIONS}
        value={values.condition}
        onChange={bind('condition')}
        error={fieldErrors.condition}
      />

      <AcquisitionFields
        cost={values.acquisitionCost}
        onCostChange={bind('acquisitionCost')}
        costError={fieldErrors.acquisition_cost}
        date={values.acquisitionDate}
        onDateChange={bind('acquisitionDate')}
        dateError={fieldErrors.acquisition_date}
      />

      <SubmitError message={submitError} />
      <SubmitButton loading={submitLoading} label="Add Electronics Item" />
    </form>
  );
}
