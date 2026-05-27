/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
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
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  FolderDown,
  FolderUp,
  AlertOctagon,
  PieChart as PieChartIcon,
  ImagePlus,
  Loader2,
  ArrowUpDown,
  SortAsc,
  SortDesc,
  X
} from "lucide-react";
import { SandboxStock } from "../types";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { formatCurrency, formatQuantity } from "../utils/calculations";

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
  mainInputs?: {
    currentQuantity: string;
    currentAveragePrice: string;
    newBuyingPrice: string;
    amountToInvest: string;
    targetAveragePrice: string;
  };
}

export default function SandboxTab({ mainInputs }: SandboxTabProps) {
  const [stocks, setStocks] = useState<SandboxStock[]>(() => {
    const saved = localStorage.getItem("sandbox_stocks");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return INITIAL_SANDBOX_STOCKS; }
    }
    return INITIAL_SANDBOX_STOCKS;
  });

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
  const [isScanning, setIsScanning] = useState(false);
  const [showChartModal, setShowChartModal] = useState(false);

  type SortOption = "name" | "investment" | "shares" | "profit_loss" | "none";
  const [sortBy, setSortBy] = useState<SortOption>("none");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const previousMatch = useRef<string | null>(null);
  const fileInputRefImage = useRef<HTMLInputElement>(null);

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
          const res = await fetch(`/api/live-price?symbol=${encodeURIComponent(ticker)}`);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const fetchLivePrices = async () => {
      const uniqueTickers = Array.from(new Set(stocks.map(s => s.ticker).filter(t => !!t) as string[]));
      if (uniqueTickers.length === 0) return;
      
      const newLivePrices: Record<string, number> = {};
      await Promise.all(uniqueTickers.map(async (ticker) => {
        try {
          const res = await fetch(`/api/live-price?symbol=${encodeURIComponent(ticker)}`);
          if (res.ok) {
             const data = await res.json();
             if (data && (data.livePrice || data.price)) {
               newLivePrices[ticker] = data.livePrice || data.price;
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
    
    // Auto populate a generic ticker if not already filled
    if (!tickerInput) {
      setTickerInput("CALC");
      setNameInput("Active Calculator Stock");
    }
  };

  // CSV Import/Export backup status
  const [csvStatus, setCsvStatus] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });
  const [pendingParsedStocks, setPendingParsedStocks] = useState<SandboxStock[] | null>(null);
  const [showImportDialog, setShowImportDialog] = useState(false);

  // Save to locale
  useEffect(() => {
    localStorage.setItem("sandbox_stocks", JSON.stringify(stocks));
  }, [stocks]);

  // Export to CSV
  const handleExportCSV = () => {
    try {
      if (stocks.length === 0) {
        setCsvStatus({ type: "error", message: "No stocks in portfolio to export." });
        return;
      }

      const headers = ["Ticker", "Company Name", "Quantity", "Average Price"];
      const rows = stocks.map((s) => [
        s.ticker,
        s.name.replace(/,/g, ";"),
        s.currentQuantity,
        s.currentAveragePrice
      ]);

      const csvContent = "data:text/csv;charset=utf-8," 
        + [headers.join(","), ...rows.map(e => e.join(","))].join("\r\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `sandbox_portfolio_backup_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link); // Required for Firefox support
      link.click();
      document.body.removeChild(link);

      setCsvStatus({ type: "success", message: "Portfolio exported to CSV successfully!" });
      setTimeout(() => setCsvStatus({ type: null, message: "" }), 4000);
    } catch (err: any) {
      setCsvStatus({ type: "error", message: `Export failed: ${err.message}` });
    }
  };

  // Import from CSV
  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (fileInputRefImage.current) {
      fileInputRefImage.current.value = "";
    }

    setIsScanning(true);
    setCsvStatus({ type: "success", message: "Scanning screenshot..." });
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = (reader.result as string).split(",")[1];
        try {
          const res = await fetch("/api/parse-portfolio-screenshot", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              base64Data,
              mimeType: file.type,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.holdings && Array.isArray(data.holdings) && data.holdings.length > 0) {
              const parsedList: SandboxStock[] = data.holdings.map((h: any, i: number) => ({
                id: `sb-scanned-${i}-${Date.now()}`,
                ticker: h.ticker?.toUpperCase() || `STOCK-${i}`,
                name: h.name || h.ticker || `Scanned Stock ${i+1}`,
                currentQuantity: h.quantity?.toString() || "0",
                currentAveragePrice: h.averagePrice?.toString() || "0",
              }));
              setPendingParsedStocks(parsedList);
              setShowImportDialog(true);
              setCsvStatus({ type: "success", message: `Successfully scanned ${parsedList.length} holding(s).` });
            } else {
              setCsvStatus({ type: "error", message: "No holdings found in the screenshot." });
            }
          } else {
            setCsvStatus({ type: "error", message: `API Error: ${await res.text()}` });
          }
        } catch (e) {
          setCsvStatus({ type: "error", message: "Network Error parsing screenshot." });
        } finally {
          setIsScanning(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (e) {
      setCsvStatus({ type: "error", message: "Failed to read image file." });
      setIsScanning(false);
    }
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCsvStatus({ type: null, message: "" });
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) {
          throw new Error("Uploaded file is empty.");
        }

        const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");
        if (lines.length < 2) {
          throw new Error("CSV does not contain header and content rows.");
        }

        const parsedList: SandboxStock[] = [];

        // Parse lines skipping header row
        for (let i = 1; i < lines.length; i++) {
          const columns = lines[i].split(",").map(c => c.trim());
          if (columns.length < 4) continue; // skip incomplete rows

          const ticker = columns[0] || "";
          const name = columns[1] ? columns[1].replace(/;/g, ",") : `${ticker} Inc.`;
          const qtyVal = parseFloat(columns[2]) || 0;
          const avgPriceVal = parseFloat(columns[3]) || 0;

          if (!ticker) continue;

          parsedList.push({
            id: `sb-imported-${i}-${Date.now()}`,
            ticker: ticker.toUpperCase(),
            name,
            currentQuantity: qtyVal.toString(),
            currentAveragePrice: avgPriceVal.toString()
          });
        }

        if (parsedList.length === 0) {
          throw new Error("Could not extract any valid stock items from the CSV file.");
        }

        setPendingParsedStocks(parsedList);
        setShowImportDialog(true);
      } catch (err: any) {
        setCsvStatus({ type: "error", message: err.message || "Failed to read CSV." });
      }
    };

    reader.readAsText(file);
    // Flush so same file can trigger change
    e.target.value = "";
  };

  const handleApplyImport = (isMerge: boolean) => {
    if (!pendingParsedStocks) return;

    if (isMerge) {
      setStocks((prev) => {
        const mergedList = [...prev];
        pendingParsedStocks.forEach((newSt) => {
          const matchIndex = mergedList.findIndex(existing => existing.ticker.toUpperCase() === newSt.ticker.toUpperCase());
          if (matchIndex > -1) {
            mergedList[matchIndex] = newSt; // update values for matching ticker row
          } else {
            mergedList.push(newSt); // insert new ticker row
          }
        });
        return mergedList;
      });
      setCsvStatus({ type: "success", message: `Merged ${pendingParsedStocks.length} sandbox items with active portfolio!` });
    } else {
      setStocks(pendingParsedStocks);
      setCsvStatus({ type: "success", message: `Overwrote sandbox with ${pendingParsedStocks.length} backup records.` });
    }

    setShowImportDialog(false);
    setPendingParsedStocks(null);
    setTimeout(() => setCsvStatus({ type: null, message: "" }), 5000);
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
  const handleAddStock = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");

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
    const existingIdx = stocks.findIndex(s => s.ticker.toUpperCase() === uppercaseTicker);

    const newStock: SandboxStock = {
      id: existingIdx > -1 ? stocks[existingIdx].id : `sb-custom-${Date.now()}`,
      name: nameInput ? nameInput : `${uppercaseTicker} Inc.`,
      ticker: uppercaseTicker,
      currentQuantity: finalQty.toString(),
      currentAveragePrice: finalAvg.toFixed(2)
    };

    setStocks((prev) => {
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = newStock;
        return updated;
      }
      return [newStock, ...prev];
    });

    // Reset fields
    setTickerInput("");
    setNameInput("");
    setIsNameTouched(false);
    setCurrentQty("");
    setCurrentAvg("");
    setAdditionalQty("");
    setNewBuyPrice("");
  };

  const handleDeleteStock = (id: string) => {
    setStocks((prev) => prev.filter((s) => s.id !== id));
  };

  const handleResetSandbox = () => {
    if (window.confirm("Are you sure you want to restore the default sandbox stocks?")) {
      setStocks(INITIAL_SANDBOX_STOCKS);
    }
  };



  const topInvestedStocks = [...aggregate.stocks]
    .sort((a, b) => b.invested - a.invested)
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-8">
      {/* Portfolio Sandbox Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-zinc-200/50 dark:border-zinc-800/40 pb-5 gap-6">
        <div className="flex-1">
          <h2 className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <LayoutGrid className="text-indigo-500" />
            Portfolio Sandbox
          </h2>
          <p className="text-xs font-medium text-zinc-500 mt-1">Manage, simulate, and track multiple stocks at once.</p>
        </div>

        {/* Allocation Chart */}
        {aggregate.stocks.length > 0 && aggregate.totalInvested > 0 && (
          <div 
            className="w-full md:w-32 h-20 md:h-20 shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => setShowChartModal(true)}
            title="Click to enlarge chart"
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
                <Tooltip 
                  formatter={(value: number) => formatCurrency(value)}
                  contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px', fontSize: '10px', color: '#e4e4e7', fontWeight: 'bold' }}
                  itemStyle={{ color: '#e4e4e7' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-3 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/50 dark:border-zinc-800 p-2 rounded-xl">
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400 dark:bg-zinc-600'}`}></div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                Live Prices
              </span>
            </div>
            
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                autoRefresh ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
              role="switch"
              aria-checked={autoRefresh}
            >
              <span className="sr-only">Use setting</span>
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  autoRefresh ? 'translate-x-2' : '-translate-x-2'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Portfolio Aggrometer Overview cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-gradient-to-br from-indigo-500/10 to-indigo-500/[0.02] dark:from-indigo-950/20 dark:to-indigo-950/[0.02] border border-indigo-500/20 dark:border-indigo-500/10 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
              <PortfolioIcon />
              Total Active Items
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full">
              Sandbox Live
            </span>
          </div>
          <div className="mt-4">
            <span className="text-2xl lg:text-3xl font-extrabold tracking-tight text-indigo-700 dark:text-indigo-300 truncate block text-ellipsis">
              {aggregate.activeStockCount}
            </span>
            <p className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold mt-1 leading-normal">
              Simultaneous stock sandboxes currently managed and evaluated.
            </p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/[0.02] dark:from-emerald-950/20 dark:to-emerald-950/[0.02] border border-emerald-500/20 dark:border-emerald-500/10 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Wallet size={12} className="text-emerald-500" />
              Real Capital Deployed
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full">
              Whole Shares
            </span>
          </div>
          <div className="mt-4" title={formatCurrency(aggregate.totalInvested)}>
            <span className="text-2xl lg:text-3xl font-extrabold tracking-tight font-mono text-emerald-650 dark:text-emerald-400 truncate block text-ellipsis">
              {formatCurrency(aggregate.totalInvested)}
            </span>
            <p className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold mt-1 leading-normal">
              Total capital invested in your active sandbox items.
            </p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-violet-500/10 to-violet-500/[0.02] dark:from-violet-950/20 dark:to-violet-950/[0.02] border border-violet-500/20 dark:border-violet-500/10 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-violet-600 dark:text-violet-400 flex items-center gap-1">
              <TrendingUp size={12} className="text-violet-500" />
              Live Net Profit
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-full">
              P & L
            </span>
          </div>
          <div className="mt-4" title={(aggregate.totalNetProfit >= 0 ? "+" : "") + formatCurrency(aggregate.totalNetProfit)}>
            <span className={`text-2xl lg:text-3xl font-extrabold tracking-tight font-mono truncate block text-ellipsis ${aggregate.totalNetProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
              {aggregate.totalNetProfit >= 0 ? "+" : ""}{formatCurrency(aggregate.totalNetProfit)}
            </span>
            <p className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold mt-1 leading-normal">
              Accrued profits based on currently available live prices.
            </p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-sky-500/10 to-sky-500/[0.02] dark:from-sky-950/20 dark:to-sky-950/[0.02] border border-sky-500/20 dark:border-sky-500/10 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400 flex items-center gap-1">
              <Percent size={12} className="text-sky-500" />
              Aggregate Profit (ROI)
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 rounded-full">
              Relative Gain
            </span>
          </div>
          <div className="mt-4" title={aggregate.portfolioROI.toFixed(2) + "%"}>
            <span className="text-2xl lg:text-3xl font-extrabold tracking-tight font-mono text-sky-650 dark:text-sky-400 truncate block text-ellipsis">
              {aggregate.portfolioROI.toFixed(2)}%
            </span>
            <p className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold mt-1 leading-normal">
              Weighted return rate computed across whole portfolio capital investments.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Column containing Add Stock Form and Backup / Sync */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Form Card */}
          <div className="bg-white dark:bg-zinc-950/20 border border-zinc-200/50 dark:border-zinc-800/60 p-6 rounded-3xl shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h2 className="text-xs font-black uppercase tracking-widest text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
                <Plus size={15} className="text-emerald-500" />
                Add Stock Sandbox
              </h2>
              <button
                onClick={handleResetSandbox}
                className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 transition-all cursor-pointer"
                title="Re-populate presets"
              >
                Restore Defaults
              </button>
            </div>

          <form onSubmit={handleAddStock} className="flex flex-col gap-4">
            {addError && (
              <div className="p-3 text-2xs text-red-650 bg-red-500/5 border border-red-500/11 rounded-xl font-bold leading-normal">
                {addError}
              </div>
            )}

            {hasMainInputs && (
              <div className="p-3 bg-indigo-500/[0.03] dark:bg-indigo-950/20 border border-indigo-500/15 dark:border-indigo-500/10 rounded-2xl flex flex-col gap-1.5 animate-pulse-slow">
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                  <Briefcase size={12} className="text-indigo-500" />
                  Calculator Inputs Found!
                </span>
                <p className="text-[10px] text-zinc-450 dark:text-zinc-500 font-semibold leading-relaxed">
                  Your standard calculator tabs currently have live quantity / prices. Would you like to import them here?
                </p>
                <button
                  type="button"
                  onClick={handleFetchFromMain}
                  className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-[10px] uppercase font-extrabold tracking-wider rounded-xl transition-all cursor-pointer text-center"
                >
                  📥 Load Active Live Values
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block mb-1">
                  Ticker Code *
                </label>
                <input
                  type="text"
                  placeholder="e.g. SBIN"
                  value={tickerInput}
                  onChange={(e) => {
                    setTickerInput(e.target.value);
                    if (e.target.value.trim() === "") {
                       setNameInput("");
                       setIsNameTouched(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all duration-200"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. SBI India"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    setIsNameTouched(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all duration-200"
                />
              </div>
            </div>

            {/* Hold quantity & dynamic average */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block mb-1">
                  Current Holdings Qty
                </label>
                <input
                  type="number"
                  placeholder="e.g. 50"
                  value={currentQty}
                  onChange={(e) => setCurrentQty(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-emerald-500 transition-all font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block mb-1">
                  Average Price (₹)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 800"
                  value={currentAvg}
                  onChange={(e) => setCurrentAvg(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-emerald-500 transition-all font-mono"
                />
              </div>
            </div>

            {/* Buying price & additional qty */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block mb-1">
                  Additional Qty To Buy
                </label>
                <input
                  type="number"
                  placeholder="e.g. 20"
                  value={additionalQty}
                  onChange={(e) => setAdditionalQty(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-emerald-500 transition-all font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 block mb-1">
                  New Buying Price (₹)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 700"
                  value={newBuyPrice}
                  onChange={(e) => setNewBuyPrice(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 outline-none focus:border-emerald-500 transition-all font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-2 w-full flex items-center justify-center gap-1.5 py-3 px-4 text-xs font-extrabold uppercase tracking-widest text-white bg-emerald-600 dark:bg-emerald-500 hover:bg-emerald-700 dark:hover:bg-emerald-600 rounded-xl transition-all duration-200 shadow-md shadow-emerald-550/10 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Add to Portfolio</span>
            </button>
          </form>

          {/* Quick presets helper */}
          {topInvestedStocks.length > 0 && (
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-850">
              <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 block mb-2">
                Or quick-edit from your top holdings:
              </span>
              <div className="flex flex-wrap gap-2">
                {topInvestedStocks.map(stock => (
                  <button
                    key={stock.id}
                    onClick={() => handleEditStock(stock)}
                    className="flex-auto py-1.5 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-emerald-500/40 text-[10px] font-extrabold rounded-lg text-zinc-650 dark:text-zinc-400 transition-colors cursor-pointer truncate"
                  >
                    + {stock.ticker}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* CSV Sync Backup Module */}
          <div className="bg-white dark:bg-zinc-950/20 border border-zinc-200/50 dark:border-zinc-800/60 p-6 rounded-3xl shadow-xs flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-3">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
                <FileSpreadsheet size={15} className="text-emerald-500" />
                Data Transfer & Backups
              </h3>
              <span className="text-[9px] font-bold uppercase py-0.5 px-1.5 rounded-md bg-zinc-100 dark:bg-zinc-900 text-zinc-500">
                CSV Tool
              </span>
            </div>

            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 font-semibold leading-relaxed">
              Export your sandbox stocks to a CSV backup file, import a saved backup, or simply upload a screenshot of your portfolio to extract holdings.
            </p>

            {csvStatus.message && (
              <div 
                className={`p-3 rounded-xl border text-[11px] font-medium leading-normal flex items-start gap-2 ${
                  csvStatus.type === "success" 
                    ? "bg-emerald-500/5 border-emerald-500/15 text-emerald-600 dark:text-emerald-400" 
                    : "bg-red-500/5 border-red-500/15 text-red-650 dark:text-red-400"
                }`}
              >
                {csvStatus.type === "success" ? (
                  <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertOctagon size={14} className="shrink-0 mt-0.5" />
                )}
                <span>{csvStatus.message}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 mt-1">
              {/* Export Trigger */}
              <button
                onClick={handleExportCSV}
                className="flex items-center justify-center gap-1.5 py-3 px-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-850 text-zinc-750 dark:text-zinc-200 text-xs font-extrabold uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-zinc-200/40 dark:border-zinc-800/60"
                title="Download current sandbox stocks as CSV file"
              >
                <FolderDown size={14} className="text-emerald-500" />
                <span>Export CSV</span>
              </button>

              {/* Import Trigger */}
              <label className="flex items-center justify-center gap-1.5 py-3 px-3 bg-zinc-900 hover:bg-zinc-950 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white dark:text-white text-xs font-extrabold uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-zinc-800 dark:border-emerald-550/20 shadow-sm">
                <FolderUp size={14} />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleImportCSV}
                  className="hidden"
                />
              </label>
            </div>

            {/* Scan Image Trigger */}
            <div className="w-full">
              <label className={`flex items-center justify-center gap-1.5 py-3 px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/40 dark:hover:bg-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold uppercase tracking-wider rounded-xl transition-all border border-indigo-200/50 dark:border-indigo-700/50 cursor-pointer text-center ${isScanning ? 'opacity-60 cursor-wait' : ''}`}>
                {isScanning ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                <span>{isScanning ? "Scanning Screenshot..." : "Scan Screenshot Backup"}</span>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRefImage}
                  onChange={handleImageUpload}
                  className="hidden"
                  disabled={isScanning}
                />
              </label>
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-950/40 rounded-xl p-3 border border-zinc-150/60 dark:border-zinc-900/40">
              <span className="text-[10px] font-extrabold text-zinc-550 dark:text-zinc-400 uppercase tracking-widest block mb-1">
                Supported Fields Format:
              </span>
              <span className="font-mono text-[9px] text-zinc-400 dark:text-zinc-500 block leading-tight">
                Ticker, Company Name, Quantity, Avg Price
              </span>
            </div>
          </div>
        </div>

        {/* Live Active Sandboxes Grid */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-zinc-950/20 border border-zinc-200/50 dark:border-zinc-800/60 p-4 rounded-2xl shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <Briefcase size={14} className="text-indigo-500" /> Active Portfolio ({stocks.length})
            </h2>
            
            {stocks.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest flex items-center gap-1">
                  <ArrowUpDown size={12} /> Sort By:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] font-bold rounded-lg px-2 py-1 outline-none focus:border-indigo-500/50 cursor-pointer"
                >
                  <option value="none">Default</option>
                  <option value="name">Name</option>
                  <option value="investment">Investment</option>
                  <option value="shares">Shares</option>
                  <option value="profit_loss">Profit/Loss</option>
                </select>
                
                <button
                  type="button"
                  onClick={() => setSortOrder(prev => prev === "asc" ? "desc" : "asc")}
                  disabled={sortBy === "none"}
                  className={`p-1 rounded-lg border transition-all ${
                    sortBy === "none" 
                      ? "bg-zinc-100 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed" 
                      : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer shadow-sm"
                  }`}
                  title={sortOrder === "asc" ? "Ascending" : "Descending"}
                >
                  {sortOrder === "asc" ? <SortAsc size={14} /> : <SortDesc size={14} />}
                </button>
              </div>
            )}
          </div>

          {stocks.length === 0 ? (
            <div className="bg-zinc-50 dark:bg-zinc-900/40 border border-dashed border-zinc-250 dark:border-zinc-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
              <div className="p-4 bg-zinc-100 dark:bg-zinc-800 rounded-full text-zinc-400 mb-3">
                <LayoutGrid size={32} />
              </div>
              <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                Sandbox Empty
              </h3>
              <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-sm mt-1 mb-5 font-semibold">
                Tap "Restore Defaults" or insert a custom stock ticket schema above to start modeling your sandbox parameters.
              </p>
              <button
                onClick={() => setStocks(INITIAL_SANDBOX_STOCKS)}
                className="px-5 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-550/5 hover:bg-emerald-555/10 rounded-xl border border-emerald-500/20 transition-all cursor-pointer"
              >
                Restore Demo Stocks
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {sortedStocks.map((item) => (
                <AnimatedStockCard 
                  key={item.id} 
                  item={item} 
                  livePrice={livePrices[item.ticker]} 
                  handleDeleteStock={handleDeleteStock}
                  handleEditStock={handleEditStock}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {showImportDialog && pendingParsedStocks && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-3xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-5">
            <div>
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                <FileSpreadsheet size={24} />
              </div>
              <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 uppercase tracking-wide">
                Confirm CSV Stock Import
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-semibold mt-1 leading-relaxed">
                We compiled <span className="text-emerald-500 font-extrabold">{pendingParsedStocks.length}</span> stock entries from your backup file. How would you like to load them?
              </p>
            </div>

            {/* List preview of items to be loaded */}
            <div className="bg-zinc-50 dark:bg-zinc-950/55 rounded-2xl p-3 border border-zinc-150/60 dark:border-zinc-850 max-h-40 overflow-y-auto flex flex-col gap-1.5">
              <span className="text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 tracking-widest block mb-1 font-sans">
                Parsed backup entries preview:
              </span>
              {pendingParsedStocks.slice(0, 4).map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-2xs font-mono py-1 border-b border-dashed border-zinc-200/40 dark:border-zinc-805/40 last:border-0 text-zinc-750 dark:text-zinc-350">
                  <span className="font-extrabold text-zinc-800 dark:text-zinc-200">{item.ticker}</span>
                  <span>{item.currentQuantity} shares @ ₹{item.currentAveragePrice}</span>
                </div>
              ))}
              {pendingParsedStocks.length > 4 && (
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-semibold italic text-center block pt-1">
                  + {pendingParsedStocks.length - 4} more items...
                </span>
              )}
            </div>

            {/* Prompt actions */}
            <div className="flex flex-col gap-2 mt-2">
              <button
                onClick={() => handleApplyImport(true)}
                className="w-full py-3 px-4 bg-emerald-650 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-center"
              >
                Merge (Add & Update Existing)
              </button>
              
              <button
                onClick={() => handleApplyImport(false)}
                className="w-full py-3 px-4 bg-zinc-900 hover:bg-zinc-950 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-white text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all cursor-pointer text-center"
              >
                Overwrite Sandbox (Replace All)
              </button>

              <button
                onClick={() => {
                  setShowImportDialog(false);
                  setPendingParsedStocks(null);
                }}
                className="w-full py-2 px-4 hover:bg-zinc-100 dark:hover:bg-zinc-850 text-zinc-450 dark:text-zinc-400 text-2xs font-bold uppercase tracking-widest rounded-xl transition-all cursor-pointer text-center"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Enlarged Chart Modal */}
      {showChartModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm sm:p-6">
          <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl animate-in fade-in zoom-in-95 relative flex flex-col items-center">
            <button
              onClick={() => setShowChartModal(false)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100 uppercase tracking-widest flex items-center gap-2 mb-6 w-full text-left">
              <PieChartIcon size={16} className="text-indigo-500" />
              Portfolio Allocation
            </h3>
            
            <div className="w-full h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={aggregate.stocks.filter(s => s.invested > 0).map(s => ({ name: s.ticker, value: s.invested }))}
                    innerRadius="45%"
                    outerRadius="70%"
                    paddingAngle={2}
                    dataKey="value"
                    labelLine={false}
                    label={({ cx, cy, midAngle, innerRadius, outerRadius, percent, index, name }) => {
                      if (percent < 0.04) return null;
                      const RADIAN = Math.PI / 180;
                      const radius = outerRadius + 20;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (
                        <text
                          x={x}
                          y={y}
                          className="fill-zinc-600 dark:fill-zinc-400 text-[11px] font-bold"
                          textAnchor={x > cx ? 'start' : 'end'}
                          dominantBaseline="central"
                        >
                          {`${name} ${(percent * 100).toFixed(1)}%`}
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
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px', fontSize: '12px', color: '#e4e4e7', fontWeight: 'bold' }}
                    itemStyle={{ color: '#e4e4e7' }}
                  />
                  <Legend 
                    layout="horizontal" 
                    verticalAlign="bottom" 
                    align="center"
                    wrapperStyle={{ fontSize: '11px', fontWeight: 'bold', paddingTop: '20px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="w-full mt-4 flex justify-between items-center bg-zinc-50 dark:bg-zinc-950 px-5 py-3 rounded-2xl border border-zinc-100 dark:border-zinc-800/80">
                <span className="text-xs uppercase tracking-widest font-bold text-zinc-500">Total Invested</span>
                <span className="text-lg font-black text-zinc-900 dark:text-zinc-100">{formatCurrency(aggregate.totalInvested)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const AnimatedStockCard = ({ item, livePrice, handleDeleteStock, handleEditStock }: { key?: string | number, item: any, livePrice?: number, handleDeleteStock: (id: string) => void, handleEditStock: (item: any) => void }) => {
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
  const avgPrice = item.p_c || 0;
  const totalInvested = qty * avgPrice;
  
  let netProfit: number | undefined = undefined;
  if (livePrice !== undefined && avgPrice > 0) {
    netProfit = (livePrice - avgPrice) * qty;
  }

  let baseClass = "bg-white dark:bg-zinc-950/40 hover:border-zinc-300 dark:hover:border-zinc-800";
  let borderClass = "border-zinc-200/60 dark:border-zinc-850";
  
  if (flashColor === "up") {
    baseClass = "bg-emerald-100/60 dark:bg-emerald-900/40 duration-75";
    borderClass = "border-emerald-400 dark:border-emerald-500 text-emerald-900 dark:text-emerald-100";
  } else if (flashColor === "down") {
    baseClass = "bg-rose-100/60 dark:bg-rose-900/40 duration-75";
    borderClass = "border-rose-400 dark:border-rose-500 text-rose-900 dark:text-rose-100";
  } else if (netProfit !== undefined) {
    if (netProfit >= 0) {
      baseClass = "bg-emerald-500/5 dark:bg-emerald-500/10 hover:border-emerald-500/40";
      borderClass = "border-emerald-500/30 dark:border-emerald-500/30";
    } else {
      baseClass = "bg-rose-500/5 dark:bg-rose-500/10 hover:border-rose-500/40";
      borderClass = "border-rose-500/30 dark:border-rose-500/30";
    }
  }

  return (
    <div className={`group ${baseClass} ${borderClass} border p-5 rounded-3xl shadow-xs hover:shadow-md transition-all duration-500 flex flex-col relative overflow-hidden`}>
      <div className="flex items-start justify-between gap-2 mb-4 text-zinc-900 dark:text-zinc-100">
        <div>
          <span className="font-mono font-black text-xl tracking-tight block">
            {item.ticker}
          </span>
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate max-w-[150px] mt-0.5">
            {item.name || "Custom Symbol"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => handleEditStock(item)}
            className="p-2 rounded-xl text-zinc-400 hover:text-emerald-500 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
            title="Edit / Add more shares"
          >
            <ArrowUpRight size={16} />
          </button>
          <button
            onClick={() => handleDeleteStock(item.id)}
            className="p-2 rounded-xl text-zinc-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
            title="Remove Stock from Sandbox"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {/* Holdings & Average Price */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col">
            <span className="text-zinc-400 uppercase font-extrabold tracking-widest text-[10px] mb-1">Holdings</span>
            <span className="font-mono text-sm font-bold text-zinc-800 dark:text-zinc-200">
              {qty.toFixed(0)} <span className="text-[10px] opacity-70">shs</span>
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-zinc-400 uppercase font-extrabold tracking-widest text-[10px] mb-1">Avg Price</span>
            <span className="font-mono text-sm font-bold text-zinc-800 dark:text-zinc-200">
              {formatCurrency(avgPrice)}
            </span>
          </div>
        </div>

        {/* Total Invested */}
        <div className="flex flex-col mt-1">
          <span className="text-zinc-400 uppercase font-extrabold tracking-widest text-[10px] mb-1">Total Invested</span>
          <span className="font-mono text-[15px] font-black text-zinc-800 dark:text-zinc-200">
            {formatCurrency(totalInvested)}
          </span>
        </div>
        
        {/* Live Tracking */}
        {livePrice && netProfit !== undefined && (
          <div className="pt-3 border-t border-zinc-200/50 dark:border-zinc-800/60 mt-1 grid grid-cols-2 gap-3">
            <div className="flex flex-col">
              <span className="text-zinc-400 uppercase font-extrabold tracking-widest text-[10px] mb-1">Live Price</span>
              <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400 transition-colors duration-300">
                {formatCurrency(livePrice)}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-zinc-400 uppercase font-extrabold tracking-widest text-[10px] mb-1">Total P/L</span>
              <span className={`font-mono text-sm font-bold ${netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                {netProfit >= 0 ? "+" : ""}{formatCurrency(netProfit)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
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
