import React from "react";
import clsx from "clsx";

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {}

export function Table({ className, children, ...rest }: TableProps) {
  return (
    <table className={clsx("ds-table", className)} {...rest}>
      {children}
    </table>
  );
}

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  header?: boolean;
  interactive?: boolean;
  selected?: boolean;
}

export function TableRow({
  header = false,
  interactive = false,
  selected = false,
  className,
  children,
  ...rest
}: TableRowProps) {
  return (
    <tr
      className={clsx("ds-tr", className)}
      data-header={header ? "true" : undefined}
      data-interactive={interactive ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      {...rest}
    >
      {children}
    </tr>
  );
}

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  as?: "td" | "th";
  numeric?: boolean;
  muted?: boolean;
  subtitle?: string;
}

export function TableCell({
  as: Tag = "td",
  numeric = false,
  muted = false,
  subtitle,
  className,
  children,
  ...rest
}: TableCellProps) {
  return (
    <Tag
      className={clsx("ds-td", className)}
      data-numeric={numeric ? "true" : undefined}
      data-muted={muted ? "true" : undefined}
      {...rest}
    >
      {children}
      {subtitle && <span className="ds-td-sub">{subtitle}</span>}
    </Tag>
  );
}
