/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Wallet, Target, HelpCircle, Briefcase, RotateCcw, Calculator } from "lucide-react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

import Header from "./components/Header";
import CalculatorTab from "./components/CalculatorTab";
import SandboxTab from "./components/SandboxTab";
import ProfileTab from "./components/ProfileTab";
import AuthGate from "./components/AuthGate";
import { useAuth } from "./context/AuthContext";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { CalculatorInputs } from "./types";

export type Theme = "light" | "dark" | "system";

export default function App() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab ] = useState<"calculator" | "sandbox">("calculator");
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("theme");
      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        return savedTheme as Theme;
      }
      return "system";
    }
    return "system";
  });

  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [dbLoading, setDbLoading] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Inputs state
  const [inputs, setInputs] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("calculator_inputs_guest");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // Ignore
        }
      }
    }
    return {
      currentQuantity: "",
      currentAveragePrice: "",
      newBuyingPrice: "",
      amountToInvest: "",
      targetAveragePrice: "",
      ticker: "",
      name: "",
    };
  });

  // Pull inputs from Firestore on sign-in
  useEffect(() => {
    if (!user) return;

    const fetchInputs = async () => {
      setDbLoading(true);
      try {
        const docRef = doc(db, "users", user.uid, "calculator", "inputs");
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setInputs({
            currentQuantity: data.currentQuantity || "",
            currentAveragePrice: data.currentAveragePrice || "",
            newBuyingPrice: data.newBuyingPrice || "",
            amountToInvest: data.amountToInvest || "",
            targetAveragePrice: data.targetAveragePrice || "",
            ticker: data.ticker || "",
            name: data.name || "",
          });
        }
      } catch (err: any) {
        console.error("Error loading inputs from Firestore:", err);
      } finally {
        setDbLoading(false);
      }
    };

    fetchInputs();
  }, [user]);

  // Debounce inputs changes and save to Firestore (No local storage!)
  useEffect(() => {
    if (!user || dbLoading) return;

    const timeoutId = setTimeout(async () => {
      const path = `users/${user.uid}/calculator/inputs`;
      try {
        const docRef = doc(db, "users", user.uid, "calculator", "inputs");
        await setDoc(docRef, {
          currentQuantity: inputs.currentQuantity || "",
          currentAveragePrice: inputs.currentAveragePrice || "",
          newBuyingPrice: inputs.newBuyingPrice || "",
          amountToInvest: inputs.amountToInvest || "",
          targetAveragePrice: inputs.targetAveragePrice || "",
          ticker: inputs.ticker || "",
          name: inputs.name || "",
          updatedAt: serverTimestamp(),
        });
      } catch (err: any) {
        console.error("Error saving inputs to Firestore:", err);
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch (e) {
          // Ignore
        }
      }
    }, 800);

    return () => clearTimeout(timeoutId);
  }, [inputs, user, dbLoading]);

  // Save inputs to LocalStorage if user is guest (offline sync)
  useEffect(() => {
    if (!user) {
      localStorage.setItem("calculator_inputs_guest", JSON.stringify(inputs));
    }
  }, [inputs, user]);

  // Keep dark mode synced to document helper class
  useEffect(() => {
    const root = window.document.documentElement;
    
    if (theme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      root.classList.remove("light", "dark");
      root.classList.add(systemTheme);
      setIsDarkMode(systemTheme === "dark");
    } else {
      root.classList.remove("light", "dark");
      root.classList.add(theme);
      setIsDarkMode(theme === "dark");
    }
    
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Listen for system theme changes if in system mode
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (theme === "system") {
        const root = window.document.documentElement;
        root.classList.remove("light", "dark");
        const systemTheme = e.matches ? "dark" : "light";
        root.classList.add(systemTheme);
        setIsDarkMode(e.matches);
      }
    };
    
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme]);

  const handleInputChange = (key: string, value: string) => {
    setInputs((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleReset = () => {
    setInputs({
      currentQuantity: "",
      currentAveragePrice: "",
      newBuyingPrice: "",
      amountToInvest: "",
      targetAveragePrice: "",
      ticker: "",
      name: "",
    });
  };

  const hasAnyInputs = Object.values(inputs).some((val) => typeof val === "string" && val.trim() !== "");

  // Cast inputs specifically for each tab component
  const calculatorInputs: CalculatorInputs = {
    currentQuantity: inputs.currentQuantity || "",
    currentAveragePrice: inputs.currentAveragePrice || "",
    newBuyingPrice: inputs.newBuyingPrice || "",
    amountToInvest: inputs.amountToInvest || "",
    targetAveragePrice: inputs.targetAveragePrice || "",
    ticker: inputs.ticker || "",
    name: inputs.name || "",
  };

  if (loading) {
    return (
      <div id="app-loading-splash" className="min-h-screen w-full flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-950 transition-colors duration-300">
        <div className="flex flex-col items-center gap-3">
          <div className="p-1 px-[5px] bg-zinc-950 dark:bg-white rounded-3xl shadow-2xl flex items-center justify-center animate-pulse">
            <img 
              src="/favicon.svg" 
              alt="Alpha Ledger Icon" 
              className="w-14 h-14 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <span className="text-xs font-black tracking-widest text-zinc-400 uppercase mt-2">
            Alpha Ledger Loading...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 transition-colors duration-300">
      <div className="sticky top-0 z-50 w-full bg-zinc-50/80 dark:bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-200/60 dark:border-zinc-800/60">
        <div className="w-full max-w-none px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 mx-auto">
          {/* Global Toolbar Header */}
          <Header
            theme={theme}
            setTheme={setTheme}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onProfileClick={() => setIsProfileOpen(true)}
          />
        </div>
      </div>
      
      <div className="w-full max-w-none px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 mx-auto py-6 flex flex-col min-h-[calc(100vh-64px)]">
        {/* Tab View Canvas with Opacity Animation */}
        <main className="flex-grow">
          {user ? (
            <div className="w-full flex flex-col gap-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="outline-none"
                >
                  {activeTab === "calculator" ? (
                    <CalculatorTab inputs={calculatorInputs} onInputChange={handleInputChange} />
                  ) : (
                    <SandboxTab mainInputs={inputs} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25, ease: "easeInOut" }}
                className="outline-none"
              >
                {activeTab === "calculator" ? (
                  <CalculatorTab inputs={calculatorInputs} onInputChange={handleInputChange} />
                ) : (
                  <div className="max-w-md mx-auto py-8">
                    <div className="text-center mb-6 px-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                        Portfolio Sandbox Locked
                      </h3>
                      <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-xs mx-auto mt-1 font-semibold">
                        Please sign up or sign in to configure, design, and save custom stock parameters.
                      </p>
                    </div>
                    <AuthGate />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {/* Sliding Profile Drawer */}
        <AnimatePresence>
          {isProfileOpen && user && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.4 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsProfileOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-50 cursor-pointer"
              />
              {/* Drawer Body */}
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 220 }}
                className="fixed right-0 top-0 bottom-0 w-full sm:w-[460px] max-w-full bg-zinc-50 dark:bg-zinc-950 shadow-2xl z-55 border-l border-zinc-200 dark:border-zinc-800"
              >
                <ProfileTab onClose={() => setIsProfileOpen(false)} />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Footer with Legal Disclaimers */}
        <footer className="mt-16 border-t border-zinc-200/50 dark:border-zinc-800/40 py-6 text-center select-none pb-24 md:pb-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 w-full max-w-none px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 mx-auto">
            <div className="flex items-center gap-1.5 justify-center md:justify-start">
              <HelpCircle size={13} strokeWidth={2.2} className="text-zinc-400" />
              <span>This is only a calculation tool, not investment advice.</span>
            </div>
            <div className="tracking-widest capitalize font-bold text-zinc-400 dark:text-zinc-600 flex flex-col md:flex-row items-center gap-1 md:gap-3">
              <span>© {new Date().getFullYear()} Alpha Ledger</span>
              <span className="hidden md:inline text-zinc-300 dark:text-zinc-700">•</span>
              <span>Developed by DevMat</span>
            </div>
          </div>
        </footer>

        {/* Mobile Bottom Navigation Menu */}
        <div className={`md:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[92vw] sm:w-[85vw] ${user ? 'max-w-[380px]' : 'max-w-[320px]'} select-none pb-safe`}>
          <div className="flex items-center justify-between gap-1 p-1.5 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-3xl border border-white/60 dark:border-zinc-700/50 shadow-2xl rounded-full shadow-black/5 dark:shadow-black/40">
            <motion.button
              layout
              onClick={() => setActiveTab("calculator")}
              className={`
                flex items-center justify-center gap-1.5 px-3 py-2 rounded-full transition-colors outline-none h-10
                ${
                  activeTab === "calculator"
                    ? "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300 shadow-sm backdrop-blur-md flex-[1.5]"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 bg-transparent flex-[1]"
                }
              `}
            >
              <motion.div layout>
                <Calculator size={15} strokeWidth={activeTab === "calculator" ? 2.5 : 2} />
              </motion.div>
              <AnimatePresence mode="popLayout">
                {activeTab === "calculator" && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.15 }}
                    className="text-[11px] font-bold tracking-wide overflow-hidden whitespace-nowrap"
                  >
                    Calculator
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            <motion.button
              layout
              onClick={() => setActiveTab("sandbox")}
              className={`
                flex items-center justify-center gap-1.5 px-3 py-2 rounded-full transition-colors outline-none h-10
                ${
                  activeTab === "sandbox"
                    ? "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300 shadow-sm backdrop-blur-md flex-[1.5]"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 bg-transparent flex-[1]"
                }
              `}
            >
              <motion.div layout>
                <Briefcase size={15} strokeWidth={activeTab === "sandbox" ? 2.5 : 2} />
              </motion.div>
              <AnimatePresence mode="popLayout">
                {activeTab === "sandbox" && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.15 }}
                    className="text-[11px] font-bold tracking-wide overflow-hidden whitespace-nowrap"
                  >
                    Sandbox
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>

        {/* Floating Reset Button */}
        <AnimatePresence>
          {activeTab === "calculator" && hasAnyInputs && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 20 }}
              onClick={handleReset}
              className="fixed bottom-24 md:bottom-8 right-5 md:right-8 z-50 flex items-center justify-center p-3.5 bg-zinc-900 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 shadow-2xl shadow-black/20 dark:shadow-white/10 rounded-full transition-colors outline-none cursor-pointer group"
              title="Reset all input fields"
            >
              <RotateCcw size={20} className="text-white dark:text-zinc-900 group-hover:-rotate-180 transition-transform duration-500 ease-in-out" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
