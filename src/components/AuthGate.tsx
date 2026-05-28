import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "../context/AuthContext";
import { LogIn, KeyRound, Mail, UserPlus, AlertCircle, Eye, EyeOff } from "lucide-react";

export default function AuthGate() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendPasswordReset } = useAuth();
  
  const [activeMode, setActiveMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    
    if (activeMode === "forgot") {
      if (!email.trim()) {
        setError("Please enter your email address.");
        return;
      }
      setLoading(true);
      try {
        await sendPasswordReset(email.trim());
        setSuccess("A recovery link has been dispatched to your email address!");
      } catch (err: any) {
        console.error(err);
        let friendlyMessage = err.message || "Failed to trigger password recovery. Please verify the email.";
        if (err.code === "auth/user-not-found") {
          friendlyMessage = "No account found with this email.";
        } else if (err.code === "auth/invalid-email") {
          friendlyMessage = "Invalid email format.";
        }
        setError(friendlyMessage);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setError("Please fill out all fields.");
      return;
    }

    if (activeMode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      if (activeMode === "signin") {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password);
      }
    } catch (err: any) {
      console.error("Firebase auth submit error:", err);
      let friendlyMessage = err.message || "An error occurred. Please try again.";
      const errorCode = err.code || "";

      if (errorCode === "auth/user-not-found") {
        friendlyMessage = "No account found with this email.";
      } else if (errorCode === "auth/wrong-password") {
        friendlyMessage = "Incorrect password. Please try again.";
      } else if (errorCode === "auth/email-already-in-use") {
        friendlyMessage = "An account with this email already exists. Try signing in instead.";
      } else if (errorCode === "auth/invalid-email") {
        friendlyMessage = "Invalid email format.";
      } else if (errorCode === "auth/weak-password") {
        friendlyMessage = "Password is too weak. It must be at least 6 characters.";
      } else if (errorCode === "auth/operation-not-allowed") {
        friendlyMessage = "Email/Password registration is currently disabled in your Firebase console. Go to Authentication -> Sign-in methods and enable 'Email/Password'. If you just activated it, please wait up to 1-2 minutes for Firebase changes to propagate, or hard-refresh (Ctrl+F5) this tab!";
      } else if (errorCode === "auth/invalid-credential") {
        friendlyMessage = "Invalid email or password credentials. Please double check.";
      } else if (friendlyMessage.includes("INVALID_LOGIN_CREDENTIALS")) {
        friendlyMessage = "Invalid email or password.";
      }

      // Add the raw error code at the end for crystal-clear debugging
      if (errorCode) {
        friendlyMessage += ` (Error Code: ${errorCode})`;
      } else {
        friendlyMessage += ` (${JSON.stringify(err)})`;
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      console.error("Google sign in error:", err);
      let friendlyMessage = err.message || "Failed to sign in with Google.";
      if (err.code) {
        friendlyMessage += ` (Error Code: ${err.code})`;
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="auth-gate-canvas" className="min-h-screen w-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4 transition-colors duration-300">
      {/* Decorative subtle background accents */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-500/5 dark:bg-emerald-500/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-500/5 dark:bg-indigo-500/10 blur-[120px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 shadow-2xl rounded-3xl p-6 sm:p-8"
      >
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="p-1 px-[5px] bg-zinc-950 dark:bg-white rounded-2xl shadow-xl flex items-center justify-center">
              <img
                src="/favicon.svg"
                alt="Alpha Ledger Icon"
                className="w-10 h-10 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-sans font-black text-xl tracking-tight text-zinc-900 dark:text-white uppercase mt-0.5">
              Alpha Ledger
            </span>
          </div>
          <h1 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
            {activeMode === "signin" 
              ? "Welcome Back" 
              : activeMode === "signup" 
              ? "Create Security Account" 
              : "Recover Password"}
          </h1>
          <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mt-1">
            {activeMode === "signin" 
              ? "Cloud synchronization for active portfolios." 
              : activeMode === "signup" 
              ? "Register to manage and run live stock sandboxes."
              : "We will dispatch a secure recovery link to your inbox."
            }
          </p>
        </div>

        {/* Tab Controls */}
        {activeMode !== "forgot" && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100/80 dark:bg-zinc-800/40 rounded-2xl mb-6 border border-zinc-200/20">
            <button
              id="tab-signin-btn"
              onClick={() => {
                setActiveMode("signin");
                setError(null);
                setSuccess(null);
              }}
              className={`
                flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all relative
                ${activeMode === "signin" 
                  ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-md border border-zinc-200/5" 
                  : "text-zinc-550 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
                }
              `}
            >
              <LogIn size={14} />
              <span>Sign In</span>
            </button>
            <button
              id="tab-signup-btn"
              onClick={() => {
                setActiveMode("signup");
                setError(null);
                setSuccess(null);
              }}
              className={`
                flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all relative
                ${activeMode === "signup" 
                  ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-md border border-zinc-200/5" 
                  : "text-zinc-550 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
                }
              `}
            >
              <UserPlus size={14} />
              <span>Sign Up</span>
            </button>
          </div>
        )}

        {/* Error Alert */}
        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mb-4 overflow-hidden"
            >
              <div className="p-3.5 bg-red-500/10 dark:bg-red-500/15 border border-red-500/20 rounded-2xl flex items-start gap-2.5 text-[11px] font-semibold text-red-600 dark:text-red-400 leading-normal">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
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
              className="mb-4 overflow-hidden"
            >
              <div className="p-3.5 bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 rounded-2xl flex items-start gap-2.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 leading-normal">
                <AlertCircle size={15} className="mt-0.5 shrink-0 animate-pulse" />
                <span>{success}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Email Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5 ml-1">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
                <Mail size={15} />
              </span>
              <input
                id="auth-email-input"
                type="email"
                required
                disabled={loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-550 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all disabled:opacity-50"
              />
            </div>
          </div>

          {activeMode !== "forgot" && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5 ml-1">
                Password
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
                  <KeyRound size={15} />
                </span>
                <input
                  id="auth-password-input"
                  type={showPassword ? "text" : "password"}
                  required
                  disabled={loading}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-550 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <div className="flex justify-end mt-2 mr-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode("forgot");
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
            </div>
          )}

          {activeMode === "signup" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-1"
            >
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5 ml-1">
                Confirm Password
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500">
                  <KeyRound size={15} />
                </span>
                <input
                  id="auth-confirmpassword-input"
                  type={showPassword ? "text" : "password"}
                  required
                  disabled={loading}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-955 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-550 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all disabled:opacity-50"
                />
              </div>
            </motion.div>
          )}

          <button
            id="auth-submit-btn"
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white text-xs font-bold transition-all shadow-lg hover:shadow-indigo-500/25 dark:hover:shadow-indigo-500/10 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="w-4 h-4 rounded-full border-[2.2px] border-white/20 border-t-white animate-spin" />
            ) : activeMode === "signin" ? (
              <>
                <LogIn size={15} />
                <span>Go to Platform</span>
              </>
            ) : activeMode === "signup" ? (
              <>
                <UserPlus size={15} />
                <span>Create New Account</span>
              </>
            ) : (
              <>
                <Mail size={15} />
                <span>Send Reset Link</span>
              </>
            )}
          </button>

          {activeMode === "forgot" && (
            <div className="text-center mt-4">
              <button
                type="button"
                onClick={() => {
                  setActiveMode("signin");
                  setError(null);
                  setSuccess(null);
                }}
                className="text-[11px] font-bold text-indigo-650 dark:text-indigo-400 hover:underline transition-all cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </form>

        {/* Divider */}
        {activeMode !== "forgot" && (
          <>
            <div className="relative my-6 select-none">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-3 bg-white dark:bg-zinc-900 text-[10px] font-bold text-zinc-400 uppercase tracking-widest leading-none">
                  Or Connect With
                </span>
              </div>
            </div>

            {/* Google Authentication Button */}
            <button
              id="auth-google-btn"
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100/15 text-zinc-700 dark:text-zinc-200 text-xs font-bold transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
            >
              {/* Custom vector elegant brand icon */}
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.87-2.6-2.23-4.53-4.11-4.53"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google Secure</span>
            </button>
          </>
        )}
      </motion.div>
    </div>
  );
}
