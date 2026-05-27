/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { LucideIcon } from "lucide-react";

interface SliderInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  min: number;
  max: number;
  step: number;
  icon: LucideIcon;
  prefix?: string;
  suffix?: string;
  tooltip?: string;
  onFocus?: () => void;
}

export default function SliderInput({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step,
  icon: Icon,
  prefix,
  suffix,
  tooltip,
  onFocus,
}: SliderInputProps) {
  const numericValue = parseFloat(value) || 0;

  // Handle slider change event
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  // Handle manually keyed changes inside the small precise badge input
  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    if (rawVal === "" || /^[0-9]*\.?[0-9]*$/.test(rawVal)) {
      onChange(rawVal);
    }
  };

  // Dynamic track percentage calculation for visual feedback
  const pct = Math.min(100, Math.max(0, ((numericValue - min) / (max - min)) * 100));

  // Beautiful formatting for the helper bounds
  const formatLabelValue = (v: number) => {
    if (prefix === "₹") {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(v);
    }
    return `${v}${suffix ? ` ${suffix}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-2.5 w-full bg-zinc-50/50 dark:bg-zinc-900/20 border border-zinc-150/80 dark:border-zinc-800/40 p-4.5 rounded-2xl transition-all duration-300">
      {/* Label and interactive exact-entry badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <label
            htmlFor={`${id}-slider`}
            className="text-xs font-extrabold uppercase tracking-widest text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5"
          >
            <Icon size={14} className="text-emerald-500 shrink-0" />
            {label}
          </label>
          {tooltip && (
            <span className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold italic mt-0.5">
              {tooltip}
            </span>
          )}
        </div>

        {/* Precise numeric inputs integrated nicely in the header badge */}
        <div className="relative flex items-center shrink-0">
          {prefix && (
            <span className="absolute left-2.5 text-xs font-bold text-zinc-400 dark:text-zinc-500 select-none">
              {prefix}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={value}
            onChange={handleTextChange}
            onFocus={onFocus}
            className={`
              w-24 sm:w-28 py-1.5 text-xs font-bold text-right rounded-lg border outline-none transition-all duration-200
              ${prefix ? "pl-6" : "pl-2.5"}
              ${suffix ? "pr-8" : "pr-2.5"}
              bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800/80
              focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10
            `}
          />
          {suffix && (
            <span className="absolute right-2.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 select-none">
              {suffix}
            </span>
          )}
        </div>
      </div>

      {/* Customized Range Input Slider element */}
      <div className="relative group flex items-center py-2">
        <input
          id={`${id}-slider`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.min(max, Math.max(min, numericValue))}
          onChange={handleSliderChange}
          onFocus={onFocus}
          onMouseDown={onFocus}
          onTouchStart={onFocus}
          style={{
            background: `linear-gradient(to right, #10b981 0%, #10b981 ${pct}%, #e4e4e7 ${pct}%, #e4e4e7 100%)`,
          }}
          className="w-full h-2 rounded-lg appearance-none cursor-pointer outline-none transition-all duration-150
            dark:[style*='linear-gradient']:[background:linear-gradient(to_right,#10b981_0%,#10b981_var(--pct,0%),#27272a_var(--pct,0%),#27272a_100%)]
            accent-emerald-500
            [&::-webkit-slider-runnable-track]:bg-transparent
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:h-4.5
            [&::-webkit-slider-thumb]:w-4.5
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-white
            [&::-webkit-slider-thumb]:border-2
            [&::-webkit-slider-thumb]:border-emerald-500
            [&::-webkit-slider-thumb]:shadow-sm
            [&::-webkit-slider-thumb]:transition-transform
            [&::-webkit-slider-thumb]:duration-150
            hover:[&::-webkit-slider-thumb]:scale-115
            active:[&::-webkit-slider-thumb]:scale-[1.25]
            [&::-moz-range-thumb]:h-4
            [&::-moz-range-thumb]:w-4
            [&::-moz-range-thumb]:rounded-full
            [&::-moz-range-thumb]:bg-white
            [&::-moz-range-thumb]:border-2
            [&::-moz-moz-thumb]:border-emerald-500
            [&::-moz-range-thumb]:shadow-sm
            [&::-moz-range-thumb]:transition-transform
            [&::-moz-range-thumb]:duration-150
            hover:[&::-moz-range-thumb]:scale-115
            active:[&::-moz-range-thumb]:scale-[1.25]
          "
        />
        {/* Force custom calculation for dark-theme inline styles if background gradient is read */}
        <span style={{ display: "none" }} className="dark:block" />
      </div>

      {/* Bound details of the slider */}
      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 dark:text-zinc-500 select-none">
        <span>Min: {formatLabelValue(min)}</span>
        <span>Max: {formatLabelValue(max)}</span>
      </div>
    </div>
  );
}
