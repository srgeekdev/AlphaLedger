/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Check, Copy, Share2, TrendingDown, TrendingUp, Info, ShieldAlert, Sparkles, Receipt } from "lucide-react";
import { formatCurrency, formatQuantity } from "../utils/calculations";

interface ResultItem {
  label: string;
  value: number;
  isCurrency: boolean;
  id: string;
}

interface ResultContainerProps {
  title: string;
  practicalItems: ResultItem[];
  theoreticalItems: ResultItem[];
  averageImproved: boolean;
  improvedDifference: number;
  initialPrice: number;
  finalPricePractical: number;
  finalPriceTheoretical: number;
  copyReportTextPractical: string;
  copyReportTextTheoretical: string;
  isTargetTab: boolean;
  leftoverCash?: number;
}

export default function ResultContainer({
  title,
  practicalItems,
  theoreticalItems,
  averageImproved,
  improvedDifference,
  initialPrice,
  finalPricePractical,
  finalPriceTheoretical,
  copyReportTextPractical,
  copyReportTextTheoretical,
  isTargetTab,
  leftoverCash = 0,
}: ResultContainerProps) {
  const [calculationMode, setCalculationMode] = useState<"practical" | "theoretical">("practical");
  const [copied, setCopied] = useState(false);

  const activeItems = calculationMode === "practical" ? practicalItems : theoreticalItems;
  const activeFinalPrice = calculationMode === "practical" ? finalPricePractical : finalPriceTheoretical;
  const activeReport = calculationMode === "practical" ? copyReportTextPractical : copyReportTextTheoretical;

  // Recalculating improvement for the selected mode
  const activeDifference = initialPrice > 0 ? (initialPrice - activeFinalPrice) : 0;
  const activeImprovedStatus = activeDifference > 0;
  const percentageChange = initialPrice > 0 ? (activeDifference / initialPrice) * 100 : 0;
  const absolutePercentFormatted = Math.abs(percentageChange).toFixed(2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy report", err);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Alpha Ledger Result",
          text: activeReport,
        });
      } catch (err) {
        console.error("Error sharing", err);
      }
    } else {
      handleCopy(); // Fallback to copy
    }
  };

  const canShare = typeof navigator !== "undefined" && !!navigator.share;

  return (
    <div className="flex flex-col h-full bg-zinc-50 dark:bg-zinc-900/60 rounded-3xl border border-zinc-200/50 dark:border-zinc-800/80 p-6 shadow-sm">
      {/* Top action row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-5 border-b border-zinc-200/40 dark:border-zinc-800/60">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
            {title}
          </h3>
        </div>

        {/* Actions Container */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {canShare && (
            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-200 outline-none cursor-pointer bg-indigo-500 text-white shadow-md shadow-indigo-500/10 hover:bg-indigo-600"
              title="Share the calculated summary"
            >
              <Share2 size={13} />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}

          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className={`
              flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-200 outline-none cursor-pointer
              ${
                copied
                  ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/10"
                  : "bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700/80 border border-zinc-200 dark:border-zinc-700"
              }
            `}
            title="Copy the calculated summary to paste or share"
          >
            {copied ? (
              <>
                <Check size={13} strokeWidth={2.5} />
                <span className="hidden sm:inline">Copied!</span>
                <span className="sm:hidden">Copied!</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span className="hidden sm:inline">Copy</span>
                <span className="sm:hidden">Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mode Selector Toggle */}
      <div className="flex bg-zinc-100 dark:bg-zinc-950 p-1 rounded-2xl border border-zinc-200/30 dark:border-zinc-800/40 mb-5 select-none self-center w-full">
        <button
          onClick={() => setCalculationMode("practical")}
          className={`
            flex-1 py-2.5 text-xs font-extrabold uppercase rounded-xl transition-all duration-300 outline-none cursor-pointer flex items-center justify-center gap-1.5 px-2
            ${
              calculationMode === "practical"
                ? "bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-sm border border-zinc-200/10 dark:border-zinc-700"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }
          `}
        >
          <Receipt size={13} className="shrink-0" />
          <span className="hidden sm:inline tracking-widest">Real-World (Whole Shares)</span>
          <span className="sm:hidden text-[10px] tracking-wider">Whole Shares</span>
        </button>
        <button
          onClick={() => setCalculationMode("theoretical")}
          className={`
            flex-1 py-2.5 text-xs font-extrabold uppercase rounded-xl transition-all duration-300 outline-none cursor-pointer flex items-center justify-center gap-1.5 px-2
            ${
              calculationMode === "theoretical"
                ? "bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-sm border border-zinc-200/10 dark:border-zinc-700"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }
          `}
        >
          <Sparkles size={13} className="shrink-0" />
          <span className="hidden sm:inline tracking-widest">Mathematical (Decimals)</span>
          <span className="sm:hidden text-[10px] tracking-wider">Fractional Math</span>
        </button>
      </div>

      {/* Dynamic Summary Banner */}
      <div
        className={`
          mb-6 p-4 rounded-2xl border flex items-start gap-3 transition-colors duration-300
          ${
            activeImprovedStatus
              ? "bg-emerald-500/5 dark:bg-emerald-950/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300"
              : activeDifference !== 0
              ? "bg-amber-500/5 dark:bg-amber-950/10 border-amber-500/20 text-amber-800 dark:text-amber-300"
              : "bg-zinc-100/50 dark:bg-zinc-800/30 border-zinc-200 dark:border-zinc-700/50 text-zinc-650 dark:text-zinc-400"
          }
        `}
      >
        <div
          className={`
            p-2 rounded-xl shrink-0 mt-0.5
            ${
              activeImprovedStatus
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : activeDifference !== 0
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : "bg-zinc-500/10 text-zinc-650 dark:text-zinc-400"
            }
          `}
        >
          {activeImprovedStatus ? (
            <TrendingDown size={18} strokeWidth={2.5} />
          ) : activeDifference !== 0 ? (
            <TrendingUp size={18} strokeWidth={2.5} />
          ) : (
            <Info size={18} />
          )}
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">
            {isTargetTab ? "Target Cost Trajectory" : "Average Price Trajectory"}
          </p>
          <p className="text-sm font-extrabold tracking-tight">
            {activeImprovedStatus ? (
              <>
                Average basis reduced by{" "}
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(Math.abs(activeDifference))}
                </span>{" "}
                (<span className="font-mono">-{absolutePercentFormatted}%</span>)
              </>
            ) : activeDifference < 0 ? (
              <>
                Average basis increased by{" "}
                <span className="font-mono text-amber-600 dark:text-amber-400">
                  {formatCurrency(Math.abs(activeDifference))}
                </span>{" "}
                (<span className="font-mono">+{absolutePercentFormatted}%</span>)
              </>
            ) : (
              "Average price remains identical."
            )}
          </p>

          <p className="text-xs opacity-80 mt-1 font-semibold leading-relaxed">
            {calculationMode === "practical" ? (
              <>
                <span className="font-bold">Real-World Execution: </span>
                Uses whole share counts (`{activeItems.find((t) => t.id.includes("qty"))?.value.toFixed(0) || "0"}` shares) as fractional investing is disabled on Indian exchanges. 
                {leftoverCash > 0 && (
                  <> Unused budget of <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(leftoverCash)}</span> sits safely as liquid cash.</>
                )}
              </>
            ) : (
              <>
                <span className="font-bold">Theoretical Math: </span>
                Computes pure decimals with infinite division. Useful for crypto operations or visual plotting.
              </>
            )}
          </p>
        </div>
      </div>

      {/* Highlight Box for Remaining Balance */}
      {calculationMode === "practical" && leftoverCash > 0 && !isTargetTab && (
        <div className="mb-5 p-3.5 bg-zinc-100 dark:bg-zinc-950/60 rounded-xl border border-zinc-200/50 dark:border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info size={14} className="text-emerald-500 shrink-0" />
            <span className="text-xs font-bold text-zinc-650 dark:text-zinc-400">Unused Budget (Refund)</span>
          </div>
          <span className="font-mono text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(leftoverCash)}
          </span>
        </div>
      )}

      {/* Target reach difference info */}
      {isTargetTab && calculationMode === "practical" && (
        <div className="mb-5 p-3.5 bg-zinc-100 dark:bg-zinc-950/60 rounded-xl border border-zinc-200/50 dark:border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-emerald-500 shrink-0" />
            <span className="text-xs font-bold text-zinc-650 dark:text-zinc-400">Achieved Real Average</span>
          </div>
          <span className="font-mono text-sm font-bold text-zinc-800 dark:text-zinc-100">
            {formatCurrency(activeFinalPrice)}
          </span>
        </div>
      )}

      {/* Grid of details */}
      <div className="grid grid-cols-2 gap-4 mt-auto">
        {activeItems.map((item, idx) => {
          const isPrimary = idx === activeItems.length - 1; // Last item is the core adjusted average
          return (
            <div
              key={item.id}
              className={`
                p-4.5 rounded-2xl border flex flex-col gap-1 transition-all duration-300
                ${
                  isPrimary
                    ? activeImprovedStatus
                      ? "col-span-2 bg-gradient-to-r from-emerald-500/[0.03] to-emerald-500/0 dark:from-emerald-500/10 border-emerald-500/30 dark:border-emerald-500/20 shadow-xs"
                      : "col-span-2 bg-zinc-100/30 dark:bg-zinc-800/25 border-zinc-200/80 dark:border-zinc-850"
                    : "bg-white dark:bg-zinc-950/40 border-zinc-200/50 dark:border-zinc-800/50"
                }
              `}
            >
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-450 dark:text-zinc-500">
                {item.label}
              </span>
              <span
                className={`
                  font-mono tracking-tight font-extrabold
                  ${
                    isPrimary
                      ? "text-2xl text-zinc-900 dark:text-zinc-50"
                      : "text-lg text-zinc-800 dark:text-zinc-200"
                  }
                  ${isPrimary && activeImprovedStatus ? "text-emerald-600 dark:text-emerald-400" : ""}
                `}
              >
                {item.isCurrency
                  ? formatCurrency(item.value)
                  : calculationMode === "practical"
                  ? item.value.toFixed(0) // Render whole shares nicely without .00 padding
                  : formatQuantity(item.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
