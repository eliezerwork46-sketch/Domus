import React from "react";
import clsx from "clsx";

export type CardPadding = "default" | "compact" | "none";

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: "section" | "div" | "article";
  padding?: CardPadding;
}

export function Card({
  as: Tag = "section",
  padding = "default",
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={clsx("ds-card", className)}
      data-padding={padding === "default" ? undefined : padding}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action, className }: CardHeaderProps) {
  return (
    <header className={clsx("ds-card-header", className)}>
      <div className="ds-card-header-text">
        <h2 className="ds-title">{title}</h2>
        {subtitle && <p className="ds-body ds-text-secondary">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </header>
  );
}

export interface CardSectionProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardSection({ className, children, ...rest }: CardSectionProps) {
  return (
    <div className={clsx("ds-card-section", className)} {...rest}>
      {children}
    </div>
  );
}
