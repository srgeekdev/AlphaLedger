/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CalculatorInputs {
  currentQuantity: string;
  currentAveragePrice: string;
  newBuyingPrice: string;
  amountToInvest: string;
  targetAveragePrice: string;
  ticker?: string;
  name?: string;
}

export interface InvestAmountResult {
  newQuantityPurchased: number;
  newQuantityPurchasedWhole: number; // Whole shares (practical)
  actualAmountSpentWhole: number; // Cash used
  remainingCashWhole: number; // Leftover cash
  totalQuantity: number;
  totalQuantityWhole: number;
  totalInvestmentValue: number;
  totalInvestmentValueWhole: number;
  newAveragePrice: number;
  newAveragePriceWhole: number;
  averageImproved: boolean;
  improvedDifference: number;
}

export interface TargetAverageResult {
  requiredNewQuantity: number;
  requiredNewQuantityWhole: number; // Rounded up to nearest whole share
  requiredInvestmentAmount: number;
  requiredInvestmentAmountWhole: number; // Actual spend
  finalTotalQuantity: number;
  finalTotalQuantityWhole: number;
  finalAveragePrice: number;
  finalAveragePriceWhole: number; // Actual average reached
  averageImproved: boolean;
  improvedDifference: number; // currentAveragePrice - finalAveragePrice
}

export interface CalculationError {
  type: "warning" | "error";
  message: string;
}

export interface SandboxStock {
  id: string;
  name: string;
  ticker: string;
  currentQuantity: string;
  currentAveragePrice: string;
  createdAt?: any;
}

