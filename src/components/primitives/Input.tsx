"use client";

import React from "react";
import clsx from "clsx";

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  label?: string;
  hint?: string;
  error?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  numeric?: boolean;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    hint,
    error,
    prefix,
    suffix,
    numeric = false,
    className,
    containerClassName,
    ...rest
  },
  ref
) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const messageId = error || hint ? `${inputId}-msg` : undefined;

  return (
    <div className={clsx("ds-field", containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="ds-field-label">
          {label}
        </label>
      )}

      <div className="ds-input-wrap" data-invalid={error ? "true" : undefined}>
        {prefix && <span className="ds-input-affix">{prefix}</span>}
        <input
          ref={ref}
          id={inputId}
          className={clsx("ds-input", className)}
          data-numeric={numeric ? "true" : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          {...rest}
        />
        {suffix && <span className="ds-input-affix">{suffix}</span>}
      </div>

      {error ? (
        <span id={messageId} className="ds-field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={messageId} className="ds-field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
});
