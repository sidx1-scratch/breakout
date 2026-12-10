import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

function classes(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  block?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  block,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classes('ui-button', `ui-button-${variant}`, `ui-button-${size}`, block && 'ui-button-block', className)}
      {...rest}
    >
      {Icon ? <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} aria-hidden /> : null}
      {children ? <span>{children}</span> : null}
      {IconRight ? <IconRight size={size === 'sm' ? 14 : 16} strokeWidth={2} aria-hidden /> : null}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  tone?: 'default' | 'accent' | 'danger';
  size?: 'sm' | 'md';
}

export function IconButton({
  label,
  active,
  tone = 'default',
  size = 'md',
  className,
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={classes(
        'ui-icon-button',
        active && 'is-active',
        tone === 'danger' && 'is-danger',
        tone === 'accent' && 'is-accent',
        size === 'sm' && 'is-sm',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
  action,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  action?: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="ui-field">
      <div className="ui-field-header">
        <label className="ui-field-label" htmlFor={htmlFor}>
          {label}
        </label>
        {action}
      </div>
      {children}
      {hint ? <p className="ui-field-hint">{hint}</p> : null}
    </div>
  );
}

export function Section({
  title,
  actions,
  children,
  className,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={classes('ui-section', className)}>
      <header className="ui-section-header">
        <h3>{title}</h3>
        {actions ? <div className="ui-section-actions">{actions}</div> : null}
      </header>
      <div className="ui-section-body">{children}</div>
    </section>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="ui-toggle">
      <span className="ui-toggle-copy">
        <span className="ui-toggle-label">{label}</span>
        {description ? <span className="ui-toggle-description">{description}</span> : null}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="ui-toggle-track" aria-hidden>
        <span className="ui-toggle-thumb" />
      </span>
    </label>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="ui-kbd">{children}</kbd>;
}

export function Divider() {
  return <div className="ui-divider" role="separator" />;
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <span className="ui-spinner" style={{ width: size, height: size }} aria-hidden />;
}

export function Pill({
  children,
  tone = 'default',
  title,
}: {
  children: ReactNode;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  title?: string;
}) {
  return (
    <span className={classes('ui-pill', `ui-pill-${tone}`)} title={title}>
      {children}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="ui-empty-state">
      <span className="ui-empty-icon">
        <Icon size={20} strokeWidth={1.8} />
      </span>
      <h4>{title}</h4>
      <p>{description}</p>
      {action}
    </div>
  );
}
