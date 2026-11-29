import { LabeledInput } from './formFields';

/**
 * Suggested from brand/color/size using the Playbook's title formula (Brand +
 * Item Type + Attribute + Size); editable, and once edited directly it stops
 * auto-updating.
 */
export function ClothingTitleField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <LabeledInput
      label={
        <>
          Listing Title
          <span className="font-normal text-gray-400 dark:text-gray-500"> — suggested, edit freely</span>
        </>
      }
      value={value}
      onValueChange={onChange}
    >
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
        Replace <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">[item type]</code> with what it actually is
        (e.g. &quot;Jeans&quot;, &quot;Dress&quot;) — brand, attribute, and size are filled in for you.
      </p>
    </LabeledInput>
  );
}
