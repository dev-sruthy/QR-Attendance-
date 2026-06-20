import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  GraduationCap,
  User,
  FileSpreadsheet,
  Lock,
  MapPin,
  WifiOff,
  Database,
  Info,
  LogOut,
} from "lucide-react";
import { TeacherDashboard } from "./components/TeacherDashboard";
import { StudentDashboard } from "./components/StudentDashboard";
import { TeacherLogin } from "./components/TeacherLogin";

export default function App() {
  const [activeRole, setActiveRole] = useState<"teacher" | "student">("teacher");
  const [autoQR, setAutoQR] = useState<string | null>(null);

  // Read initial login state from browser's sessionStorage
  const [isTeacherAuthenticated, setIsTeacherAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("is_teacher_authenticated") === "true";
    } catch (_) {
      return false;
    }
  });

  const handleLoginSuccess = () => {
    setIsTeacherAuthenticated(true);
    try {
      sessionStorage.setItem("is_teacher_authenticated", "true");
    } catch (_) {}
  };

  const handleLogout = () => {
    setIsTeacherAuthenticated(false);
    try {
      sessionStorage.removeItem("is_teacher_authenticated");
    } catch (_) {}
    setActiveRole("student"); // Gracefully pivot student-facing dashboard
  };

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qrParam = params.get("qr");
    if (qrParam) {
      setActiveRole("student");
      setAutoQR(qrParam);
      // Clean up the URL query parameter so page reloads don't trigger scanning repeatedly
      const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
      window.history.replaceState({ path: newUrl }, "", newUrl);
    }
  }, []);

  return (
    <div className="min-h-screen bg-emerald-50/30 text-slate-800 antialiased selection:bg-emerald-100 selection:text-emerald-900 pb-12 relative overflow-hidden">
      
      {/* Nude Pink and Sandy Beige Accent Blur Background Orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-45 w-[420px] h-[420px] rounded-full bg-emerald-100/30 blur-3xl animate-pulse duration-[6000ms]" />
        <div className="absolute top-[35%] -right-40 w-[420px] h-[420px] rounded-full bg-emerald-100/40 blur-3xl animate-pulse duration-[8000ms]" />
      </div>

      {/* Universal Sticky Top Bar */}
      <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-md border-b border-emerald-100/50 px-4 py-3.5 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
          
          {/* Logo Brand label */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center shadow-md shadow-emerald-500/10">
              <FileSpreadsheet className="w-5 h-5 text-white" />
            </div>
            <div className="text-left font-sans">
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5">
                QR Code Attendance System
              </h1>
              <p className="text-[10px] uppercase font-mono flex items-center gap-1 font-bold text-emerald-600 tracking-wider">
                <WifiOff className="w-3 h-3" /> Offline Local DB • Secure Registry
              </p>
            </div>
          </div>

          {/* Role Segmented Controller & Secure Lock */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <div className="bg-slate-100/80 p-1 rounded-2xl flex items-center border border-slate-200/40 w-full sm:w-auto relative">
              <button
                onClick={() => setActiveRole("teacher")}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4.5 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer relative z-10 ${
                  activeRole === "teacher" ? "text-emerald-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <GraduationCap className="w-4 h-4" /> Teacher Console
              </button>
              <button
                onClick={() => setActiveRole("student")}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4.5 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer relative z-10 ${
                  activeRole === "student" ? "text-emerald-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <User className="w-4 h-4" /> Student Portal
              </button>

              {/* Sliding Background Ribbon */}
              <motion.div
                layout
                className="absolute bg-white rounded-xl shadow-xs border border-slate-200/30"
                style={{
                  top: 4,
                  bottom: 4,
                  left: activeRole === "teacher" ? 4 : "50%",
                  right: activeRole === "teacher" ? "50%" : 4,
                }}
                transition={{ type: "spring", stiffness: 350, damping: 30 }}
              />
            </div>

            {/* Subtle Console lock action only visible for authenticated session */}
            {isTeacherAuthenticated && (
              <button
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-600 px-3.5 py-2 rounded-xl text-xs font-bold border border-red-100 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                title="Lock Teacher Console"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Main Body container */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-6 relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeRole + "-" + isTeacherAuthenticated}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeRole === "teacher" ? (
              isTeacherAuthenticated ? (
                <TeacherDashboard />
              ) : (
                <TeacherLogin 
                  onLoginSuccess={handleLoginSuccess} 
                  onBackToStudent={() => setActiveRole("student")} 
                />
              )
            ) : (
              <StudentDashboard autoQR={autoQR} onClearAutoQR={() => setAutoQR(null)} />
            )}
          </motion.div>
        </AnimatePresence>

        
      </main>
    </div>
  );
}
