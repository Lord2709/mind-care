import { HTMLAttributes, ReactNode } from "react";

interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  padded?: boolean;
  children: ReactNode;
}

export function Card({ title, subtitle, action, padded = true, children, className = "", ...rest }: Props) {
  return (
    <div className={`card ${padded ? "p-5" : ""} ${className}`} {...rest}>
      {(title || action) && (
        <div className="flex items-start justify-between mb-3">
          <div>
            {title && <h3 className="text-base font-semibold text-ink-900 dark:text-ink-100">{title}</h3>}
            {subtitle && <p className="caption mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
