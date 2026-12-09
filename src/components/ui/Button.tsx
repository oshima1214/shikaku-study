import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'plain' | 'destructive' | 'floating';

const variants: Record<Variant, string> = {
  primary:
    'min-h-12 rounded-field bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-pressed active:bg-accent-pressed disabled:bg-disabled',
  plain:
    'min-h-11 rounded-field px-3 text-base font-semibold text-accent hover:text-accent-pressed disabled:text-disabled',
  destructive:
    'min-h-11 rounded-field px-3 text-base font-semibold text-alert-text hover:bg-alert-soft disabled:text-disabled',
  floating:
    'size-14 rounded-full bg-accent text-white shadow-[0_6px_16px_rgba(0,102,204,0.4)] hover:bg-accent-pressed disabled:bg-disabled',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`press inline-flex items-center justify-center gap-2 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}
