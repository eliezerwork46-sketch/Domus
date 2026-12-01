import React from "react";
import clsx from "clsx";

export type BadgeTone = "neutral" | "accent" | "positive" | "negative" | "warning";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
  icon?: React.ReactNode;
}

export function Badge({
  tone = "neutral",
  dot = false,
  icon,
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={clsx("ds-badge", className)}
      data-tone={tone === "neutral" ? undefined : tone}
      {...rest}
    >
      {dot && <span className="ds-badge-dot" aria-hidden="true" />}
      {icon}
      <span>{children}</span>
    </span>
  );
}
