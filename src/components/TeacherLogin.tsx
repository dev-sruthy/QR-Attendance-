import React, { useState } from "react";
import { motion } from "motion/react";
import { Lock, User, Key, AlertCircle, ArrowLeft, Eye, EyeOff, UserPlus, LogIn } from "lucide-react";
import { LocalDB } from "../db";

interface TeacherLoginProps {
  onLoginSuccess: () => void;
  onBackToStudent: () => void;
}

export function TeacherLogin({ onLoginSuccess, onBackToStudent }: TeacherLoginProps) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const checkUsername = username.trim();
    const checkPassword = password.trim();

    if (!checkUsername || !checkPassword || (isRegistering && !name.trim())) {
      setError("Please fill out all required fields.");
      return;
    }

    setIsLoading(true);

    try {
      if (isRegistering) {
        await LocalDB.register({
          username: checkUsername,
          password: checkPassword,
          role: "teacher",
          name: name.trim()
        });
        // Auto-login on successful registration
        await LocalDB.login(checkUsername, checkPassword, "teacher");
      } else {
        await LocalDB.login(checkUsername, checkPassword, "teacher");
      }
      onLoginSuccess();
    } catch (err: any) {
      setError(err.message || "An authentication error occurred.");
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto my-8">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="bg-white rounded-3xl border border-emerald-100/80 shadow-xl overflow-hidden text-left"
      >
        {/* Card Header branding band */}
        <div className="bg-gradient-to-r from-emerald-600 to-emerald-800 p-6 text-white text-center sm:text-left relative">
          <div className="absolute top-0 right-0 translate-x-[40%] translate-y-[-40%] w-32 h-32 bg-white/5 rounded-full blur-xl pointer-events-none"></div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono font-extrabold bg-white/20 text-emerald-100 border border-white/10 mb-2.5 uppercase tracking-wider">
            <Lock className="w-3 h-3" /> Teacher Guarded Channel
          </span>
          <h2 className="text-xl sm:text-2xl font-sans font-extrabold tracking-tight">
            {isRegistering ? "Teacher Console Registration" : "Teacher Console Login"}
          </h2>
          <p className="text-emerald-100/80 text-xs mt-1.5 leading-relaxed">
            {isRegistering
              ? "Create a secure workspace to manage lecture databases, attendance rosters, and scan sessions."
              : "Please authenticate to access lecture databases, check-in controls, and student registers."}
          </p>
        </div>

        {/* Content & Form */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Login / Register Toggle tabs */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-center text-xs font-bold text-slate-500">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => { setError(null); setIsRegistering(false); }}
              className={`py-1.5 rounded-lg transition-all cursor-pointer ${!isRegistering ? "bg-white text-emerald-700 shadow-xs" : "hover:text-slate-700"}`}
            >
              Sign In
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => { setError(null); setIsRegistering(true); }}
              className={`py-1.5 rounded-lg transition-all cursor-pointer ${isRegistering ? "bg-white text-emerald-700 shadow-xs" : "hover:text-slate-700"}`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Full Name Input (Register mode only) */}
            {isRegistering && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-1.5 overflow-hidden"
              >
                <label 
                  htmlFor="fullName"
                  className="block text-[10px] uppercase font-mono font-bold tracking-wider text-slate-500"
                >
                  My Full Name
                </label>
                <div className="relative rounded-xl shadow-2xs">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="fullName"
                    type="text"
                    required={isRegistering}
                    disabled={isLoading}
                    placeholder="e.g. Prof. Alan Turing"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl pl-9.5 pr-3 py-2.5 text-sm focus:outline-hidden focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all font-medium placeholder:text-slate-400"
                  />
                </div>
              </motion.div>
            )}

            {/* Username Input */}
            <div className="space-y-1.5">
              <label 
                htmlFor="username"
                className="block text-[10px] uppercase font-mono font-bold tracking-wider text-slate-500"
              >
                Teacher Username
              </label>
              <div className="relative rounded-xl shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="username"
                  type="text"
                  required
                  disabled={isLoading}
                  autoComplete="username"
                  placeholder="e.g. teacher"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl pl-9.5 pr-3 py-2.5 text-sm focus:outline-hidden focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all font-medium placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label 
                  htmlFor="password"
                  className="block text-[10px] uppercase font-mono font-bold tracking-wider text-slate-500"
                >
                  Console Passcode
                </label>
              </div>
              <div className="relative rounded-xl shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Key className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  disabled={isLoading}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl pl-9.5 pr-10 py-2.5 text-sm focus:outline-hidden focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all font-medium placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Display validation error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-red-50 border border-red-200/60 rounded-xl flex items-start gap-2.5 text-red-700 text-xs font-bold leading-normal"
              >
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold tracking-wide uppercase transition-all duration-200 shadow-sm cursor-pointer border select-none active:scale-98 flex items-center justify-center gap-1.5 ${
                isLoading
                  ? "bg-slate-100 text-slate-400 border-slate-200"
                  : "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white border-emerald-700/30"
              }`}
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-slate-400/30 border-t-slate-600 rounded-full animate-spin"></div>
                  {isRegistering ? "Creating Class Account..." : "Authenticating Console..."}
                </>
              ) : (
                isRegistering ? "Create Teacher Account" : "Unlock Teacher Console"
              )}
            </button>
          </form>

          {/* Prompt showing test credentials */}
          {!isRegistering && (
            <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200/50 text-left space-y-1.5">
              <h4 className="text-[10px] uppercase font-mono font-bold text-amber-800 tracking-wider flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                Admin Demo Credentials
              </h4>
              <p className="text-[10px] text-slate-600 font-semibold leading-relaxed">
                Use the following demo details to bypass verification:
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="bg-white/80 p-2 rounded-lg border border-amber-200/30">
                  <span className="block text-[8px] text-slate-400 font-mono">USERNAME</span>
                  <code className="text-xs font-mono font-bold text-amber-900">teacher</code>
                </div>
                <div className="bg-white/80 p-2 rounded-lg border border-amber-200/30">
                  <span className="block text-[8px] text-slate-400 font-mono">PASSWORD</span>
                  <code className="text-xs font-mono font-bold text-amber-900">admin123</code>
                </div>
              </div>
            </div>
          )}

          {/* Action to safely return to student screen */}
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={onBackToStudent}
              className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 hover:text-emerald-700 font-mono uppercase tracking-widest cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Student Portal
            </button>
          </div>

        </div>
      </motion.div>
    </div>
  );
}
