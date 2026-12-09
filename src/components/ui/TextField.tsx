import { useId, type InputHTMLAttributes } from 'react';

export function TextField({
  label,
  className = '',
  id,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[13px] font-semibold text-secondary">
        {label}
      </label>
      <input
        id={inputId}
        className={`min-h-11 rounded-field bg-ground px-3 text-base text-ink outline-none placeholder:text-disabled focus:ring-2 focus:ring-accent ${className}`}
        {...rest}
      />
    </div>
  );
}
