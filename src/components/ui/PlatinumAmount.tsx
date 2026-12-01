"use client";

import React from "react";
import type { FormattedBrlParts } from "../../core/money";

export interface PlatinumAmountProps {
  parts: FormattedBrlParts;
  size?: "hero" | "lg" | "md" | "sm";
  className?: string;
}

export function PlatinumAmount({ parts, size = "md", className = "" }: PlatinumAmountProps) {
  const sizeClasses =
    size === "hero"
      ? "plat-hero text-3xl sm:text-4xl"
      : size === "lg"
        ? "plat-hero text-2xl"
        : size === "md"
          ? "plat-md text-lg"
          : "plat-md text-sm";

  return (
    <span className={`sensitive-num inline-baseline ${sizeClasses} ${className}`}>
      {parts.sign ? `${parts.sign} ` : ""}
      <span className="text-[0.68em] font-medium text-[#8F96A6] mr-1">{parts.currency}</span>
      <span>{parts.integerPart}</span>
      <span className="cents">{parts.centsPart}</span>
    </span>
  );
}
