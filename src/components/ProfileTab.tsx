import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  User, 
  Mail, 
  Coins, 
  CheckCircle, 
  Save, 
  AlertCircle, 
  X, 
  UserRound, 
  LogOut,
  FileSpreadsheet,
  FolderDown,
  FolderUp,
  ImagePlus,
  Loader2,
  CheckCircle2,
  AlertOctagon,
  Camera,
  RotateCcw
} from "lucide-react";
import { doc, getDoc, setDoc, serverTimestamp, collection, query, onSnapshot, writeBatch } from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { SandboxStock } from "../types";

interface UserProfileData {
  fullName: string;
  preferredCurrency: string;
  photoURL?: string;
  updatedAt?: any;
}

interface ProfileTabProps {
  onClose?: () => void;
}

export default function ProfileTab({ onClose }: ProfileTabProps) {
  const { user, signOut } = useAuth();
  
  const [profile, setProfile] = useState<UserProfileData>({
    fullName: "",
    preferredCurrency: "INR",
    photoURL: "",
  });

  const [stocks, setStocks] = useState<SandboxStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Backup & Import States
  const [csvStatus, setCsvStatus] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });
  const [pendingParsedStocks, setPendingParsedStocks] = useState<SandboxStock[] | null>(null);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRefImage = useRef<HTMLInputElement>(null);
  const fileInputRefProfile = useRef<HTMLInputElement>(null);

  // Load profile from Firestore
  useEffect(() => {
    if (!user) return;

    const fetchProfile = async () => {
      try {
        const docRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile({
            fullName: data.fullName || "",
            preferredCurrency: data.preferredCurrency || "INR",
            photoURL: data.photoURL || "",
          });
        }
      } catch (err: any) {
        console.error("Error fetching profile document:", err);
        setError("Unable to sync profile details from the ledger securely.");
        try {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        } catch (_) {}
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [user]);

  // Sync / Real-time subscribe to Sandbox stocks (for exports and merges)
  useEffect(() => {
    if (!user) return;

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
        setStocks(stocksList);
      },
      (error) => {
        console.error("Error listening to sandbox stocks in Profile:", error);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const handleProfilePicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 500 * 1024) {
      setError("Please select an image smaller than 500 KB to keep profile sync optimal.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = reader.result as string;
      setProfile(prev => ({ ...prev, photoURL: base64Data }));
    };
    reader.onerror = () => {
      setError("Failed to convert image upload to secure ledger state.");
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError(null);
    setSuccess(null);

    // Validation for REQUIRED FIELDS
    if (!profile.fullName.trim()) {
      setError("Full Name is a required field. Please specify your identity.");
      return;
    }

    if (!profile.preferredCurrency) {
      setError("Preferred Currency is a required field. Please pick currency symbol.");
      return;
    }

    setSaving(true);
    try {
      const docRef = doc(db, "users", user.uid);
      await setDoc(
        docRef,
        {
          uid: user.uid,
          fullName: profile.fullName.trim(),
          preferredCurrency: profile.preferredCurrency,
          photoURL: profile.photoURL || "",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSuccess("Your identity & ledger preferences updated successfully!");
    } catch (err: any) {
      console.error("Error saving profile details:", err);
      setError("Failed to persist updated profile parameters.");
      try {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      } catch (_) {}
    } finally {
      setSaving(false);
    }
  };

  // Export Sandbox to CSV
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
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setCsvStatus({ type: "success", message: "Portfolio exported to CSV successfully!" });
      setTimeout(() => setCsvStatus({ type: null, message: "" }), 4000);
    } catch (err: any) {
      setCsvStatus({ type: "error", message: `Export failed: ${err.message}` });
    }
  };

  // Import from CSV helper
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
          if (columns.length < 4) continue;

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
    e.target.value = "";
  };

  // Screenshot Upload parsing with Gemini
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
            const errBody = await res.json().catch(() => ({}));
            const errMsg = errBody.details || errBody.error || "Failed to process screenshot";
            if (errMsg.toLowerCase().includes("api key expired") || errMsg.toLowerCase().includes("api_key_invalid")) {
              setCsvStatus({ 
                type: "error", 
                message: "Your Gemini API Key has expired. Please renew or replace your API Key in your environment variables." 
              });
            } else {
              setCsvStatus({ type: "error", message: `API Error: ${errMsg}` });
            }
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

  // Apply imports
  const handleApplyImport = async (isMerge: boolean) => {
    if (!pendingParsedStocks || !user) return;

    try {
      const batch = writeBatch(db);

      if (isMerge) {
        const mergedList = [...stocks];
        pendingParsedStocks.forEach((newSt) => {
          const matchIndex = mergedList.findIndex(existing => existing.ticker.toUpperCase() === newSt.ticker.toUpperCase());
          if (matchIndex > -1) {
            mergedList[matchIndex] = {
              ...mergedList[matchIndex],
              currentQuantity: newSt.currentQuantity,
              currentAveragePrice: newSt.currentAveragePrice,
              name: newSt.name || mergedList[matchIndex].name
            };
          } else {
            mergedList.push(newSt);
          }
        });

        mergedList.forEach((item) => {
          const docRef = doc(db, "users", user.uid, "sandboxStocks", item.id);
          const isCreate = !stocks.some(s => s.id === item.id);
          batch.set(docRef, {
            id: item.id,
            name: item.name,
            ticker: item.ticker,
            currentQuantity: item.currentQuantity,
            currentAveragePrice: item.currentAveragePrice,
            ownerId: user.uid,
            createdAt: isCreate ? serverTimestamp() : (item.createdAt || serverTimestamp()),
            updatedAt: serverTimestamp()
          });
        });

        await batch.commit();
        setCsvStatus({ type: "success", message: `Merged ${pendingParsedStocks.length} backup items with live sandbox portfolio!` });
      } else {
        // Overwrite
        stocks.forEach((s) => {
          const oldRef = doc(db, "users", user.uid, "sandboxStocks", s.id);
          batch.delete(oldRef);
        });

        pendingParsedStocks.forEach((newSt) => {
          const docRef = doc(db, "users", user.uid, "sandboxStocks", newSt.id);
          batch.set(docRef, {
            id: newSt.id,
            name: newSt.name,
            ticker: newSt.ticker,
            currentQuantity: newSt.currentQuantity,
            currentAveragePrice: newSt.currentAveragePrice,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        });

        await batch.commit();
        setCsvStatus({ type: "success", message: `Replaced sandbox with ${pendingParsedStocks.length} backup records.` });
      }
    } catch (err: any) {
      console.error("CSV Import Firestore Fail:", err);
      setCsvStatus({ type: "error", message: "Failed to persist imported stocks." });
    }

    setShowImportDialog(false);
    setPendingParsedStocks(null);
    setTimeout(() => setCsvStatus({ type: null, message: "" }), 5000);
  };

  const handleResetSandbox = async () => {
    if (!user) return;
    
    setError(null);
    setSuccess(null);
    
    const path = `users/${user.uid}/sandboxStocks`;
    try {
        const batch = writeBatch(db);
        stocks.forEach((s) => {
          batch.delete(doc(db, "users", user.uid, "sandboxStocks", s.id));
        });

        const initialList = [
          {
            id: "sb-1",
            name: "Tata Motors Ltd.",
            ticker: "TATAMOTORS",
            currentQuantity: "45",
            currentAveragePrice: "980",
          }
        ];

        initialList.forEach((stock) => {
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
        setSuccess("Sandbox holdings reset to default demoware successfully!");
        setCsvStatus({ type: "success", message: "Sandbox holdings reset to default demoware successfully!" });
        setTimeout(() => setCsvStatus({ type: null, message: "" }), 5000);
      } catch (err: any) {
        console.error("Reset sandbox fail from profile:", err);
        setError("Failed to reset sandbox stocks.");
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch (e) {}
      }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
        <div className="w-8 h-8 rounded-full border-[3px] border-indigo-600/20 border-t-indigo-600 dark:border-indigo-400/20 dark:border-t-indigo-400 animate-spin" />
        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mt-3">
          Synchronizing Security Ledger...
        </span>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col h-full bg-zinc-50 dark:bg-zinc-950 overflow-y-auto custom-scrollbar relative">
      {/* Tab Header */}
      <div className="flex items-center justify-between border-b border-zinc-200/60 dark:border-zinc-800/60 px-6 py-5 sticky top-0 bg-zinc-50/85 dark:bg-zinc-950/85 backdrop-blur-md z-10 select-none">
        <div className="flex items-center gap-2.5">
          <UserRound className="text-indigo-650 dark:text-indigo-400 w-5 h-5 animate-pulse" />
          <div>
            <h2 className="text-[13px] md:text-sm font-black uppercase tracking-wider text-zinc-900 dark:text-zinc-100 leading-none">
              Security & Profile
            </h2>
            <p className="text-[9px] font-bold text-zinc-400 dark:text-zinc-500 mt-1 uppercase tracking-wider">
              Manage identity, default settings & backups
            </p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-zinc-200/60 dark:hover:bg-zinc-900/60 transition-colors text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            title="Close Panel"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="p-6 md:p-8 space-y-6 flex-grow pb-16">
        {/* Customized Man Vector SVG Profile Avatar Hero with Image Upload Option */}
        <div className="flex flex-col items-center justify-center p-6 bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 shadow-md rounded-2xl relative">
          <div className="mb-4 relative group cursor-pointer" onClick={() => fileInputRefProfile.current?.click()} title="Click to upload custom profile picture">
            {profile.photoURL ? (
              <img 
                src={profile.photoURL} 
                alt="Profile Avatar" 
                className="w-20 h-20 rounded-full object-cover shadow-inner border-[3px] border-indigo-500/30 group-hover:border-indigo-500 transition-colors"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-20 h-20 shadow-inner drop-shadow-sm shrink-0 rounded-full border border-zinc-150 dark:border-zinc-800 overflow-hidden relative">
                <svg className="w-full h-full" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id="avatarGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4f46e5" />
                      <stop offset="100%" stopColor="#10b981" />
                    </linearGradient>
                  </defs>
                  {/* Circle Background */}
                  <circle cx="32" cy="32" r="32" fill="url(#avatarGrad)" />
                  {/* Shirt/Shoulders */}
                  <path d="M14 54 C 18 44, 46 44, 50 54 L 50 64 L 14 64 Z" fill="#1e1b4b" />
                  {/* Face Outline */}
                  <path d="M32 42 C 25.5 42, 23 37, 23 30 C 23 23, 25.5 18, 32 18 C 38.5 18, 41 23, 41 30 C 41 37, 38.5 42, 32 42 Z" fill="#fed7aa" />
                  {/* Ear Left */}
                  <circle cx="22" cy="30" r="3" fill="#fdba74" />
                  {/* Ear Right */}
                  <circle cx="42" cy="30" r="3" fill="#fdba74" />
                  {/* Hair Styling */}
                  <path d="M22 24 C 22 15, 42 15, 42 24 C 43 21, 41 16, 32 15 C 23 16, 21 21, 22 24 Z" fill="#0f172a" />
                  <path d="M22 23 C 24 19, 30 18, 32 21 C 34 18, 40 19, 42 23 Z" fill="#1e293b" />
                  {/* Eyes */}
                  <circle cx="28" cy="28" r="1.5" fill="#1e1b4b" />
                  <circle cx="36" cy="28" r="1.5" fill="#1e1b4b" />
                  {/* Friendly smile */}
                  <path d="M28 34 Q32 37 36 34" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
            )}
            
            {/* Cam upload icon overlay indicator */}
            <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera size={20} className="text-white shrink-0" />
            </div>

            <input 
              type="file" 
              accept="image/*" 
              ref={fileInputRefProfile} 
              onChange={handleProfilePicUpload} 
              className="hidden" 
            />
          </div>

          {profile.photoURL ? (
            <button
              onClick={() => setProfile(prev => ({ ...prev, photoURL: "" }))}
              className="text-[9px] font-black text-rose-500 hover:text-rose-600 dark:text-rose-450 dark:hover:text-rose-400 transition-colors uppercase tracking-widest mb-2 cursor-pointer"
            >
              Reset to Vector Avatar
            </button>
          ) : (
            <span className="text-[9px] font-black text-indigo-505 dark:text-indigo-400 hover:underline mb-2 uppercase tracking-wider cursor-pointer" onClick={() => fileInputRefProfile.current?.click()}>
              Upload Photo
            </span>
          )}

          <h3 className="text-sm font-black text-zinc-950 dark:text-zinc-50 tracking-tight leading-none text-center">
            {profile.fullName.trim() || "Active Ledger Agent"}
          </h3>
          <p className="text-[10px] text-zinc-500 dark:text-zinc-450 font-medium font-mono text-center mt-2 select-all selection:bg-indigo-500/20">
            {user?.email}
          </p>
        </div>

        {/* Profile Details Section */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 shadow-md rounded-2xl p-5 md:p-6">
          <h3 className="text-xs font-black uppercase tracking-wider dark:text-zinc-200 mb-4 flex items-center gap-1.5">
            <span className="w-1.5 h-3 bg-emerald-500 rounded-full" />
            Ledger Identity Settings
          </h3>

          {/* Error Alert */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mb-5 overflow-hidden"
              >
                <div className="p-3 bg-red-500/10 dark:bg-red-500/15 border border-red-500/20 rounded-xl flex items-start gap-2 text-[10px] font-semibold text-red-600 dark:text-red-400 leading-snug">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Success Alert */}
          <AnimatePresence mode="wait">
            {success && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mb-5 overflow-hidden"
              >
                <div className="p-3 bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 rounded-xl flex items-start gap-2 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 leading-snug">
                  <CheckCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSave} className="space-y-4">
            {/* REQUIRED FIELD: Full Name */}
            <div>
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 ml-0.5">
                Full Name <span className="text-red-500" title="Required">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
                  <User size={14} />
                </span>
                <input
                  type="text"
                  required
                  disabled={saving}
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  placeholder="e.g. Johnathan Doe"
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-zinc-450 dark:placeholder-zinc-600"
                />
              </div>
            </div>

            {/* REQUIRED FIELD: Preferred Currency */}
            <div>
              <label className="block text-[9px] font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 ml-0.5">
                Default Currency <span className="text-red-500" title="Required">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
                  <Coins size={14} />
                </span>
                <select
                  required
                  disabled={saving}
                  value={profile.preferredCurrency}
                  onChange={(e) => setProfile({ ...profile, preferredCurrency: e.target.value })}
                  className="w-full pl-9 pr-10 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all appearance-none cursor-pointer"
                >
                  <option value="INR">INR (₹) - Indian Rupee</option>
                  <option value="USD">USD ($) - United States Dollar</option>
                  <option value="EUR">EUR (€) - Euro</option>
                  <option value="GBP">GBP (£) - British Pound Sterling</option>
                  <option value="JPY">JPY (¥) - Japanese Yen</option>
                  <option value="AUD">AUD (A$) - Australian Dollar</option>
                  <option value="CAD">CAD (C$) - Canadian Dollar</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400">
                  <svg className="fill-current h-4.5 w-4.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
                  </svg>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full mt-2 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-900 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-black transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <span className="w-4 h-4 rounded-full border-[2.2px] border-white/20 border-t-white dark:border-zinc-950/20 dark:border-t-zinc-950 animate-spin" />
              ) : (
                <>
                  <Save size={14} />
                  <span>Save Ledger Profile</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* CSV Sync Backup Module (Consolidated Better Location, keeping main views clean for stocks) */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 shadow-md rounded-2xl p-5 md:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-3">
            <h3 className="text-xs font-black uppercase tracking-wider dark:text-zinc-200 flex items-center gap-1.5">
              <span className="w-1.5 h-3 bg-indigo-500 rounded-full" />
              Sandbox Portfolio Backups
            </h3>
            <span className="text-[9px] font-bold uppercase py-0.5 px-1.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-550 dark:text-zinc-400 font-mono">
              CSV Tool
            </span>
          </div>

          {csvStatus.message && (
            <div 
              className={`p-3 rounded-xl border text-[10px] font-semibold leading-normal flex items-start gap-2 ${
                csvStatus.type === "success" 
                  ? "bg-emerald-500/5 border-emerald-500/15 text-emerald-600 dark:text-emerald-400" 
                  : "bg-red-500/5 border-red-500/15 text-red-650 dark:text-red-400"
              }`}
            >
              {csvStatus.type === "success" ? (
                <CheckCircle2 size={13} className="shrink-0 mt-0.5" />
              ) : (
                <AlertOctagon size={13} className="shrink-0 mt-0.5" />
              )}
              <span>{csvStatus.message}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 mt-1">
            {/* Export Trigger */}
            <button
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-950/80 dark:hover:bg-zinc-900 text-zinc-750 dark:text-zinc-200 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-zinc-200/40 dark:border-zinc-800/40 w-full"
              title="Download current sandbox stocks as CSV file"
            >
              <FolderDown size={14} className="text-indigo-650 dark:text-indigo-400 shrink-0" />
              <span>Export CSV</span>
            </button>

            {/* Import Trigger */}
            <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-zinc-950 hover:bg-zinc-900 dark:bg-indigo-600 dark:hover:bg-indigo-550 text-white text-[11px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-zinc-850 dark:border-indigo-500/20 shadow-sm w-full text-center">
              <FolderUp size={14} className="shrink-0" />
              <span>Import CSV</span>
              <input
                type="file"
                accept=".csv"
                onChange={handleImportCSV}
                className="hidden"
              />
            </label>
          </div>

          {/* Screenshot Backup Upload utilizing Gemini */}
          <div className="w-full">
            <label className={`flex items-center justify-center gap-1.5 py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-450 text-[11px] font-black uppercase tracking-wider rounded-xl transition-all border border-emerald-200/40 dark:border-emerald-500/20 cursor-pointer text-center ${isScanning ? 'opacity-60 cursor-wait' : ''}`}>
              {isScanning ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} className="text-emerald-600" />}
              <span>{isScanning ? "Scanning Screenshot..." : "Scan Photo Backup"}</span>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRefImage}
                onChange={handleImageUpload}
                className="hidden"
                disabled={isScanning}
              />
            </label>
            <p className="text-[9px] text-zinc-400 dark:text-zinc-500 font-medium text-center mt-2 leading-relaxed uppercase tracking-wider">
              Scan a brokerage statement or screenshot to populate instantly.
            </p>
          </div>
        </div>

        {/* Reset Sandbox / System Maintenance Section */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 shadow-md rounded-2xl p-5 md:p-6">
          <h3 className="text-xs font-black uppercase tracking-wider dark:text-zinc-200 mb-3 flex items-center gap-1.5 flex-wrap">
            <span className="w-1.5 h-3 bg-amber-500 rounded-full" />
            Ledger Maintenance
          </h3>
          <p className="text-[10px] text-zinc-500 dark:text-zinc-450 mb-4 leading-relaxed uppercase tracking-wider">
            Revert your sandbox to original default demonstration stocks. This will wipe any customized transactions and holdings.
          </p>
          <button
            onClick={handleResetSandbox}
            className="w-full py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-950/15 dark:hover:bg-amber-950/25 text-amber-750 dark:text-amber-400 text-[11px] font-black border border-amber-200/55 dark:border-amber-900/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            title="Reset sandbox stocks to original system defaults to prevent clutter"
          >
            <RotateCcw size={14} className="text-amber-600 dark:text-amber-400" />
            <span>Restore Default Demoware Stocks</span>
          </button>
        </div>

        {/* Session Management Section */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 shadow-md rounded-2xl p-5 md:p-6">
          <h3 className="text-xs font-black uppercase tracking-wider dark:text-zinc-200 mb-3 flex items-center gap-1.5">
            <span className="w-1.5 h-3 bg-red-500 rounded-full" />
            Session Control
          </h3>
          <p className="text-[10px] text-zinc-500 dark:text-zinc-450 mb-4 leading-relaxed">
            Close your active ledger sessions securely. This will safely log you out of your account on this node.
          </p>
          <button
            onClick={() => {
              if (onClose) onClose();
              signOut();
            }}
            className="w-full py-2.5 rounded-xl bg-red-50 hover:bg-red-100/80 dark:bg-red-950/15 dark:hover:bg-red-950/25 text-red-650 dark:text-red-400 text-[11px] font-black border border-red-200/55 dark:border-red-900/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} strokeWidth={2.4} />
            <span>Terminate Active Session</span>
          </button>
        </div>
      </div>

      {/* Confirmation Dialog inside Drawer overlay */}
      <AnimatePresence>
        {showImportDialog && pendingParsedStocks && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-40 overflow-y-auto">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-5 shadow-2xl flex flex-col gap-4"
            >
              <div>
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                  <FileSpreadsheet size={20} />
                </div>
                <h3 className="text-xs font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 uppercase tracking-wider">
                  Confirm Sandbox Merge
                </h3>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold mt-1 leading-normal">
                  Extracted <span className="text-emerald-500 font-black">{pendingParsedStocks.length}</span> stocks from backup. Pick load mode:
                </p>
              </div>

              {/* List preview of items to be loaded */}
              <div className="bg-zinc-50 dark:bg-zinc-950 p-2.5 rounded-xl border border-zinc-200/40 dark:border-zinc-850 max-h-28 overflow-y-auto flex flex-col gap-1">
                {pendingParsedStocks.slice(0, 3).map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-[9px] font-semibold font-mono py-1 border-b border-dashed border-zinc-200/30 dark:border-zinc-800 last:border-0 text-zinc-600 dark:text-zinc-400">
                    <span className="font-bold text-zinc-900 dark:text-zinc-200">{item.ticker}</span>
                    <span>{item.currentQuantity} shs @ ₹{item.currentAveragePrice}</span>
                  </div>
                ))}
                {pendingParsedStocks.length > 3 && (
                  <span className="text-[9px] text-zinc-400 dark:text-zinc-500 font-bold text-center block pt-1">
                    + {pendingParsedStocks.length - 3} more items...
                  </span>
                )}
              </div>

              {/* Action triggers */}
              <div className="flex flex-col gap-1.5">
                <button
                  onClick={() => handleApplyImport(true)}
                  className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-750 dark:bg-indigo-650 dark:hover:bg-indigo-600 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer text-center"
                >
                  Merge with Active Portfolio
                </button>
                
                <button
                  onClick={() => handleApplyImport(false)}
                  className="w-full py-2 px-3 bg-zinc-950 hover:bg-zinc-900 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer text-center"
                >
                  Overwrite Sandbox (Replace All)
                </button>

                <button
                  onClick={() => {
                    setShowImportDialog(false);
                    setPendingParsedStocks(null);
                  }}
                  className="w-full py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 text-[9px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer text-center"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
