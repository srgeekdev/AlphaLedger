/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { Coins, Hash, TrendingDown, TrendingUp, Wallet, AlertCircle, Percent, ArrowDown, ArrowUpRight, CheckCircle2, Briefcase, Target, Calculator } from "lucide-react";
import StockInput from "./StockInput";
import SliderInput from "./SliderInput";
import ResultContainer from "./ResultContainer";
import { calculateInvestAmount, calculateTargetAverage, formatCurrency, formatQuantity } from "../utils/calculations";
import { CalculatorInputs, SandboxStock } from "../types";

interface CalculatorTabProps {
  inputs: CalculatorInputs;
  onInputChange: (key: keyof CalculatorInputs, val: string) => void;
}

export default function CalculatorTab({ inputs, onInputChange }: CalculatorTabProps) {
  const [activeField, setActiveField] = useState<"invest" | "target">("invest");
  const [futureSellingPrice, setFutureSellingPrice] = useState("");
  const [selectedSandboxOption, setSelectedSandboxOption] = useState("");
  const investCalc = calculateInvestAmount(inputs);
  const targetCalc = calculateTargetAverage(inputs);
  const isInvest = activeField === "invest";
  
  const result = isInvest ? investCalc.result : targetCalc.result;
  const errors = isInvest ? investCalc.errors : targetCalc.errors;

  // Mutual syncing logic
  useEffect(() => {
    // Only attempt sync if we have core inputs
    if (!inputs.currentQuantity || !inputs.currentAveragePrice || !inputs.newBuyingPrice) return;

    if (activeField === "invest") {
      const { result } = calculateInvestAmount(inputs);
      if (result && !isNaN(result.newAveragePriceWhole) && result.newAveragePriceWhole > 0) {
        const computedTarget = result.newAveragePriceWhole.toFixed(2);
        // Only trigger update if it differs significantly to prevent infinite loops
        if (!inputs.targetAveragePrice || Math.abs(parseFloat(inputs.targetAveragePrice) - parseFloat(computedTarget)) >= 0.01) {
          onInputChange("targetAveragePrice", computedTarget);
        }
      }
    } else if (activeField === "target") {
      const { result } = calculateTargetAverage(inputs);
      if (result && !isNaN(result.requiredInvestmentAmountWhole) && result.requiredInvestmentAmountWhole >= 0) {
        const computedInvest = result.requiredInvestmentAmountWhole.toString();
        if (inputs.amountToInvest !== computedInvest) {
          onInputChange("amountToInvest", computedInvest);
        }
      }
    }
  }, [
    inputs.currentQuantity,
    inputs.currentAveragePrice,
    inputs.newBuyingPrice,
    inputs.amountToInvest,
    inputs.targetAveragePrice,
    activeField,
  ]);

  // Load active Sandbox-crafted stocks
  const [sandboxStocks] = useState<SandboxStock[]>(() => {
    const saved = localStorage.getItem("sandbox_stocks");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  // Derive extra details
  const p_c = parseFloat(inputs.currentAveragePrice) || 0;
  const p_n = parseFloat(inputs.newBuyingPrice) || 0;
  const p_t = parseFloat(inputs.targetAveragePrice) || 0;
  const discount = p_c > 0 && p_n > 0 ? ((p_c - p_n) / p_c) * 105 : 0; // standard indicator

  // Dynamic ranges for responsive range sliders
  const maxBuyingPrice = p_c > 0 ? Math.max(2000, Math.ceil(p_c * 2)) : 5000;
  const minBuyingPrice = 1;
  const stepBuyingPrice = 0.5;

  const currentHoldingsValue = p_c * (parseFloat(inputs.currentQuantity) || 0);
  const maxBudget = Math.max(500000, Math.ceil(currentHoldingsValue * 2));
  const minBudget = 100;
  const stepBudget = 500;

  // Quick preset handlers
  const handleDipSelect = (percentage: number) => {
    if (p_c > 0) {
      const discountedPrice = p_c * (1 - percentage / 100);
      onInputChange("newBuyingPrice", discountedPrice.toFixed(2));
    }
  };

  const handleBudgetAdd = (addition: number) => {
    const currentBudget = parseFloat(inputs.amountToInvest) || 0;
    onInputChange("amountToInvest", (currentBudget + addition).toString());
  };

  const handleTargetPresetSelect = (percentage: number) => {
    if (p_c > 0) {
      const targetVal = p_c * (1 - percentage / 100);
      onInputChange("targetAveragePrice", targetVal.toFixed(2));
    }
  };

  // Practical Items list
  const practicalItems = result
    ? isInvest
      ? [
          { id: "new-qty-purchased-whole", label: "Whole Shares You Can Buy 📦", value: (result as any).newQuantityPurchasedWhole, isCurrency: false },
          { id: "total-qty-whole", label: "Projected Share Holding", value: (result as any).totalQuantityWhole, isCurrency: false },
          { id: "spent-capital-whole", label: "Actual Capital Invested", value: (result as any).actualAmountSpentWhole, isCurrency: true },
          { id: "previous-capital-whole", label: "Previous Capital Spent", value: p_c * (parseFloat(inputs.currentQuantity) || 0), isCurrency: true },
          { id: "total-capital-whole", label: "Total Capital Spent", value: (p_c * (parseFloat(inputs.currentQuantity) || 0)) + (result as any).actualAmountSpentWhole, isCurrency: true },
          { id: "new-average-price-whole", label: "Adjusted Cost Average Price", value: (result as any).newAveragePriceWhole, isCurrency: true },
        ]
      : [
          { id: "req-new-qty-whole", label: "Whole Shares You Must Buy 📦", value: (result as any).requiredNewQuantityWhole, isCurrency: false },
          { id: "final-qty-whole", label: "Projected Share Holding", value: (result as any).finalTotalQuantityWhole, isCurrency: false },
          { id: "req-investment-whole", label: "Actual Investment Cost", value: (result as any).requiredInvestmentAmountWhole, isCurrency: true },
          { id: "previous-capital-whole", label: "Previous Capital Spent", value: p_c * (parseFloat(inputs.currentQuantity) || 0), isCurrency: true },
          { id: "total-capital-whole", label: "Total Capital Spent", value: (p_c * (parseFloat(inputs.currentQuantity) || 0)) + (result as any).requiredInvestmentAmountWhole, isCurrency: true },
          { id: "final-avg-whole", label: "Final Adjusted Average Price", value: (result as any).finalAveragePriceWhole, isCurrency: true },
        ]
    : [];

  // Theoretical Items list
  const theoreticalItems = result
    ? isInvest
      ? [
          { id: "new-qty-purchased-theo", label: "Theoretical Shares Buyable 🔬", value: (result as any).newQuantityPurchased, isCurrency: false },
          { id: "total-qty-theo", label: "Theoretical Total Shares", value: (result as any).totalQuantity, isCurrency: false },
          { id: "spent-capital-theo", label: "Theoretical Capital Spent", value: (result as any).totalInvestmentValue - (p_c * (parseFloat(inputs.currentQuantity) || 0)), isCurrency: true },
          { id: "previous-capital-theo", label: "Previous Capital Spent", value: p_c * (parseFloat(inputs.currentQuantity) || 0), isCurrency: true },
          { id: "total-capital-theo", label: "Total Capital Spent", value: (result as any).totalInvestmentValue, isCurrency: true },
          { id: "new-average-price-theo", label: "Mathematical Cost Average", value: (result as any).newAveragePrice, isCurrency: true },
        ]
      : [
          { id: "req-new-qty-theo", label: "Theoretical Shares Required 🔬", value: (result as any).requiredNewQuantity, isCurrency: false },
          { id: "final-qty-theo", label: "Theoretical Total Shares", value: (result as any).finalTotalQuantity, isCurrency: false },
          { id: "req-investment-theo", label: "Theoretical Investment Cost", value: (result as any).requiredInvestmentAmount, isCurrency: true },
          { id: "previous-capital-theo", label: "Previous Capital Spent", value: p_c * (parseFloat(inputs.currentQuantity) || 0), isCurrency: true },
          { id: "total-capital-theo", label: "Total Capital Spent", value: (p_c * (parseFloat(inputs.currentQuantity) || 0)) + (result as any).requiredInvestmentAmount, isCurrency: true },
          { id: "final-avg-theo", label: "Theoretical Final Average", value: (result as any).finalAveragePrice, isCurrency: true },
        ]
    : [];

  // Generate Report Text for copying to clipboard
  const generateReportTextPractical = () => {
    if (!result) return "";
    if (isInvest) {
      return `--- Stock Average Cost Assessment (Real-World Complete Shares) ---\n` +
        `Current Holding: ${parseFloat(inputs.currentQuantity).toFixed(0)} shares @ ${formatPrice(p_c)}\n` +
        `New Acquisition: Buy shares at ${formatPrice(p_n)} with max budget of ${formatPrice(parseFloat(inputs.amountToInvest))}\n` +
        `------------------------------------------------------------------\n` +
        `Calculated Execution:\n` +
        `- Whole Shares to buy: +${(result as any).newQuantityPurchasedWhole} shares\n` +
        `- Real Capital Deployed: ${formatPrice((result as any).actualAmountSpentWhole)}\n` +
        `- Leftover Unused Cash (Refunded): ${formatPrice((result as any).remainingCashWhole)}\n` +
        `- Clean Adjusted Average Basis: ${formatPrice((result as any).newAveragePriceWhole)}\n` +
        `- Cost Reduction Gained: ${(result as any).newAveragePriceWhole < p_c ? "YES" : "NO"} (${formatPrice(Math.max(0, p_c - (result as any).newAveragePriceWhole))})\n` +
        `------------------------------------------------------------------\n` +
        `* Generated with Stock Average Cost basis engine. Transactions carry risk.`;
    } else {
      return `--- Stock Average Target Assessment (Real-World Complete Shares) ---\n` +
        `Current Holding: ${parseFloat(inputs.currentQuantity).toFixed(0)} shares @ ${formatPrice(p_c)}\n` +
        `Target Average Wanted: ${formatPrice(p_t)}\n` +
        `New Acquisition Price: ${formatPrice(parseFloat(inputs.newBuyingPrice))}\n` +
        `------------------------------------------------------------------\n` +
        `Required Action Results:\n` +
        `- Buy whole count of shares: +${(result as any).requiredNewQuantityWhole} shares\n` +
        `- Real Capital Investment Needed: ${formatPrice((result as any).requiredInvestmentAmountWhole)}\n` +
        `- Clean Completed Share Count: ${(result as any).finalTotalQuantityWhole}\n` +
        `- Achieved Cost Average Reached: ${formatPrice((result as any).finalAveragePriceWhole)}\n` +
        `------------------------------------------------------------------\n` +
        `* Generated with Stock Average Cost basis engine. Transactions carry risk.`;
    }
  };

  const generateReportTextTheoretical = () => {
    if (!result) return "";
    if (isInvest) {
      return `--- Stock Average Cost Assessment (Mathematical Fractional Shares) ---\n` +
        `Current Holding: ${parseFloat(inputs.currentQuantity).toFixed(2)} shares @ ${formatPrice(p_c)}\n` +
        `New Acquisition: Buy shares at ${formatPrice(p_n)} with investment of ${formatPrice(parseFloat(inputs.amountToInvest))}\n` +
        `------------------------------------------------------------------\n` +
        `Calculated Execution:\n` +
        `- Fractional Shares to buy: +${(result as any).newQuantityPurchased.toFixed(4)} shares\n` +
        `- Theoretical Capital Spent: ${formatPrice(parseFloat(inputs.amountToInvest))}\n` +
        `- Theoretical Cost Average Basis: ${formatPrice((result as any).newAveragePrice)}\n` +
        `------------------------------------------------------------------\n` +
        `* Generated with Stock Average Cost basis engine. Transactions carry risk.`;
    } else {
      return `--- Stock Average Target Assessment (Mathematical Fractional Shares) ---\n` +
        `Current Holding: ${parseFloat(inputs.currentQuantity).toFixed(2)} shares @ ${formatPrice(p_c)}\n` +
        `Target Average Price: ${formatPrice(p_t)}\n` +
        `New Acquisition Price: ${formatPrice(parseFloat(inputs.newBuyingPrice))}\n` +
        `------------------------------------------------------------------\n` +
        `Required Action Results:\n` +
        `- Buy precise fractional shares: +${(result as any).requiredNewQuantity.toFixed(4)} shares\n` +
        `- Precise Capital Cost: ${formatPrice((result as any).requiredInvestmentAmount)}\n` +
        `- Precise Finished Average: ${formatPrice((result as any).finalAveragePrice)}\n` +
        `------------------------------------------------------------------\n` +
        `* Generated with Stock Average Cost basis engine. Transactions carry risk.`;
    }
  };

  const formatPrice = (p: number) => {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(p);
  };

  // Auto-refresh live price every 10 seconds if a sandbox stock is selected
  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    const fetchLivePrice = async () => {
      if (!selectedSandboxOption) return;
      const item = sandboxStocks.find(s => s.id === selectedSandboxOption);
      if (!item || !item.ticker) return;

      try {
        const response = await fetch(`/api/live-price?symbol=${encodeURIComponent(item.ticker)}`);
        if (response.ok) {
          const data = await response.json();
          const targetPrice = data.livePrice || data.price;
          if (targetPrice) {
            onInputChange("newBuyingPrice", targetPrice.toString());
          }
        }
      } catch (err) {
        // Silently fail on background refresh errors
      }
    };

    if (selectedSandboxOption) {
      // initial fetch is handled by the onChange; set up polling
      intervalId = setInterval(fetchLivePrice, 8000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [selectedSandboxOption, sandboxStocks, onInputChange]);

  const allInputsFilled = isInvest
    ? inputs.currentQuantity && inputs.currentAveragePrice && inputs.newBuyingPrice && inputs.amountToInvest
    : inputs.currentQuantity && inputs.currentAveragePrice && inputs.newBuyingPrice && inputs.targetAveragePrice;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Inputs Panel */}
      <div className="lg:col-span-5 flex flex-col gap-6 bg-white dark:bg-zinc-950/20 border border-zinc-200/50 dark:border-zinc-800/60 p-6 rounded-3xl shadow-xs">
        <div className="flex flex-col gap-1 border-b border-zinc-100 dark:border-zinc-800 pb-4 mb-1">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2 uppercase tracking-wider">
            <Calculator size={16} className="text-emerald-500" />
            Alpha Ledger
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold leading-relaxed">
            Enter your holdings, then dynamically input either your total investment budget or your target average price.
          </p>
        </div>

        {/* Sandbox Quick Loader */}
        {sandboxStocks.length > 0 && (
          <div className="bg-indigo-500/[0.03] dark:bg-indigo-950/20 border border-indigo-500/15 dark:border-indigo-500/10 rounded-2xl p-4 flex flex-col gap-2 -mt-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-indigo-650 dark:text-indigo-400 flex items-center gap-1.5">
              <Briefcase size={12} className="text-indigo-500" />
              Feed Stock from Sandbox Portfolio
            </label>
            <div className="relative">
              <select
                value={selectedSandboxOption}
                onChange={async (e) => {
                  const selectedId = e.target.value;
                  setSelectedSandboxOption(selectedId);
                  const item = sandboxStocks.find(s => s.id === selectedId);
                  if (item) {
                    onInputChange("currentQuantity", item.currentQuantity);
                    onInputChange("currentAveragePrice", item.currentAveragePrice);
                    onInputChange("amountToInvest", item.amountToInvest);
                    if (item.futureSellingPrice) {
                      setFutureSellingPrice(item.futureSellingPrice);
                    }
                    
                    try {
                      // Pre-fill local first to avoid lag, then fetch
                      onInputChange("newBuyingPrice", item.newBuyingPrice);
                      const response = await fetch(`/api/live-price?symbol=${encodeURIComponent(item.ticker)}`);
                      if (response.ok) {
                        const data = await response.json();
                        const targetPrice = data && (data.livePrice || data.price);
                        if (targetPrice) {
                          onInputChange("newBuyingPrice", targetPrice.toString());
                        }
                      }
                    } catch (err) {
                      // Keep local on error
                    }
                  }
                }}
                className="w-full text-xs font-bold px-3 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl outline-none text-zinc-800 dark:text-zinc-200 focus:border-indigo-500 transition-colors cursor-pointer appearance-none"
              >
                <option value="" disabled>-- Choose a Safe Sandbox Backup --</option>
                {sandboxStocks.map((stock) => (
                  <option key={stock.id} value={stock.id}>
                    {stock.ticker} - {stock.name || "Unnamed Stock"} (₹{stock.currentAveragePrice})
                  </option>
                ))}
              </select>
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400 text-[10px] font-bold">
                ▼
              </div>
            </div>
            <span className="text-[9px] text-zinc-450 dark:text-zinc-500 font-semibold leading-tight">
              Selecting automatically loads holdings quantity, prices, budget &exit goals!
            </span>
          </div>
        )}

        {/* Inputs */}
        <StockInput
          id="currentQuantity-val"
          label="Current Holdings Quantity"
          placeholder="e.g. 100"
          value={inputs.currentQuantity}
          onChange={(val) => onInputChange("currentQuantity", val)}
          icon={Hash}
          suffix="shares"
          tooltip="Total stock shares currently owned"
        />

        <StockInput
          id="currentAveragePrice-val"
          label="Current Average Price"
          placeholder="e.g. 350"
          value={inputs.currentAveragePrice}
          onChange={(val) => onInputChange("currentAveragePrice", val)}
          icon={Coins}
          prefix="₹"
          tooltip="Average cost-basis price of your current shares"
        />

        {/* Buying price with interactive dip shortcuts */}
        <div className="flex flex-col gap-2">
          <SliderInput
            id="newBuyingPrice"
            label="New Buying Price"
            value={inputs.newBuyingPrice}
            onChange={(val) => onInputChange("newBuyingPrice", val)}
            min={minBuyingPrice}
            max={maxBuyingPrice}
            step={stepBuyingPrice}
            icon={Coins}
            prefix="₹"
            tooltip="The price at which you will purchase additional shares"
          />

          {p_c > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1 select-none">
              <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 flex items-center gap-0.5">
                <ArrowDown size={10} className="text-emerald-500" /> Dip shortcuts:
              </span>
              {[5, 10, 15, 20].map((percent) => (
                <button
                  key={percent}
                  onClick={() => handleDipSelect(percent)}
                  className="px-2 py-1 text-[10px] font-extrabold rounded-lg bg-zinc-100 dark:bg-zinc-900 text-zinc-650 dark:text-zinc-400 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400 transition-colors border border-transparent hover:border-emerald-500/20 cursor-pointer"
                >
                  -{percent}%
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Unified Goal Engine Section */}
        <div className="flex flex-col p-5 rounded-3xl bg-zinc-50/60 dark:bg-zinc-900/40 border border-zinc-200/80 dark:border-zinc-800/80 gap-3 relative overflow-hidden">
          {/* Subtle decorative background piece */}
          <div className="absolute top-0 right-0 p-16 bg-gradient-to-bl from-indigo-500/5 dark:from-indigo-500/10 to-transparent pointer-events-none" />

          <div className="flex items-center justify-between z-10 relative">
             <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 flex items-center gap-1.5"><Wallet size={12}/> Unified Mutual Calculation</span>
             <span className="text-[9px] font-bold text-zinc-400 bg-white dark:bg-zinc-950 px-2.5 py-0.5 rounded-full border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center gap-1"><Coins size={10} className="text-zinc-500" /> Auto-Syncs</span>
          </div>
          
          {/* Invest Amount Section */}
          <div className="flex flex-col gap-2 relative z-10">
            <SliderInput
              id="amountToInvest"
              label="Investment Budget"
              value={inputs.amountToInvest}
              onChange={(val) => { setActiveField("invest"); onInputChange("amountToInvest", val); }}
              onFocus={() => setActiveField("invest")}
              min={minBudget}
              max={maxBudget}
              step={stepBudget}
              icon={Wallet}
              prefix="₹"
              tooltip="Total capital amount seeking to buy new shares"
            />
            <div className="flex flex-wrap items-center gap-1.5 select-none -mt-1 ml-1 transform opacity-80 hover:opacity-100 transition-opacity">
              <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500">Quick Add:</span>
              {[5000, 10000, 25000, 50000].map((budget) => (
                <button
                  key={budget}
                  onClick={() => { setActiveField("invest"); handleBudgetAdd(budget); }}
                  className="px-2 py-1 text-[10px] font-extrabold rounded-lg bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:bg-indigo-500/11 hover:text-indigo-600 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-400 transition-colors border border-zinc-200/60 dark:border-zinc-800 shadow-xs cursor-pointer"
                >
                  +₹{budget >= 1000 ? `${budget / 1000}k` : budget}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center my-1 relative z-20">
             <div className="h-px bg-zinc-200 dark:bg-zinc-800 w-full absolute top-1/2 -translate-y-1/2 -z-10" />
             <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 px-3 py-1 rounded-full text-[10px] font-black tracking-widest text-zinc-400 dark:text-zinc-500 uppercase shadow-[0_4px_12px_rgba(0,0,0,0.05)] flex items-center justify-center -gap-1">
               OR calculates
             </div>
          </div>

          {/* Target Average Section */}
          <div className="flex flex-col gap-2 relative z-10">
            <StockInput
              id="targetAveragePrice-val"
              label="Desired Target Average"
              placeholder="e.g. 310"
              value={inputs.targetAveragePrice}
              onChange={(val) => { setActiveField("target"); onInputChange("targetAveragePrice", val); }}
              onFocus={() => setActiveField("target")}
              icon={Target}
              prefix="₹"
              tooltip="Your desired cost average after buying more shares"
            />
            {p_c > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 select-none mt-0 ml-1 transform opacity-80 hover:opacity-100 transition-opacity">
                <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 flex items-center gap-0.5">
                  <Percent size={10} className="text-teal-500" /> Target presets:
                </span>
                {[2, 5, 8, 12].map((percent) => (
                  <button
                    key={percent}
                    onClick={() => { setActiveField("target"); handleTargetPresetSelect(percent); }}
                    className="px-2 py-1 text-[10px] font-extrabold rounded-lg bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:bg-teal-500/11 hover:text-teal-600 dark:hover:bg-teal-500/15 dark:hover:text-teal-400 transition-colors border border-zinc-200/60 dark:border-zinc-800 shadow-xs cursor-pointer"
                  >
                    -{percent}% Target
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Expected Future Selling Exit Price for real-time Profit and Loss computations */}
        <div className="flex flex-col gap-2 pt-2 border-t border-zinc-150/60 dark:border-zinc-800">
          <SliderInput
            id="futureSellingPrice"
            label="Expected Future Selling Price (Optional)"
            value={futureSellingPrice}
            onChange={(val) => setFutureSellingPrice(val)}
            min={p_c > 0 ? Math.max(1, Math.floor(p_c * 0.5)) : 10}
            max={p_c > 0 ? Math.ceil(p_c * 2.5) : 10000}
            step={p_c > 0 ? Math.max(0.5, Math.ceil(p_c / 100)) : 1}
            icon={TrendingUp}
            prefix="₹"
            tooltip="Inputs selling price to project complete position ROI outcomes"
          />
        </div>
      </div>

      {/* Outputs Panel */}
      <div className="lg:col-span-7 h-full">
        {errors.length > 0 ? (
          <div className="bg-red-500/[0.04] dark:bg-red-950/10 border border-red-200/60 dark:border-red-900/30 rounded-3xl p-6 flex flex-col gap-3 min-h-[300px] justify-center items-center text-center">
            <div className="p-3 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400 rounded-full animate-pulse">
              <AlertCircle size={28} />
            </div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-red-900 dark:text-red-400">Calculation Blocked</h3>
            <ul className="text-xs text-red-600 dark:text-red-300 font-semibold space-y-1.5 max-w-sm">
              {errors.map((err, idx) => (
                <li key={idx} className="flex items-center justify-center gap-1">
                  <span>• {err.message}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : allInputsFilled && result ? (
          <div className="flex flex-col gap-6">
            <ResultContainer
              title={isInvest ? "Investment Outcome" : "Target Average Outcome"}
              practicalItems={practicalItems}
              theoreticalItems={theoreticalItems}
              averageImproved={(result as any).averageImproved}
              improvedDifference={(result as any).improvedDifference}
              initialPrice={p_c}
              finalPricePractical={isInvest ? (result as any).newAveragePriceWhole : (result as any).finalAveragePriceWhole}
              finalPriceTheoretical={isInvest ? (result as any).newAveragePrice : (result as any).finalAveragePrice}
              copyReportTextPractical={generateReportTextPractical()}
              copyReportTextTheoretical={generateReportTextTheoretical()}
              isTargetTab={!isInvest}
              leftoverCash={isInvest ? (result as any).remainingCashWhole : 0}
            />

            {parseFloat(futureSellingPrice) > 0 && (
              <div className="bg-gradient-to-br from-indigo-500/[0.04] to-indigo-500/[0.01] dark:from-indigo-950/20 dark:to-indigo-950/[0.02] border border-indigo-500/20 dark:border-indigo-550/15 rounded-3xl p-6 shadow-xs flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-zinc-150/50 dark:border-zinc-850 pb-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={16} className="text-indigo-500" />
                    <h4 className="text-xs font-black uppercase tracking-widest text-zinc-950 dark:text-zinc-100">
                      Exit Profit & Break-Even Tracker
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 text-[9px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full">
                    Real-Time Simulation
                  </span>
                </div>

                {/* Mathematical projections based on whole shares */}
                {(() => {
                  const p_fs = parseFloat(futureSellingPrice) || 0;
                  const totalShares = isInvest ? (result as any).totalQuantityWhole : (result as any).finalTotalQuantityWhole;
                  const totalSpent = isInvest ? (result as any).totalInvestmentValueWhole : ((p_c * parseFloat(inputs.currentQuantity)) + (result as any).requiredInvestmentAmountWhole); 
                  const netBasis = isInvest ? (result as any).newAveragePriceWhole : (result as any).finalAveragePriceWhole;

                  const totalValueAtExit = totalShares * p_fs;
                  const futureNetProfit = totalValueAtExit - totalSpent;
                  const futureROI = totalSpent > 0 ? (futureNetProfit / totalSpent) * 100 : 0;
                  const isProfit = futureNetProfit >= 0;

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Metric 1: Break-even target price and difference */}
                      <div className="bg-white dark:bg-zinc-950/40 p-4 rounded-2xl border border-zinc-200/50 dark:border-zinc-850 flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-450 dark:text-zinc-500">
                          Complete Break-Even Avg
                        </span>
                        <span className="font-mono text-lg font-extrabold text-zinc-800 dark:text-zinc-200">
                          {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(netBasis)}
                        </span>
                        <div className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold mt-1">
                          {p_fs >= netBasis ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-0.5">
                              <CheckCircle2 size={11} className="shrink-0" /> Price is above break-even (+{(p_fs - netBasis).toFixed(1)} INR)
                            </span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              Requires +{((netBasis - p_fs) / p_fs * 100).toFixed(1)}% gain from exit price to break-even
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Metric 2: Estimated Exit Position Profit/Loss */}
                      <div className={`p-4 rounded-2xl border flex flex-col gap-1 justify-between ${isProfit ? "bg-emerald-500/[0.02] border-emerald-500/25 dark:border-emerald-500/10" : "bg-amber-500/[0.02] border-amber-500/25 dark:border-amber-500/10"}`}>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-450 dark:text-zinc-500">
                            Projected Exit Net Profit
                          </span>
                          <p className={`font-mono text-lg font-black ${isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                            {isProfit ? "+" : ""}{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(futureNetProfit)}
                          </p>
                        </div>
                        <div className="text-[10px] font-mono font-bold mt-1 text-zinc-450">
                          Return Rate (ROI): <span className={isProfit ? "text-emerald-600" : "text-amber-600"}>{futureROI.toFixed(2)}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-zinc-150/20 dark:bg-zinc-900/10 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 flex flex-col gap-3 h-full min-h-[350px] justify-center items-center text-center">
            <div className="text-zinc-300 dark:text-zinc-700">
              <Coins size={44} strokeWidth={1} className="transition-transform duration-500 hover:rotate-12" />
            </div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
              Awaiting Financial Inputs
            </h3>
            <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-xs leading-relaxed font-semibold">
              Enter your current holding quantities and desired investment values to instantly estimate cost-basis trajectories.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
