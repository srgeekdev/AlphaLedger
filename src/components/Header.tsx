/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Sun, Moon, Monitor, Wallet, Target, Briefcase, Calculator, LogOut, User } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Theme } from "../App";
import { useAuth } from "../context/AuthContext";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

interface HeaderProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  activeTab: "calculator" | "sandbox";
  setActiveTab: (tab: "calculator" | "sandbox") => void;
  onProfileClick?: () => void;
}

export default function Header({
  theme,
  setTheme,
  activeTab,
  setActiveTab,
  onProfileClick,
}: HeaderProps) {
  const { user, signOut } = useAuth();
  const [photoURL, setPhotoURL] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, "users", user.uid), (docState) => {
      if (docState.exists()) {
        setPhotoURL(docState.data().photoURL || null);
      }
    });
    return unsub;
  }, [user]);
  
  const cycleTheme = () => {
    if (theme === "system") setTheme("light");
    else if (theme === "light") setTheme("dark");
    else setTheme("system");
  };

  const getThemeIcon = () => {
    if (theme === "system") return <Monitor size={15} strokeWidth={2.5} className="text-zinc-500 dark:text-zinc-400" />;
    if (theme === "light") return <Sun size={15} strokeWidth={2.5} className="text-amber-500" />;
    return <Moon size={15} strokeWidth={2.5} className="text-indigo-400" />;
  };

  const userInitial = user?.email ? user.email.slice(0, 2).toUpperCase() : "AL";

  return (
    <header className="flex items-center justify-between gap-4 py-3 md:py-3 select-none relative">
      <div className="flex items-center gap-2 flex-1 justify-start overflow-hidden">
        <img
          src="/favicon.svg"
          alt="Alpha Ledger Icon"
          className="w-8 h-8 object-contain shrink-0 select-none"
        />
        <h1 className="text-lg lg:text-[19px] xl:text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 truncate whitespace-nowrap hidden sm:block">
          Alpha Ledger
        </h1>
        <h1 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 truncate whitespace-nowrap sm:hidden">
          Alpha Ledger
        </h1>
      </div>

      {/* Tab Controls Selector (Desktop Only) */}
      <div className="hidden md:flex justify-center flex-none">
        <div className="flex items-center gap-1 p-1 bg-zinc-200/50 dark:bg-zinc-900/40 backdrop-blur-xl border border-zinc-200/40 dark:border-zinc-800/40 shadow-sm rounded-full select-none">
          <motion.button
            layout
            onClick={() => setActiveTab("calculator")}
            className={`
              flex items-center justify-center gap-1.5 px-4 py-2 rounded-full transition-colors outline-none cursor-pointer
              ${
                activeTab === "calculator"
                  ? "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300 shadow-sm backdrop-blur-md"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 bg-transparent"
              }
            `}
          >
            <Calculator size={15} strokeWidth={activeTab === "calculator" ? 2.5 : 2} />
            <span className="text-[11px] lg:text-xs font-bold tracking-wide uppercase">Calculator</span>
          </motion.button>

          <motion.button
            layout
            onClick={() => setActiveTab("sandbox")}
            className={`
              flex items-center justify-center gap-1.5 px-4 py-2 rounded-full transition-colors outline-none cursor-pointer
              ${
                activeTab === "sandbox"
                  ? "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300 shadow-sm backdrop-blur-md"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 bg-transparent"
              }
            `}
          >
            <Briefcase size={15} strokeWidth={activeTab === "sandbox" ? 2.5 : 2} />
            <span className="text-[11px] lg:text-xs font-bold tracking-wide uppercase">Portfolio Sandbox</span>
          </motion.button>
        </div>
      </div>

      <div className="flex items-center gap-2 justify-end flex-1 shrink-0">
        {user && (
          <div className="flex items-center gap-2">
            {/* Simplified Circular Profile Button */}
            <button 
              onClick={onProfileClick}
              className="rounded-full transition-all duration-200 bg-white/70 dark:bg-zinc-900/70 hover:bg-white dark:hover:bg-zinc-850 hover:border-indigo-500 dark:hover:border-indigo-400 border border-zinc-200/60 dark:border-zinc-750/50 shadow-sm hover:shadow-md cursor-pointer flex items-center justify-center w-[38px] h-[38px] overflow-hidden"
              title="Open profile & parameters"
            >
              {photoURL ? (
                <img src={photoURL} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <User size={15} strokeWidth={2.5} className="text-zinc-600 dark:text-zinc-300" />
              )}
            </button>
          </div>
        )}

        {/* Theme Toggle */}
        <button
          onClick={cycleTheme}
          className="p-2.5 rounded-full transition-all duration-200 bg-white/70 dark:bg-zinc-900/70 hover:bg-white dark:hover:bg-zinc-800 backdrop-blur-xl border border-zinc-200/60 dark:border-zinc-700/50 shadow-sm hover:shadow-md cursor-pointer flex items-center justify-center min-w-[38px] min-h-[38px]"
          title={`Switch Theme (Current: ${theme})`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={theme}
              initial={{ scale: 0.8, opacity: 0, rotate: -45 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.8, opacity: 0, rotate: 45 }}
              transition={{ duration: 0.15 }}
            >
              {getThemeIcon()}
            </motion.div>
          </AnimatePresence>
        </button>
      </div>
    </header>
  );
}
