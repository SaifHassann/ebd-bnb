import { useEffect, useRef } from 'react';
import { useUnread } from '../../context/UnreadContext.jsx';
import { clsx } from 'clsx';

export function PageContainer({
  as: Tag = 'section',
  width = 'wide',
  className,
  children,
  ...props
}) {
  return (
    <Tag
      data-page-container
      className={clsx('page-container', width === 'narrow' && 'page-narrow', className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
export function PageHeader({ title, children, eyebrow, subtitle, actions, className }) {
  const heading = useRef(null);
  const { total = 0 } = useUnread();
  useEffect(() => {
    document.title = `${total ? `(${total}) ` : ''}${(heading.current.innerText ?? heading.current.textContent).replace(/\s+/g, ' ').trim()} | ebd bn'b`;
  }, [title, children, total]);
  return (
    <header className={clsx('page-header', className)}>
      <div className="page-header-copy">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 ref={heading} className="heading-page">
          {title ?? children}
        </h1>
        {subtitle && <div className="page-subtitle">{subtitle}</div>}
      </div>
      {actions && <Inline className="page-header-actions">{actions}</Inline>}
    </header>
  );
}
export function Section({ as: Tag = 'section', className, children, ...props }) {
  return (
    <Tag className={clsx('layout-section', className)} {...props}>
      {children}
    </Tag>
  );
}
export function Stack({ as: Tag = 'div', space = 'content', className, children, ...props }) {
  return (
    <Tag className={clsx('layout-stack', `stack-${space}`, className)} {...props}>
      {children}
    </Tag>
  );
}
export function Inline({ as: Tag = 'div', className, children, ...props }) {
  return (
    <Tag className={clsx('layout-inline', className)} {...props}>
      {children}
    </Tag>
  );
}
export function Toolbar({ as: Tag = 'div', className, children, ...props }) {
  return (
    <Tag className={clsx('layout-toolbar', className)} {...props}>
      {children}
    </Tag>
  );
}
export function FormRow({ className, children, ...props }) {
  return (
    <div className={clsx('layout-form-row', className)} {...props}>
      {children}
    </div>
  );
}
