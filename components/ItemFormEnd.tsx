import { AcquisitionFields } from './AcquisitionFields';
import { SubmitButton } from './SubmitButton';
import { SubmitError } from './SubmitError';

interface ItemFormEndProps {
  anchors: { acquisition: string; submit: string };
  values: { acquisitionCost: string; acquisitionDate: string };
  bind: (key: 'acquisitionCost' | 'acquisitionDate') => (value: string) => void;
  status: { fieldErrors: Record<string, string>; submitError: string; submitLoading: boolean };
  submitLabel: string;
}

/** The tail of a tour-anchored "add item" form: acquisition fields, submit error and button. */
export function ItemFormEnd({ anchors, values, bind, status, submitLabel }: ItemFormEndProps) {
  return (
    <>
      <div data-tour={anchors.acquisition}>
        <AcquisitionFields
          cost={values.acquisitionCost}
          onCostChange={bind('acquisitionCost')}
          costError={status.fieldErrors.acquisition_cost}
          date={values.acquisitionDate}
          onDateChange={bind('acquisitionDate')}
          dateError={status.fieldErrors.acquisition_date}
        />
      </div>

      <SubmitError message={status.submitError} />

      <div data-tour={anchors.submit}>
        <SubmitButton loading={status.submitLoading} label={submitLabel} />
      </div>
    </>
  );
}
