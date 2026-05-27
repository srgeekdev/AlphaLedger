/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CalculatorInputs,
  InvestAmountResult,
  TargetAverageResult,
  CalculationError,
} from "../types";

/**
 * Validates a numeric input value to ensure it is positive and valid.
 */
export const isValidNumber = (val: string): boolean => {
  if (!val || val.trim() === "") return false;
  const num = parseFloat(val);
  return !isNaN(num) && isFinite(num) && num > 0;
};

/**
 * Formats a number to Indian Rupees (INR) with 2 decimal places.
 */
export const formatCurrency = (amount: number): string => {
  if (isNaN(amount) || !isFinite(amount)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

/**
 * Formats general quantities with up to 2 decimal places.
 */
export const formatQuantity = (qty: number): string => {
  if (isNaN(qty) || !isFinite(qty)) return "0.00";
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(qty);
};

/**
 * Tab 1: "Invest Amount" Calculation
 *
 * Formulas Used:
 * 1. New Quantity = Amount to Invest / New Buying Price
 * 2. Total Quantity = Current Quantity + New Quantity
 * 3. Total Investment Value = (Current Quantity * Current Average Price) + Amount to Invest
 * 4. New Average Price = Total Investment Value / Total Quantity
 */
export const calculateInvestAmount = (
  inputs: CalculatorInputs
): { result: InvestAmountResult | null; errors: CalculationError[] } => {
  const errors: CalculationError[] = [];
  const { currentQuantity, currentAveragePrice, newBuyingPrice, amountToInvest } = inputs;

  // Basic validation
  if (!currentQuantity || !currentAveragePrice || !newBuyingPrice || !amountToInvest) {
    return { result: null, errors: [] }; // Silent if fields are empty
  }

  if (!isValidNumber(currentQuantity)) {
    errors.push({ type: "error", message: "Current Quantity must be a positive number." });
  }
  if (!isValidNumber(currentAveragePrice)) {
    errors.push({ type: "error", message: "Current Average Price must be a positive number." });
  }
  if (!isValidNumber(newBuyingPrice)) {
    errors.push({ type: "error", message: "New Buying Price must be a positive number." });
  }
  if (!isValidNumber(amountToInvest)) {
    errors.push({ type: "error", message: "Amount to Invest must be a positive number." });
  }

  if (errors.length > 0) {
    return { result: null, errors };
  }

  const q_c = parseFloat(currentQuantity);
  const p_c = parseFloat(currentAveragePrice);
  const p_n = parseFloat(newBuyingPrice);
  const amt = parseFloat(amountToInvest);

  // Math
  const q_n = amt / p_n; // New Shares Purchased
  if (!isFinite(q_n) || q_n <= 0) {
    errors.push({ type: "error", message: "Calculated new quantity is invalid. Check buying price." });
    return { result: null, errors };
  }

  const totalQty = q_c + q_n;
  const initialValue = q_c * p_c;
  const totalValue = initialValue + amt;
  const newAvg = totalValue / totalQty;

  // Practical Whole Share Calculations
  const q_c_whole = Math.floor(q_c);
  const q_n_whole = Math.floor(q_n);
  const actualAmountSpentWhole = q_n_whole * p_n;
  const remainingCashWhole = amt - actualAmountSpentWhole;
  const totalQtyWhole = q_c_whole + q_n_whole;
  const initialValueWhole = q_c_whole * p_c;
  const totalInvestmentValueWhole = initialValueWhole + actualAmountSpentWhole;
  const newAveragePriceWhole = totalQtyWhole > 0 ? (totalInvestmentValueWhole / totalQtyWhole) : 0;

  const averageImproved = newAvg < p_c;
  const improvedDifference = p_c - newAvg;

  return {
    result: {
      newQuantityPurchased: q_n,
      newQuantityPurchasedWhole: q_n_whole,
      actualAmountSpentWhole,
      remainingCashWhole,
      totalQuantity: totalQty,
      totalQuantityWhole: totalQtyWhole,
      totalInvestmentValue: totalValue,
      totalInvestmentValueWhole,
      newAveragePrice: newAvg,
      newAveragePriceWhole,
      averageImproved,
      improvedDifference,
    },
    errors,
  };
};

/**
 * Tab 2: "Target Average" Calculation
 *
 * Formulas Used:
 * Let Q_c = Current Quantity, P_c = Current Average Price,
 * Let P_n = New Buying Price, P_t = Target Average Price.
 *
 * We want the final average to equal P_t.
 * Final Average = (Q_c * P_c + Q_n * P_n) / (Q_c + Q_n) = P_t
 *
 * Solve for Q_n (Required Quantity):
 * Q_c * P_c + Q_n * P_n = P_t * (Q_c + Q_n)
 * Q_c * P_c + Q_n * P_n = Q_c * P_t + Q_n * P_t
 * Q_n * P_n - Q_n * P_t = Q_c * P_t - Q_c * P_c
 * Q_n * (P_n - P_t) = Q_c * (P_t - P_c)
 * Multiply both sides by -1:
 * Q_n * (P_t - P_n) = Q_c * (P_c - P_t)
 * Required Quantity (Q_n) = (Q_c * (P_c - P_t)) / (P_t - P_n)
 *
 * Required Amount = Q_n * P_n
 */
export const calculateTargetAverage = (
  inputs: CalculatorInputs
): { result: TargetAverageResult | null; errors: CalculationError[] } => {
  const errors: CalculationError[] = [];
  const { currentQuantity, currentAveragePrice, newBuyingPrice, targetAveragePrice } = inputs;

  // Basic validation (silent if not filled yet)
  if (!currentQuantity || !currentAveragePrice || !newBuyingPrice || !targetAveragePrice) {
    return { result: null, errors: [] };
  }

  if (!isValidNumber(currentQuantity)) {
    errors.push({ type: "error", message: "Current Quantity must be a positive number." });
  }
  if (!isValidNumber(currentAveragePrice)) {
    errors.push({ type: "error", message: "Current Average Price must be a positive number." });
  }
  if (!isValidNumber(newBuyingPrice)) {
    errors.push({ type: "error", message: "New Buying Price must be a positive number." });
  }
  if (!isValidNumber(targetAveragePrice)) {
    errors.push({ type: "error", message: "Target Average Price must be a positive number." });
  }

  if (errors.length > 0) {
    return { result: null, errors };
  }

  const q_c = parseFloat(currentQuantity);
  const p_c = parseFloat(currentAveragePrice);
  const p_n = parseFloat(newBuyingPrice);
  const p_t = parseFloat(targetAveragePrice);

  // Logical restrictions
  if (p_c === p_t) {
    errors.push({
      type: "warning",
      message: "Your target average is already equal to your current average price. No purchase needed.",
    });
    return { result: null, errors };
  }

  const isAveragingDown = p_t < p_c;

  if (isAveragingDown) {
    // Averaging down: target is lower than current average.
    // To reach a lower average, we MUST buy shares at a price below the target average.
    if (p_n >= p_t) {
      errors.push({
        type: "error",
        message: `To lower your average from ₹${p_c} to target ₹${p_t}, your New Buying Price (₹${p_n}) must be lower than your Target Average Price (₹${p_t}).`,
      });
      return { result: null, errors };
    }
  } else {
    // Averaging up: target is higher than current average.
    // To raise average, we MUST buy shares at a price above the target average.
    if (p_n <= p_t) {
      errors.push({
        type: "error",
        message: `To raise your average from ₹${p_c} to target ₹${p_t}, your New Buying Price (₹${p_n}) must be higher than your Target Average Price (₹${p_t}).`,
      });
      return { result: null, errors };
    }
  }

  // Math solver: Q_n = Q_c * (P_c - P_t) / (P_t - P_n)
  const numerator = q_c * (p_c - p_t);
  const denominator = p_t - p_n;
  const q_n = numerator / denominator;

  if (isNaN(q_n) || !isFinite(q_n) || q_n < 0) {
    errors.push({
      type: "error",
      message: "Target average is not logically possible with the given values.",
    });
    return { result: null, errors };
  }

  const reqAmount = q_n * p_n;
  const finalTotalQty = q_c + q_n;

  // Practical Whole Share Calculations
  const q_c_whole = Math.floor(q_c);
  const q_n_whole = Math.ceil(q_n); // Round up to reach/exceed the target average threshold
  const requiredInvestmentAmountWhole = q_n_whole * p_n;
  const finalTotalQuantityWhole = q_c_whole + q_n_whole;
  const initialValueWhole = q_c_whole * p_c;
  const totalValueWhole = initialValueWhole + requiredInvestmentAmountWhole;
  const finalAveragePriceWhole = finalTotalQuantityWhole > 0 ? (totalValueWhole / finalTotalQuantityWhole) : 0;

  const averageImproved = p_t < p_c;
  const improvedDifference = p_c - p_t;

  return {
    result: {
      requiredNewQuantity: q_n,
      requiredNewQuantityWhole: q_n_whole,
      requiredInvestmentAmount: reqAmount,
      requiredInvestmentAmountWhole,
      finalTotalQuantity: finalTotalQty,
      finalTotalQuantityWhole,
      finalAveragePrice: p_t,
      finalAveragePriceWhole,
      averageImproved,
      improvedDifference,
    },
    errors,
  };
};
