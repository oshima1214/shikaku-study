import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'plain' | 'destructive' | 'floating';

const variants: Record<Variant, string> = {
  primary:
    'min-h-12 rounded-full bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-pressed active:bg-accent-pressed disabled:bg-disabled',
  // 白地に濃い青の縁取り（休憩・おわる など、メインの横に並ぶもの）
  secondary:
    'min-h-12 rounded-full border-2 border-accent bg-white px-5 text-[17px] font-semibold text-accent hover:bg-[#E8F1FF] active:bg-[#E8F1FF] disabled:border-disabled disabled:text-disabled',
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
