/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { LucideIcon } from "lucide-react";

interface StockInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  icon: LucideIcon;
  suffix?: string;
  prefix?: string;
  tooltip?: string;
  disabled?: boolean;
  onFocus?: () => void;
  type?: "text" | "number";
}

export default function StockInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  icon: Icon,
  suffix,
  prefix,
  tooltip,
  disabled = false,
  onFocus,
  type = "number",
}: StockInputProps) {
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    if (type === "text") {
      onChange(rawVal);
    } else {
      // Allow digits, decimals, and leading dots
      if (rawVal === "" || /^[0-9]*\.?[0-9]*$/.test(rawVal)) {
        onChange(rawVal);
      }
    }
  };

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
        >
          {label}
        </label>
        {tooltip && (
          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium italic">
            {tooltip}
          </span>
        )}
      </div>
      <div className="relative flex items-center group">
        <div className="absolute left-3.5 text-zinc-400 dark:text-zinc-505 group-focus-within:text-emerald-500 transition-colors pointer-events-none">
          <Icon size={16} strokeWidth={2.2} />
        </div>
        <input
          id={id}
          type={type === "number" ? "text" : "text"}
          inputMode={type === "number" ? "decimal" : "text"}
          value={value ?? ""}
          onChange={handleInputChange}
          onFocus={onFocus}
          placeholder={placeholder}
          disabled={disabled}
          className={`
            w-full py-3 pl-10 pr-12 text-sm font-medium rounded-xl border transition-all duration-200 outline-none
            bg-white dark:bg-zinc-900/50 text-zinc-800 dark:text-zinc-100
            ${
              value && type === "number" && parseFloat(value) <= 0
                ? "border-red-400 dark:border-red-600 focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
                : "border-zinc-200 dark:border-zinc-800 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/5"
            }
            placeholder:text-zinc-400 dark:placeholder:text-zinc-600
            disabled:opacity-50 disabled:cursor-not-allowed
          `}
        />
        {(prefix || suffix) && (
          <div className="absolute right-3.5 text-xs font-semibold text-zinc-400 dark:text-zinc-500 select-none pointer-events-none">
            {prefix || suffix}
          </div>
        )}
      </div>
    </div>
  );
}
