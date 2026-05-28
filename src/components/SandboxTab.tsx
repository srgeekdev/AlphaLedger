/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useMotionTemplate } from "motion/react";
import { 
  Building2, 
  Trash2, 
  Plus, 
  TrendingUp, 
  TrendingDown, 
  Coins, 
  Hash, 
  Wallet, 
  Briefcase, 
  ArrowUpRight, 
  Percent, 
  HelpCircle, 
  Check, 
  Sparkles, 
  LayoutGrid, 
  Info,
  DollarSign,
  PieChart as PieChartIcon,
  ArrowUpDown,
  SortAsc,
  SortDesc,
  X,
  Activity
} from "lucide-react";
import { collection, query, onSnapshot, doc, setDoc, deleteDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { SandboxStock, CalculatorInputs } from "../types";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';
import { formatCurrency } from "../utils/calculations";

// Dynamic preset models
const INITIAL_SANDBOX_STOCKS: SandboxStock[] = [
  {
    id: "sb-1",
    name: "Tata Motors Ltd.",
    ticker: "TATAMOTORS",
    currentQuantity: "45",
    currentAveragePrice: "980",
  }
];

interface SandboxTabProps {
  mainInputs?: CalculatorInputs;
}

export default function SandboxTab({ mainInputs }: SandboxTabProps) {
  const { user } = useAuth();
  const [stocks, setStocks] = useState<SandboxStock[]>(INITIAL_SANDBOX_STOCKS);
  const hasInitializedDb = useRef(false);

  // Modal Control
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form States
  const [tickerInput, setTickerInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [isNameTouched, setIsNameTouched] = useState(false);
  const [currentQty, setCurrentQty] = useState("");
  const [currentAvg, setCurrentAvg] = useState("");
  const [additionalQty, setAdditionalQty] = useState("");
  const [newBuyPrice, setNewBuyPrice] = useState("");
  const [addError, setAddError] = useState("");

  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showChartModal, setShowChartModal] = useState(false);

  type SortOption = "name" | "investment" | "shares" | "profit_loss" | "none";
  const [sortBy, setSortBy] = useState<SortOption>("none");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const previousMatch = useRef<string | null>(null);

  // Real-time listener for current user's sandbox stocks in Firestore
  useEffect(() => {
    if (!user) return;

    const path = `users/${user.uid}/sandboxStocks`;
    const q = query(collection(db, "users", user.uid, "sandboxStocks"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const stocksList: SandboxStock[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          stocksList.push({
            id: doc.id,
            name: data.name || "",
            ticker: data.ticker || "",
            currentQuantity: data.currentQuantity || "",
            currentAveragePrice: data.currentAveragePrice || "",
            createdAt: data.createdAt
          });
        });

        hasInitializedDb.current = true;
        setStocks(stocksList);
      },
      (error) => {
        console.error("Error listening to sandbox stocks in Firestore:", error);
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (e) {
          // ignore
        }
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Auto-populate when typing an existing ticker or fetch company name for new
  useEffect(() => {
    if (!tickerInput.trim()) return;
    const ticker = tickerInput.toUpperCase().trim();
    const existing = stocks.find(s => s.ticker.toUpperCase() === ticker);
    
    if (existing) {
      setNameInput(existing.name);
      setIsNameTouched(true);
      setCurrentQty(existing.currentQuantity);
      setCurrentAvg(existing.currentAveragePrice);
      previousMatch.current = ticker;
    } else {
      if (previousMatch.current) {
        setNameInput("");
        setIsNameTouched(false);
        setCurrentQty("");
        setCurrentAvg("");
        previousMatch.current = null;
      }

      const timeoutId = setTimeout(async () => {
        try {
          const res = await fetch(`/api/live-price?ticker=${encodeURIComponent(ticker)}`);
          if (res.ok) {
            const data = await res.json();
            if (data && data.name && !isNameTouched) {
               setNameInput(data.name);
            }
          }
        } catch (e) {
          // Ignore
        }
      }, 700);

      return () => clearTimeout(timeoutId);
    }
  }, [tickerInput, stocks, isNameTouched]);

  const handleEditStock = (item: any) => {
    setTickerInput(item.ticker);
    setNameInput(item.name);
    setIsNameTouched(true);
    setCurrentQty(item.currentQuantity);
    setCurrentAvg(item.currentAveragePrice);
    setAdditionalQty("");
    setNewBuyPrice("");
    setAddError("");
    setIsAddModalOpen(true);
  };

  useEffect(() => {
    const fetchLivePrices = async () => {
      const uniqueTickers = Array.from(new Set(stocks.map(s => s.ticker).filter(t => !!t) as string[]));
      if (uniqueTickers.length === 0) return;
      
      const newLivePrices: Record<string, number> = {};
      await Promise.all(uniqueTickers.map(async (ticker) => {
        try {
          const res = await fetch(`/api/live-price?ticker=${encodeURIComponent(ticker)}`);
          if (res.ok) {
             const data = await res.json();
             if (data && data.price) {
               newLivePrices[ticker] = data.price;
             }
          }
        } catch (e) {
             // Silently ignore individual failing fetches
        }
      }));
      
      setLivePrices(prev => ({ ...prev, ...newLivePrices }));
    };
    
    fetchLivePrices();
    
    if (autoRefresh) {
      const intervalId = setInterval(fetchLivePrices, 15000);
      return () => clearInterval(intervalId);
    }
  }, [stocks, autoRefresh]);

  const hasMainInputs = mainInputs && (
    mainInputs.currentQuantity ||
    mainInputs.currentAveragePrice ||
    mainInputs.newBuyingPrice ||
    mainInputs.amountToInvest
  );

  const handleFetchFromMain = () => {
    if (!mainInputs) return;
    if (mainInputs.currentQuantity) setCurrentQty(mainInputs.currentQuantity);
    if (mainInputs.currentAveragePrice) setCurrentAvg(mainInputs.currentAveragePrice);
    if (mainInputs.newBuyingPrice) setNewBuyPrice(mainInputs.newBuyingPrice);
    
    // Auto populate ticker and name if loaded or has active ones
    if (mainInputs.ticker && mainInputs.ticker.trim() !== "") {
      setTickerInput(mainInputs.ticker.trim());
    }
    if (mainInputs.name && mainInputs.name.trim() !== "") {
      setNameInput(mainInputs.name.trim());
      setIsNameTouched(true);
    }
  };

  // Aggregate stats solver
  const calculatedAggregate = () => {
    let totalInvested = 0;
    let totalLiveValue = 0;
    let totalNetProfit = 0;
    let activeStockCount = 0;

    const computedStocks = stocks.map((st) => {
      const q_c = parseFloat(st.currentQuantity) || 0;
      const p_c = parseFloat(st.currentAveragePrice) || 0;
      const invested = q_c * p_c;
      let liveValue = invested;
      let netProfit = 0;

      const live = livePrices[st.ticker];
      if (live !== undefined && q_c > 0) {
         liveValue = q_c * live;
         netProfit = liveValue - invested;
      }
      
      if (q_c > 0 && p_c > 0) {
        totalInvested += invested;
        totalLiveValue += liveValue;
        totalNetProfit += netProfit;
        activeStockCount++;
      }

      return {
        ...st,
        q_c,
        p_c,
        invested,
        liveValue,
        netProfit
      };
    });

    const portfolioROI = totalInvested > 0 ? (totalNetProfit / totalInvested) * 100 : 0;

    return {
      stocks: computedStocks,
      totalInvested,
      totalLiveValue,
      totalNetProfit,
      portfolioROI,
      activeStockCount,
    };
  };

  const aggregate = calculatedAggregate();

  const performanceHistory = useMemo(() => {
    if (aggregate.totalInvested === 0) return [];
    
    const data = [];
    const days = 30;
    const now = new Date();
    let simValue = aggregate.totalLiveValue;
    const baseValue = aggregate.totalInvested;
    const volatility = 0.015; 
    
    // We use a predictable random seed so it doesn't jitter on every single minor render unless value changes meaningfully
    // For simplicity, we just use random but we only update if totalLiveValue changes.
    const historyBackwards = [simValue];
    
    // seeded random function based on totalInvested
    let seed = aggregate.totalInvested;
    const random = () => {
      const x = Math.sin(seed++) * 10000;
      return x - Math.floor(x);
    };

    for (let i = 1; i < days; i++) {
        const return_sim = (random() - 0.48) * volatility; 
        simValue = simValue / (1 + return_sim);
        if (simValue < baseValue * 0.5) simValue = baseValue * 0.5;
        historyBackwards.push(simValue);
    }
    
    historyBackwards.reverse();
    for(let i=0; i<days; i++) {
       const d = new Date(now);
       d.setDate(d.getDate() - (days - 1 - i));
       data.push({
           date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
           value: historyBackwards[i]
       });
    }

    if (data.length > 0) {
        data[data.length - 1].value = aggregate.totalLiveValue;
    }
    
    return data;
  }, [aggregate.totalLiveValue, aggregate.totalInvested]);

  let sortedStocks = [...aggregate.stocks];
  if (sortBy !== "none") {
    sortedStocks.sort((a, b) => {
      let valA: any = 0;
      let valB: any = 0;
      if (sortBy === "name") {
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
      } else if (sortBy === "investment") {
        valA = a.invested;
        valB = b.invested;
      } else if (sortBy === "shares") {
        valA = a.q_c;
        valB = b.q_c;
      } else if (sortBy === "profit_loss") {
        valA = a.netProfit;
        valB = b.netProfit;
      }
      
      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }

  // Handle adding new custom stock
  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");

    if (!user) {
      setAddError("You must be logged in to modify stocks.");
      return;
    }

    if (!tickerInput || !currentQty || !currentAvg) {
      setAddError("Ticker, Quantity and Average Price are required.");
      return;
    }

    const q = parseFloat(currentQty);
    const av = parseFloat(currentAvg);
    const addQ = parseFloat(additionalQty) || 0;
    const np = parseFloat(newBuyPrice) || 0;

    if (isNaN(q) || q < 0 || isNaN(av) || av < 0 || isNaN(addQ) || addQ < 0 || isNaN(np) || np < 0) {
      setAddError("Numerical parameters must be valid positive numbers.");
      return;
    }

    // Auto Average logic here
    let finalQty = q;
    let finalAvg = av;
    if (addQ > 0 && np > 0) {
      const newTotal = (q * av) + (addQ * np);
      finalQty += addQ;
      finalAvg = newTotal / finalQty;
    }

    const uppercaseTicker = tickerInput.toUpperCase().trim();
    const existingStock = stocks.find(s => s.ticker.toUpperCase() === uppercaseTicker);
    const stockId = existingStock ? existingStock.id : `sb-custom-${Date.now()}`;
    const name = nameInput ? nameInput : `${uppercaseTicker} Inc.`;

    const path = `users/${user.uid}/sandboxStocks/${stockId}`;
    try {
      const docRef = doc(db, "users", user.uid, "sandboxStocks", stockId);

      if (existingStock) {
        await setDoc(docRef, {
          id: stockId,
          name,
          ticker: uppercaseTicker,
          currentQuantity: finalQty.toString(),
          currentAveragePrice: finalAvg.toFixed(2),
          ownerId: user.uid,
          createdAt: existingStock.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(docRef, {
          id: stockId,
          name,
          ticker: uppercaseTicker,
          currentQuantity: finalQty.toString(),
          currentAveragePrice: finalAvg.toFixed(2),
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      // Reset fields & close modal!
      setTickerInput("");
      setNameInput("");
      setIsNameTouched(false);
      setCurrentQty("");
      setCurrentAvg("");
      setAdditionalQty("");
      setNewBuyPrice("");
      setIsAddModalOpen(false);
    } catch (err: any) {
      console.error("Error writing sandbox stock to Firestore:", err);
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (e) {
        // ignore
      }
      setAddError(err.message || "Failed to update stock in database.");
    }
  };

  const handleDeleteStock = async (id: string) => {
    if (!user) return;
    const path = `users/${user.uid}/sandboxStocks/${id}`;
    try {
      await deleteDoc(doc(db, "users", user.uid, "sandboxStocks", id));
    } catch (err: any) {
      console.error("Delete stock failed:", err);
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch (e) {
        // ignore
      }
    }
  };

  const handleResetSandbox = async () => {
    if (!user) return;
    const path = `users/${user.uid}/sandboxStocks`;
    try {
        const batch = writeBatch(db);
        stocks.forEach((s) => {
          batch.delete(doc(db, "users", user.uid, "sandboxStocks", s.id));
        });

        INITIAL_SANDBOX_STOCKS.forEach((stock) => {
          const docRef = doc(db, "users", user.uid, "sandboxStocks", stock.id);
          batch.set(docRef, {
            id: stock.id,
            name: stock.name,
            ticker: stock.ticker,
            currentQuantity: stock.currentQuantity,
            currentAveragePrice: stock.currentAveragePrice,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        });

        await batch.commit();
      } catch (err: any) {
        console.error("Reset sandbox fail:", err);
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch (e) {
          // ignore
        }
      }
  };

  const topInvestedStocks = [...aggregate.stocks]
    .sort((a, b) => b.invested - a.invested)
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-6">
      {/* Portfolio Sandbox Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-zinc-200/55 dark:border-zinc-800/40 pb-5 gap-6 select-none">
        <div className="flex-1">
          <h2 className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <LayoutGrid className="text-indigo-500" />
            Portfolio Sandbox
          </h2>
          <p className="text-xs font-medium text-zinc-500 mt-1">Simulate, track, and analyze multiple stocks at once with live prices.</p>
        </div>

        {/* Header Action Row: allocation miniature chart, live price toggle and primary "+ Add Stock" action */}
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto mt-2 md:mt-0">
          {aggregate.stocks.length > 0 && aggregate.totalInvested > 0 && (
            <div 
              className="w-16 h-12 md:h-12 shrink-0 cursor-pointer hover:opacity-80 transition-opacity hidden sm:block"
              onClick={() => setShowChartModal(true)}
              title="Click to enlarge allocation chart"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={aggregate.stocks.filter(s => s.invested > 0).map(s => ({ name: s.ticker, value: s.invested }))}
                    innerRadius="60%"
                    outerRadius="100%"
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {
                      aggregate.stocks.filter(s => s.invested > 0).map((entry, index) => {
                        const colors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93', '#F15BB5', '#00BBF9', '#00F5D4', '#FEE440', '#9B5DE5'];
                        return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                      })
                    }
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Auto Refresh Setting Toggle */}
          <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/50 dark:border-zinc-800 p-2 rounded-xl text-zinc-650 dark:text-zinc-450">
            <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`}></div>
            <span className="text-[10px] font-bold uppercase tracking-widest leading-none">Auto refresh</span>
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`relative inline-flex h-4.5 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                autoRefresh ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                autoRefresh ? 'translate-x-1.5' : '-translate-x-1.5'
              }`} />
            </button>
          </div>

          {/* Core + ADD STOCK Trigger Action */}
          <button
            onClick={() => {
              setTickerInput("");
              setNameInput("");
              setIsNameTouched(false);
              setCurrentQty("");
              setCurrentAvg("");
              setAdditionalQty("");
              setNewBuyPrice("");
              setAddError("");
              setIsAddModalOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-extrabold uppercase tracking-widest text-white bg-indigo-600 hover:bg-indigo-750 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-xl transition-all duration-200 shadow-md shadow-indigo-500/10 cursor-pointer text-center"
          >
            <Plus size={15} strokeWidth={2.4} />
            <span>Add Stock</span>
          </button>
        </div>
      </div>

      {/* Portfolio Aggrometer Overview stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-indigo-500/10 to-indigo-500/[0.02] dark:from-indigo-950/20 dark:to-indigo-950/[0.02] border border-indigo-500/15 dark:border-indigo-500/10 rounded-2xl p-4 md:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between shadow-xs">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-indigo-650 dark:text-indigo-400 flex items-center gap-1 leading-none">
              <PortfolioIcon />
              Total Active Items
            </span>
          </div>
          <div className="mt-3.5">
            <span className="text-xl md:text-2xl font-black text-indigo-700 dark:text-indigo-300 truncate block">
              {aggregate.activeStockCount}
            </span>
            <p className="text-[10px] text-zinc-500 font-semibold mt-1">Active stocks in sandbox.</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/[0.02] dark:from-emerald-950/20 dark:to-emerald-950/[0.02] border border-emerald-500/15 dark:border-emerald-500/10 rounded-2xl p-4 md:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-emerald-650 dark:text-emerald-400 flex items-center gap-1 leading-none">
              <Wallet size={12} className="text-emerald-500" />
              Real Capital Deployed
            </span>
          </div>
          <div className="mt-3.5" title={formatCurrency(aggregate.totalInvested)}>
            <span className="text-xl md:text-2xl font-black font-mono text-emerald-650 dark:text-emerald-400 truncate block">
              {formatCurrency(aggregate.totalInvested)}
            </span>
            <p className="text-[10px] text-zinc-500 font-semibold mt-1">Total capital invested.</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-violet-500/10 to-violet-500/[0.02] dark:from-violet-950/20 dark:to-violet-950/[0.02] border border-violet-500/15 dark:border-violet-500/10 rounded-2xl p-4 md:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-violet-650 dark:text-violet-400 flex items-center gap-1 leading-none">
              <TrendingUp size={12} className="text-violet-500" />
              Live Net Profit
            </span>
          </div>
          <div className="mt-3.5" title={(aggregate.totalNetProfit >= 0 ? "+" : "") + formatCurrency(aggregate.totalNetProfit)}>
            <span className={`text-xl md:text-2xl font-black font-mono truncate block ${aggregate.totalNetProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
              {aggregate.totalNetProfit >= 0 ? "+" : ""}{formatCurrency(aggregate.totalNetProfit)}
            </span>
            <p className="text-[10px] text-zinc-500 font-semibold mt-1">Profits based on live prices.</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-sky-500/10 to-sky-500/[0.02] dark:from-sky-950/20 dark:to-sky-950/[0.02] border border-sky-500/15 dark:border-sky-500/10 rounded-2xl p-4 md:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-sky-650 dark:text-sky-400 flex items-center gap-1 leading-none">
              <Percent size={12} className="text-sky-500" />
              Aggregate Profit (ROI)
            </span>
          </div>
          <div className="mt-3.5" title={aggregate.portfolioROI.toFixed(2) + "%"}>
            <span className="text-xl md:text-2xl font-black font-mono text-sky-650 dark:text-sky-400 truncate block">
              {aggregate.portfolioROI.toFixed(2)}%
            </span>
            <p className="text-[10px] text-zinc-500 font-semibold mt-1">Weighted return rate.</p>
          </div>
        </div>
      </div>

      {aggregate.stocks.length > 0 && aggregate.totalInvested > 0 && performanceHistory.length > 0 && (
        <div className="w-full bg-white dark:bg-zinc-950/40 border border-zinc-200/50 dark:border-zinc-800/50 rounded-3xl p-5 md:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-sm font-black uppercase tracking-widest text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Activity size={16} className="text-indigo-500" />
                Portfolio Performance
              </h2>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-1 font-semibold uppercase tracking-widest">30-Day Simulated Timeline</p>
            </div>
            <div className="text-right">
               <span className="font-mono text-xl md:text-2xl font-black text-zinc-900 dark:text-zinc-100 tracking-tight block leading-none">
                 {formatCurrency(aggregate.totalLiveValue)}
               </span>
               <span className={`text-[10px] font-black uppercase tracking-widest mt-1.5 block ${aggregate.totalNetProfit >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                 {aggregate.totalNetProfit >= 0 ? "+" : ""}{formatCurrency(aggregate.totalNetProfit)} ALL TIME
               </span>
            </div>
          </div>
          
          <div className="w-full h-[240px] md:h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceHistory} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#3f3f46" opacity={0.15} />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fill: '#71717a', fontWeight: 600 }} 
                  dy={10}
                  minTickGap={30}
                />
                <YAxis 
                  domain={['dataMin - (dataMin * 0.05)', 'dataMax + (dataMax * 0.05)']}
                  axisLine={false} 
                  tickLine={false} 
                  tickFormatter={(val) => `$${val.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                  tick={{ fontSize: 10, fill: '#71717a', fontWeight: 500 }}
                  dx={-10}
                  width={60}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'rgba(24, 24, 27, 0.9)', backdropFilter: 'blur(8px)', borderColor: 'rgba(63, 63, 70, 0.4)', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                  itemStyle={{ color: '#818cf8', fontWeight: '900', fontSize: '14px' }}
                  formatter={(value: number) => formatCurrency(value)}
                  labelStyle={{ color: '#a1a1aa', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#6366f1" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorValue)" 
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Main Grid View taking FULL width */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-zinc-950/20 border border-zinc-200/50 dark:border-zinc-800/60 p-4 rounded-2xl shadow-xs">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Briefcase size={14} className="text-indigo-500" /> Active Holdings ({stocks.length})
          </h2>
          
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {stocks.length > 0 && (
              <div className="flex items-center bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/80 dark:border-zinc-850 p-1 rounded-[12px] shadow-xs overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <div className="flex items-center gap-1 shrink-0">
                  {(
                    [
                      { id: "none", label: "Default" },
                      { id: "name", label: "Name" },
                      { id: "investment", label: "Invested" },
                      { id: "shares", label: "Shares" },
                      { id: "profit_loss", label: "P/L" }
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setSortBy(option.id)}
                      className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded-[8px] transition-all whitespace-nowrap ${
                        sortBy === option.id
                          ? "bg-white text-zinc-900 dark:bg-zinc-800/80 dark:text-zinc-100 shadow-sm border border-zinc-200/60 dark:border-zinc-700/50"
                          : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/5 border border-transparent"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                
                <div className="w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-2 shrink-0" />
                
                <button
                  type="button"
                  onClick={() => setSortOrder(prev => prev === "asc" ? "desc" : "asc")}
                  disabled={sortBy === "none"}
                  className={`p-1.5 rounded-[8px] transition-all shrink-0 border ${
                    sortBy === "none"
                      ? "text-zinc-300 dark:text-zinc-700 border-transparent cursor-not-allowed"
                      : "bg-white text-zinc-900 dark:bg-zinc-800/80 dark:text-zinc-100 shadow-sm border-zinc-200/60 dark:border-zinc-700/50 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-700"
                  }`}
                  title={sortOrder === "asc" ? "Ascending" : "Descending"}
                >
                  {sortOrder === "asc" ? <SortAsc size={13} /> : <SortDesc size={13} />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Multi-column responsive grid leveraging the full screen canvas */}
        {stocks.length === 0 ? (
          <div className="bg-zinc-50 dark:bg-zinc-900/45 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[350px]">
            <div className="p-4 bg-zinc-100 dark:bg-zinc-800 rounded-full text-zinc-400 mb-3 animate-ping-slow">
              <LayoutGrid size={28} />
            </div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
              Sandbox is Empty
            </h3>
            <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-xs mt-1.5 mb-5 font-semibold leading-relaxed">
              Define custom stock model properties or restore system default seeds to map out simulated averaging parameters.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => {
                  setTickerInput("");
                  setNameInput("");
                  setIsNameTouched(false);
                  setCurrentQty("");
                  setCurrentAvg("");
                  setAdditionalQty("");
                  setNewBuyPrice("");
                  setAddError("");
                  setIsAddModalOpen(true);
                }}
                className="px-4 py-2 text-2xs uppercase tracking-wider font-extrabold text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1"
              >
                <Plus size={13} /> Add Stock Free-form
              </button>
              <button
                onClick={handleResetSandbox}
                className="px-4 py-2 text-2xs uppercase tracking-wider font-extrabold text-zinc-650 dark:text-zinc-400 bg-zinc-150/50 hover:bg-zinc-200/50 dark:bg-zinc-900 dark:hover:bg-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 transition-all cursor-pointer"
              >
                Restore Demo Stocks
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-12">
            {sortedStocks.map((item, index) => (
              <AnimatedStockCard 
                key={item.id} 
                item={item} 
                index={index}
                livePrice={livePrices[item.ticker]} 
                handleDeleteStock={handleDeleteStock}
                handleEditStock={handleEditStock}
              />
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: ADD / EDIT STOCK - Beautiful, cohesive slide-up dialog with full form fields to keep main screen clear */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-xs select-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto scrollbar-thin flex flex-col gap-4"
            >
              {/* Close Header button */}
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-850 rounded-full transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>

              <div>
                <h3 className="text-sm font-black text-zinc-950 dark:text-zinc-100 uppercase tracking-widest flex items-center gap-1.5 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                  <Plus className="text-indigo-500 w-4.5 h-4.5" />
                  {stocks.some(s => s.ticker.toUpperCase() === tickerInput.toUpperCase().trim()) ? "Edit Stock Parameters" : "Add Stock Sandbox"}
                </h3>
              </div>

              <form onSubmit={handleAddStock} className="flex flex-col gap-4">
                {addError && (
                  <div className="p-2.5 text-2xs text-red-650 bg-red-500/5 border border-red-500/10 rounded-xl font-bold leading-normal">
                    {addError}
                  </div>
                )}

                {hasMainInputs && (
                  <div className="p-3 bg-indigo-500/[0.03] border border-indigo-500/10 rounded-xl flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={handleFetchFromMain}
                      className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-550 text-white text-[10px] uppercase font-extrabold tracking-wider rounded-lg transition-all cursor-pointer text-center flex items-center justify-center gap-1.5"
                    >
                      <span>📥 Fetch current screen calculators</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 block mb-1">
                      Ticker symbol *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. INF_X"
                      required
                      value={tickerInput ?? ""}
                      onChange={(e) => {
                        setTickerInput(e.target.value);
                        if (e.target.value.trim() === "") {
                           setNameInput("");
                           setIsNameTouched(false);
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-indigo-500 transition-all duration-200 uppercase font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 block mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Infosys Ltd."
                      value={nameInput ?? ""}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        setIsNameTouched(true);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-indigo-500 transition-all duration-200"
                    />
                  </div>
                </div>

                {/* Primary holdings qty & avg */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 block mb-1">
                      Owned Quantity
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 50"
                      value={currentQty ?? ""}
                      onChange={(e) => setCurrentQty(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-indigo-500 transition-all font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 block mb-1">
                      Avg Price (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 1420"
                      value={currentAvg ?? ""}
                      onChange={(e) => setCurrentAvg(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-indigo-500 transition-all font-mono"
                    />
                  </div>
                </div>

                {/* Optional additional purchase model */}
                <div className="border-t border-dashed border-zinc-100 dark:border-zinc-800 pt-3 self-stretch flex flex-col gap-2">
                  <span className="text-[9px] font-extrabold text-indigo-500 uppercase tracking-widest block">
                    Calculated Average-Up (Optional Helper):
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 block mb-1">
                        Buying Qty Extra
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 12"
                        value={additionalQty ?? ""}
                        onChange={(e) => setAdditionalQty(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-indigo-500 transition-all font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 block mb-1">
                        Buying Price Extra
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 1380"
                        value={newBuyPrice ?? ""}
                        onChange={(e) => setNewBuyPrice(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-indigo-500 transition-all font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition-all select-none cursor-pointer text-center"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="py-2.5 px-4 text-xs font-extrabold uppercase tracking-widest text-white bg-indigo-600 dark:bg-indigo-500 hover:bg-indigo-750 dark:hover:bg-indigo-650 rounded-xl transition-all shadow-md shadow-indigo-550/10 cursor-pointer text-center"
                  >
                    Save Stock
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: FULL CHART - Enlarged allocation layout */}
      {showChartModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs sm:p-6 select-none">
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-2xl animate-in fade-in zoom-in-95 relative flex flex-col items-center">
            <button
              onClick={() => setShowChartModal(false)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-zinc-930 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-850 rounded-full transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <h3 className="text-xs font-black text-zinc-950 dark:text-zinc-100 uppercase tracking-widest flex items-center gap-1.5 mb-5 w-full text-left col-span-1 border-b border-zinc-100 dark:border-zinc-800 pb-2.5">
              <PieChartIcon size={15} className="text-indigo-500 animate-spin-slow" />
              Allocation Model Chart
            </h3>
            
            <div className="w-full h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={aggregate.stocks.filter(s => s.invested > 0).map(s => ({ name: s.ticker, value: s.invested }))}
                    innerRadius="45%"
                    outerRadius="70%"
                    paddingAngle={2.5}
                    dataKey="value"
                    labelLine={false}
                    label={({ cx, cy, midAngle, innerRadius, outerRadius, percent, index, name }) => {
                      if (percent < 0.05) return null;
                      const RADIAN = Math.PI / 180;
                      const radius = outerRadius + 15;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (
                        <text
                          x={x}
                          y={y}
                          className="fill-zinc-650 dark:fill-zinc-400 text-[10px] font-bold"
                          textAnchor={x > cx ? 'start' : 'end'}
                          dominantBaseline="central"
                        >
                          {`${name} ${(percent * 100).toFixed(0)}%`}
                        </text>
                      );
                    }}
                    stroke="none"
                  >
                    {aggregate.stocks.filter(s => s.invested > 0).map((entry, index) => {
                      const colors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93', '#F15BB5', '#00BBF9', '#00F5D4', '#FEE440', '#9B5DE5'];
                      return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />;
                    })}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px', fontSize: '11px', color: '#e4e4e7', fontWeight: 'bold' }}
                    itemStyle={{ color: '#e4e4e7' }}
                  />
                  <Legend 
                    layout="horizontal" 
                    verticalAlign="bottom" 
                    align="center"
                    wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', paddingTop: '15px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="w-full mt-4 flex justify-between items-center bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 rounded-xl border border-zinc-150/60 dark:border-zinc-850">
                <span className="text-[10px] uppercase tracking-widest font-extrabold text-zinc-500">Total Simulated Invested</span>
                <span className="text-sm font-black text-zinc-950 dark:text-zinc-100">{formatCurrency(aggregate.totalInvested)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const AnimatedStockCard = ({ item, livePrice, index, handleDeleteStock, handleEditStock }: { key?: string | number, item: any, livePrice?: number, index: number, handleDeleteStock: (id: string) => void, handleEditStock: (item: any) => void }) => {
  const [flashColor, setFlashColor] = useState<"up" | "down" | null>(null);
  const prevLivePrice = useRef<number | undefined>(livePrice);

  useEffect(() => {
    if (livePrice !== undefined && prevLivePrice.current !== undefined && livePrice !== prevLivePrice.current) {
      if (livePrice > prevLivePrice.current) {
        setFlashColor("up");
      } else {
        setFlashColor("down");
      }
      const t = setTimeout(() => setFlashColor(null), 1000);
      return () => clearTimeout(t);
    }
    prevLivePrice.current = livePrice;
  }, [livePrice]);

  const qty = parseFloat(item.currentQuantity) || 0;
  const avgPrice = parseFloat(item.currentAveragePrice) || 0;
  const totalInvested = qty * avgPrice;
  
  let netProfit: number | undefined = undefined;
  if (livePrice !== undefined && avgPrice > 0) {
    netProfit = (livePrice - avgPrice) * qty;
  }

  // 3D Tilt & Glare Math
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  
  const springConfig = { damping: 25, stiffness: 300, mass: 0.5 };
  const smoothMouseX = useSpring(mouseX, springConfig);
  const smoothMouseY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothMouseY, [-0.5, 0.5], ["8deg", "-8deg"]);
  const rotateY = useTransform(smoothMouseX, [-0.5, 0.5], ["-8deg", "8deg"]);
  
  // Dynamic Glare Gradient
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${useTransform(smoothMouseX, [-0.5, 0.5], ["0%", "100%"])} ${useTransform(smoothMouseY, [-0.5, 0.5], ["0%", "100%"])}, rgba(255, 255, 255, 0.15) 0%, transparent 60%)`;
  
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseX.set(x / width - 0.5);
    mouseY.set(y / height - 0.5);
  };
  
  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const isProfitable = netProfit !== undefined && netProfit >= 0;
  const hasData = livePrice !== undefined && netProfit !== undefined;

  // Base gradients matching the premium aesthetic
  const profitGlow = isProfitable 
    ? "from-emerald-500/20 via-emerald-400/5 to-transparent" 
    : "from-rose-500/20 via-rose-400/5 to-transparent";

  const profitBorder = isProfitable 
    ? "border-emerald-500/30" 
    : "border-rose-500/30";

  const emptyBorder = "border-zinc-500/20";
  const currentBorder = hasData ? profitBorder : emptyBorder;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX,
        rotateY,
        transformStyle: "preserve-3d",
      }}
      className="group relative select-none rounded-[28px] h-auto min-h-[200px] flex flex-col shadow-[0_12px_44px_rgba(0,0,0,0.1)] dark:shadow-[0_12px_44px_rgba(0,0,0,0.5)] hover:shadow-[0_40px_80px_rgba(0,0,0,0.15)] dark:hover:shadow-[0_40px_80px_rgba(0,0,0,0.6)] transition-shadow duration-700 cursor-pointer will-change-transform perspective-1000"
    >
      {/* Structural Glass Layer */}
      <div className={`relative flex flex-col flex-1 rounded-[28px] border-[1px] ${currentBorder} bg-gradient-to-b from-white/95 to-white/70 dark:from-zinc-900/90 dark:to-zinc-950/80 backdrop-blur-3xl overflow-hidden`}>
        
        {/* Dynamic Profit Glow Base */}
        {hasData && (
          <div className={`absolute -inset-[1px] bg-gradient-to-br ${profitGlow} opacity-0 group-hover:opacity-100 transition-opacity duration-1000`} />
        )}

        {/* Diagonal Soft Edge Light */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-black/10 dark:from-white/10 dark:via-transparent dark:to-black/60 pointer-events-none rounded-[28px]" style={{ mixBlendMode: 'overlay' }} />
        
        {/* Cinematic Glare Effect */}
        <motion.div 
          className="absolute inset-0 z-50 pointer-events-none rounded-[28px] opacity-0 group-hover:opacity-100 transition-opacity duration-500 mix-blend-plus-lighter"
          style={{ background: glareBackground }}
        />

        {/* Content Container */}
        <div className="relative flex-1 w-full p-5 sm:p-6 flex flex-col justify-between" style={{ transform: "translateZ(30px)" }}>
          
          {/* Header Section */}
          <div className="flex items-start justify-between w-full relative z-10 transition-transform duration-500 group-hover:-translate-y-1">
             <div className="flex flex-col flex-1 pl-1 pr-2">
               <span className="font-sans font-black text-[32px] tracking-tighter uppercase leading-none text-zinc-900 dark:text-zinc-50 drop-shadow-sm mb-1.5 flex items-center gap-2">
                 {item.ticker}
                 {flashColor === "up" && <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)] animate-pulse" />}
                 {flashColor === "down" && <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.8)] animate-pulse" />}
               </span>
               <span className="text-[10px] font-black text-zinc-400 dark:text-zinc-500 uppercase tracking-[0.25em]">
                 {item.name || "Custom Symbol"}
               </span>
             </div>
             
             {/* Premium Action Controls */}
             <div className="flex items-center bg-white/20 dark:bg-black/20 backdrop-blur-xl rounded-[14px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05),0_2px_8px_rgba(0,0,0,0.5)] border border-zinc-200/40 dark:border-white/5 p-1 opacity-0 group-hover:opacity-100 transition-all duration-500 scale-95 group-hover:scale-100 z-50 origin-right">
               <button
                 onClick={(e) => { e.stopPropagation(); handleEditStock(item); }}
                 className="p-2.5 rounded-[10px] text-zinc-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white/80 dark:hover:bg-zinc-800 transition-all shadow-sm hover:shadow active:scale-95"
                 title="Edit position"
               >
                 <ArrowUpRight size={15} strokeWidth={2.5} />
               </button>
               <div className="w-[1px] h-4 bg-zinc-300/50 dark:bg-zinc-700/50 mx-0.5" />
               <button
                 onClick={(e) => { e.stopPropagation(); handleDeleteStock(item.id); }}
                 className="p-2.5 rounded-[10px] text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white/80 dark:hover:bg-zinc-800 transition-all shadow-sm hover:shadow active:scale-95"
                 title="Remove holding"
               >
                 <Trash2 size={15} strokeWidth={2.5} />
               </button>
             </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 transition-transform duration-500 group-hover:translate-y-1">
            {/* Hero Section: Live Price */}
            <div className="flex flex-col items-start pl-1 mb-1">
              <div className="flex items-center gap-2">
                {livePrice !== undefined ? (
                  <span className={`font-mono text-[24px] leading-[1.2] font-black tracking-tighter transition-all duration-300 ${flashColor === "up" ? "text-emerald-500 drop-shadow-[0_0_12px_rgba(16,185,129,0.5)]" : flashColor === "down" ? "text-rose-500 drop-shadow-[0_0_12px_rgba(244,63,94,0.5)]" : "text-zinc-900 dark:text-zinc-50 drop-shadow-sm"}`}>
                    {formatCurrency(livePrice)}
                  </span>
                ) : (
                  <span className="font-mono text-[24px] leading-[1.2] font-black tracking-tighter text-zinc-300 dark:text-zinc-700">--</span>
                )}
                {livePrice !== undefined && (
                  <span className={`w-1.5 h-1.5 rounded-full animate-pulse opacity-80 ${isProfitable ? "bg-emerald-500" : "bg-rose-500"}`} />
                )}
              </div>
            </div>
            
            {/* Middle Section: Invested and Holdings Tiles */}
            <div className="grid grid-cols-2 gap-2 mt-0">
              <div className="flex flex-col min-w-0 pl-1">
                <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-[0.1em] mb-1 truncate">Invested</span>
                <span className="font-mono text-[11px] sm:text-[12px] lg:text-[13px] font-semibold tracking-tight text-zinc-800 dark:text-zinc-200 truncate">
                  {formatCurrency(totalInvested)}
                </span>
              </div>
              <div className="flex flex-col min-w-0 pl-1">
                <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-[0.1em] mb-1 truncate">Holdings</span>
                <span className="font-mono text-[11px] sm:text-[12px] lg:text-[13px] font-semibold tracking-tight text-zinc-800 dark:text-zinc-200 truncate">
                  {qty.toFixed(0)} <span className="opacity-80">shs</span>
                </span>
              </div>
            </div>

            {/* Bottom Section: Analytics Row (Avg Price & Profit) */}
            <div className="flex items-center justify-between min-w-0 pl-1 mt-1">
              <div className="flex flex-col shrink min-w-0 pr-2">
                <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-[0.1em] mb-1 truncate">Avg Price</span>
                <span className="font-mono text-[11px] sm:text-[12px] lg:text-[13px] font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                  {formatCurrency(avgPrice)}
                </span>
              </div>

              <div className="flex flex-col items-end shrink min-w-0">
                <span className="text-[9px] sm:text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-[0.1em] mb-1 truncate">Profit / Loss</span>
                {netProfit !== undefined ? (
                   <div className="flex items-center gap-1.5 sm:gap-2">
                     <span className={`font-mono text-[11px] sm:text-[12px] lg:text-[13px] font-semibold tracking-tight truncate ${isProfitable ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                       {netProfit >= 0 ? "+" : ""}{formatCurrency(netProfit)}
                     </span>
                     <span className={`font-mono text-[11px] sm:text-[12px] lg:text-[13px] font-semibold tracking-tight shrink-0 ${isProfitable ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                       {netProfit >= 0 ? "+" : ""}{((netProfit / totalInvested) * 100).toFixed(0)}%
                     </span>
                   </div>
                ) : (
                   <span className="font-mono text-[11px] sm:text-[12px] lg:text-[13px] font-semibold text-zinc-300 dark:text-zinc-700">--</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function PortfolioIcon() {
  return (
    <svg className="w-3 h-3 text-indigo-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5A3.375 3.375 0 0010.125 2.25H3.75A1.125 1.125 0 002.625 3.375v17.25c0 .621.504 1.125 1.125 1.125h16.5a1.125 1.125 0 001.125-1.125v-2.25z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m-1.5 3h1.5M21 12h-9m9 3h-9" />
    </svg>
  );
}
