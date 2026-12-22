import { Check } from 'lucide-react';

type Props = {
  name: string;
  label: string;
  description?: string;
  onChange?: (checked: boolean) => void;
  defaultChecked?: boolean;
  checked?: boolean;
  disabled?: boolean;
};

export function Checkbox({ name, label, description, onChange, defaultChecked, checked, disabled }: Props) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 transition hover:border-slate-400 has-[:checked]:border-[var(--brand)] has-[:checked]:bg-[color-mix(in_srgb,var(--brand)_6%,white)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--brand)] has-[:focus-visible]:ring-offset-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-md border border-slate-400 bg-white transition checked:border-[var(--brand)] checked:bg-[var(--brand)] focus:outline-none"
          type="checkbox"
          onChange={(event) => onChange?.(event.target.checked)}
          name={name}
          defaultChecked={defaultChecked}
          checked={checked}
          disabled={disabled}
        />
        <Check
          size={15}
          strokeWidth={3}
          aria-hidden="true"
          className="pointer-events-none relative scale-75 text-[var(--ink)] opacity-0 transition peer-checked:scale-100 peer-checked:opacity-100 motion-reduce:transition-none"
        />
      </span>
      <span className="grid gap-0.5"><span>{label}</span>{description && <span className="text-xs font-normal leading-5 text-slate-600">{description}</span>}</span>
    </label>
  );
}
