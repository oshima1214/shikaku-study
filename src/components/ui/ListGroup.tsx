import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function ListGroup({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  return (
    <section className="px-4">
      {title && <h2 className="px-4 pb-1.5 text-[13px] font-semibold text-secondary">{title}</h2>}
      <div className="overflow-hidden rounded-list bg-card [&>*+*]:relative [&>*+*]:before:absolute [&>*+*]:before:inset-x-0 [&>*+*]:before:top-0 [&>*+*]:before:ml-4 [&>*+*]:before:h-[0.5px] [&>*+*]:before:bg-separator [&>*+*]:before:content-['']">
        {children}
      </div>
      {footer && <p className="px-4 pt-1.5 text-xs text-secondary">{footer}</p>}
    </section>
  );
}

const rowClass = 'flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left text-base text-ink';

export function ListRow({
  children,
  href,
  onClick,
  chevron = false,
  className = '',
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  className?: string;
}) {
  const Body = href ? 'div' : onClick ? 'span' : 'div';
  const inner = (
    <>
      <Body className="block min-w-0 flex-1">{children}</Body>
      {chevron && <Icon name="chevronRight" size={16} strokeWidth={2.5} className="shrink-0 text-disabled" />}
    </>
  );
  const cls = `${rowClass} ${className}`;
  if (href) {
    return (
      <Link href={href} className={`${cls} text-ink active:bg-ground`}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cls} active:bg-ground`}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}
