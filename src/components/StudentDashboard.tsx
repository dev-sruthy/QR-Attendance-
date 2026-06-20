import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  User,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  History,
  Sparkles,
  QrCode,
  X,
  ShieldAlert,
  BookOpen,
  Focus,
  Maximize2,
  RotateCw,
  Sliders,
  Sun,
  Camera,
} from "lucide-react";
import { LocalDB } from "../db";
import { StudentProfile, AttendanceRecord, ClassEntity, SessionEntity } from "../types";

export function StudentDashboard({ autoQR, onClearAutoQR }: { autoQR?: string | null; onClearAutoQR?: () => void }) {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [personalHistory, setPersonalHistory] = useState<AttendanceRecord[]>([]);

  // Class Selection and live performance tracking
  const [classesList, setClassesList] = useState<ClassEntity[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [activeSessions, setActiveSessions] = useState<SessionEntity[]>([]);
  const [allSessions, setAllSessions] = useState<SessionEntity[]>([]);

  // Profile Edit states
  const [nameInput, setNameInput] = useState("");
  const [rollInput, setRollInput] = useState("");
  const [locationPreset, setLocationPreset] = useState<"inside" | "outside">("inside");

  // Student Auth integration states
  const [isAuthMode, setIsAuthMode] = useState<"login" | "register">("login");
  const [studentUsername, setStudentUsername] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Camera scan simulation alignment parameters (nude tones, interactive guides)
  const [activeTab, setActiveTab ] = useState<"scanner" | "instructions">("scanner");
  const [distance, setDistance] = useState<number>(20); // 10 to 40 cm
  const [selectedScanSessionId, setSelectedScanSessionId] = useState<string>("");
  const [isScanning, setIsScanning] = useState<boolean>(false);

  // Post-scan result overlay
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    title: string;
    description: string;
  } | null>(null);

  // Toast notifications
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => prev && prev.message === message ? null : prev);
    }, 3000);
  };

  useEffect(() => {
    loadProfileAndLogs();
  }, []);

  // Trigger automatic check-in if loaded directly from a dynamic QR URL parameter (only if student is logged in)
  useEffect(() => {
    if (autoQR && profile && profile.name && profile.rollNumber) {
      processQRData(autoQR);
      if (onClearAutoQR) onClearAutoQR();
    }
  }, [autoQR, profile]);

  const loadProfileAndLogs = async () => {
    try {
      const prof = LocalDB.getProfile();
      setProfile(prof);
      setNameInput(prof.name);
      setRollInput(prof.rollNumber);
      
      // Default preset location align
      if (prof.latitude === 37.7749) {
        setLocationPreset("inside");
      } else {
        setLocationPreset("outside");
      }

      // Parallelize fetching database assets
      const [allCls, activeSess, recs, allSess] = await Promise.all([
        LocalDB.getClasses(),
        LocalDB.getActiveSessions(),
        LocalDB.getRecords(),
        LocalDB.getSessions().catch(() => [])
      ]);

      setClassesList(allCls);
      setActiveSessions(activeSess);
      setAllSessions(allSess);

      if (allCls.length > 0 && !selectedClassId) {
        setSelectedClassId(allCls[0].id);
      }

      if (activeSess.length > 0 && !selectedScanSessionId) {
        setSelectedScanSessionId(activeSess[0].id);
      }

      // Filter registry for records matching this student's roll number
      const history = recs.filter(
        (r) => r.studentRoll.toUpperCase() === prof.rollNumber.toUpperCase()
      );
      setPersonalHistory(history);
    } catch (err) {
      console.error("Failed loading student info", err);
    }
  };

  const handleStudentsAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const checkUser = studentUsername.trim();
    const checkPass = studentPassword.trim();

    if (!checkUser || !checkPass) {
      setAuthError("Please fill out both username and password.");
      return;
    }
    if (isAuthMode === "register" && (!nameInput.trim() || !rollInput.trim())) {
      setAuthError("Please fill out all student registry fields (Full Name & Roll Number).");
      return;
    }

    setIsAuthLoading(true);

    try {
      let loggedUser;
      if (isAuthMode === "register") {
        const regRes = await LocalDB.register({
          username: checkUser,
          password: checkPass,
          role: "student",
          name: nameInput.trim(),
          rollNumber: rollInput.trim().toUpperCase()
        });
        loggedUser = regRes.user;
      } else {
        const logRes = await LocalDB.login(checkUser, checkPass, "student");
        loggedUser = logRes.user;
      }

      // Automatically construct or fetch local device id
      const uniqueDevId = localStorage.getItem("qr_attendance_student_device_id") || "device-" + Math.random().toString(36).substring(2, 11).toUpperCase();
      localStorage.setItem("qr_attendance_student_device_id", uniqueDevId);

      const registeredProfile: StudentProfile = {
        name: loggedUser.name,
        rollNumber: loggedUser.rollNumber,
        deviceId: uniqueDevId,
        latitude: locationPreset === "inside" ? 37.7749 : 37.7925,
        longitude: locationPreset === "inside" ? -122.4194 : -122.3972,
      };

      LocalDB.saveProfile(registeredProfile);
      setProfile(registeredProfile);
      
      // Update local inputs
      setNameInput(loggedUser.name);
      setRollInput(loggedUser.rollNumber);

      setIsAuthLoading(false);
      showToast(isAuthMode === "register" ? "Account created and logged in!" : "Successfully logged in!", "success");
      await loadProfileAndLogs();
    } catch (err: any) {
      setAuthError(err.message || "An authentication error occurred.");
      setIsAuthLoading(false);
    }
  };

  const handleStudentLogout = () => {
    setProfile(null);
    setNameInput("");
    setRollInput("");
    setStudentUsername("");
    setStudentPassword("");
    setAuthError(null);
    localStorage.removeItem("qr_attendance_student_profile");
    showToast("Logged out of Student Portal.", "info");
  };

  // Update profile in localStorage and db
  const handleUpdateProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!profile || !nameInput || !rollInput) return;

    // Define lat/lng based on preset selector
    let lat = 37.7749;
    let lng = -122.4194;
    if (locationPreset === "outside") {
      lat = 37.7925; // Financial District, SF - 2.5km away!
      lng = -122.3972;
    }

    const updated: StudentProfile = {
      ...profile,
      name: nameInput,
      rollNumber: rollInput.toUpperCase(),
      latitude: lat,
      longitude: lng,
    };

    LocalDB.saveProfile(updated);
    setProfile(updated);
    
    // Automatically register/enroll into the roster database!
    try {
      await LocalDB.addRosterStudent(nameInput, rollInput.toUpperCase());
    } catch (err) {
      console.warn("Roster auto-sync skipped (already enrolled or unreachable):", err);
    }
    
    showToast("Student profile successfully registered and synced with roster directory!", "success");
    
    // Refresh logs and catalogs
    await loadProfileAndLogs();
  };

  const handlePresetChange = (preset: "inside" | "outside") => {
    setLocationPreset(preset);
  };

  // Helper: process decoded QR text contents
  const handleSelfCheckIn = async (sess: SessionEntity) => {
    const qrText = `QR_ATTENDANCE:${sess.id}:${sess.securityToken}:${sess.expiresAt}`;
    await processQRData(qrText);
  };

  const processQRData = async (qrText: string) => {
    if (!profile) return;
    
    // Make sure we save latest Profile coordinates before submission
    let lat = 37.7749;
    let lng = -122.4194;
    if (locationPreset === "outside") {
      lat = 37.7925;
      lng = -122.3972;
    }
    const currentProfile = {
      ...profile,
      latitude: lat,
      longitude: lng,
    };

    try {
      const result = await LocalDB.scanAndMark(qrText, currentProfile);
      setScanResult({
        success: true,
        title: "Attendance Cleared!",
        description: result.message,
      });
      await loadProfileAndLogs();
    } catch (err: any) {
      setScanResult({
        success: false,
        title: "Scanning Denied",
        description: err.message || "Failed validating checkin.",
      });
    }
  };

  const handleSimulatedScan = async () => {
    if (isScanning) return;
    
    // Find active session to scan
    const sessionToScan = activeSessions.find(s => s.id === selectedScanSessionId);
    if (!sessionToScan) {
      showToast("Please choose an active lecture session to scan from the dropdown.", "error");
      return;
    }

    setIsScanning(true);
    
    // Check alignment quality
    const isDistanceIdeal = distance >= 15 && distance <= 25;
    const isAlignmentOptimal = isDistanceIdeal;

    let scanDuration = 3500;
    let willSucceed = false;

    if (isAlignmentOptimal) {
      scanDuration = 180; // Instant key decryption!
      willSucceed = true;
    } else if (distance > 25 && distance <= 33) {
      scanDuration = 2200; // Refocus latency
      willSucceed = true;
    } else {
      scanDuration = 3200; // Completely unaligned or unmeasurable depth
      willSucceed = false;
    }

    setTimeout(async () => {
      setIsScanning(false);
      if (willSucceed) {
        // Construct code matching server's signature block format
        const qrText = `QR_ATTENDANCE:${sessionToScan.id}:${sessionToScan.securityToken}:${sessionToScan.expiresAt}`;
        await processQRData(qrText);
      } else {
        setScanResult({
          success: false,
          title: "Optical Read Timeout",
          description: "Decryption failed! Camera engine timed out trying to autofocus. Try keeping your device at an optimal distance from the screen (between 15-25cm).",
        });
      }
    }, scanDuration);
  };

  if (!profile || !profile.name || !profile.rollNumber) {
    return (
      <div className="max-w-md mx-auto pt-6">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="sleek-card p-6 md:p-8 bg-white border border-slate-100 text-left space-y-6 relative overflow-hidden"
        >
          {/* Top banner background accent */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 to-emerald-700"></div>

          <div className="text-center space-y-2">
            <div className="mx-auto w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100/85 shadow-xs mb-3">
              <User className="w-6 h-6 text-emerald-600" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-850 tracking-tight">
              {isAuthMode === "register" ? "Student Account Registration" : "Student Portal Sign In"}
            </h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              {isAuthMode === "register"
                ? "Register below with a unique login, custom password, official roster name, and roll number."
                : "Log in with your database username and password to start logging lecture check-ins."}
            </p>
          </div>

          {autoQR && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-start gap-2.5 text-emerald-800 text-xs font-semibold">
              <QrCode className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 animate-pulse" />
              <div>
                <span className="font-extrabold block text-emerald-900 mb-0.5">Barcode Detected!</span>
                Your attendance check-in will run automatically once you sign in.
              </div>
            </div>
          )}

          {/* Toggle Tabs */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-center text-xs font-bold text-slate-500">
            <button
              type="button"
              disabled={isAuthLoading}
              onClick={() => { setAuthError(null); setIsAuthMode("login"); }}
              className={`py-1.5 rounded-lg transition-all cursor-pointer ${isAuthMode === "login" ? "bg-white text-emerald-700 shadow-xs" : "hover:text-slate-700"}`}
            >
              Sign In
            </button>
            <button
              type="button"
              disabled={isAuthLoading}
              onClick={() => { setAuthError(null); setIsAuthMode("register"); }}
              className={`py-1.5 rounded-lg transition-all cursor-pointer ${isAuthMode === "register" ? "bg-white text-emerald-700 shadow-xs" : "hover:text-slate-700"}`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleStudentsAuthSubmit} className="space-y-4">
            
            {/* Full Name (register mode only) */}
            {isAuthMode === "register" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-1 overflow-hidden"
              >
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">My Full Name</label>
                <input
                  type="text"
                  required={isAuthMode === "register"}
                  disabled={isAuthLoading}
                  placeholder="e.g. Avery Chen"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full text-xs font-bold p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:bg-white text-slate-800 transition-all text-slate-800"
                />
              </motion.div>
            )}

            {/* Roll Number (register mode only) */}
            {isAuthMode === "register" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-1 overflow-hidden"
              >
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">Roll Number (Unique ID)</label>
                <input
                  type="text"
                  required={isAuthMode === "register"}
                  disabled={isAuthLoading}
                  placeholder="e.g. CS260401"
                  value={rollInput}
                  onChange={(e) => setRollInput(e.target.value)}
                  className="w-full text-xs font-mono font-bold p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:bg-white text-slate-850 transition-all uppercase text-slate-850"
                />
              </motion.div>
            )}

            {/* Student Username */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">Student Username</label>
              <input
                type="text"
                required
                disabled={isAuthLoading}
                placeholder="e.g. student"
                value={studentUsername}
                onChange={(e) => setStudentUsername(e.target.value)}
                className="w-full text-xs font-bold p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:bg-white text-slate-850 transition-all text-slate-800"
              />
            </div>

            {/* Student Password */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">Database Passcode</label>
              <input
                type="password"
                required
                disabled={isAuthLoading}
                placeholder="••••••••"
                value={studentPassword}
                onChange={(e) => setStudentPassword(e.target.value)}
                className="w-full text-xs font-bold p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:bg-white text-slate-850 transition-all text-slate-850"
              />
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-[10px] font-mono leading-relaxed text-slate-500 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-700 font-bold">
                <ShieldAlert className="w-4 h-4 text-emerald-600" /> Database Integrity Active
              </div>
              <p>Your unique device coordinates and security block are matched against the live SQL server roster directory.</p>
            </div>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200/50 rounded-xl text-red-700 text-xs font-semibold flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                <span>{authError}</span>
              </div>
            )}

            {/* Demo Helpers Info */}
            {!isAuthLoading && isAuthMode === "login" && (
              <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/40 text-[10px] text-slate-600 font-semibold space-y-1">
                <span className="text-amber-800 font-extrabold block">🔑 DEFAULT STUDENT ACCOUNT FOR TESTING:</span>
                <div>Username: <code className="font-mono text-amber-900 bg-amber-50 px-1 rounded font-bold">student</code> • Password: <code className="font-mono text-amber-900 bg-amber-50 px-1 rounded font-bold">student123</code></div>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthLoading}
              className={`w-full text-white font-extrabold text-xs py-3 rounded-xl shadow-md transition-all active:scale-[98%] cursor-pointer flex items-center justify-center gap-1.5 border border-emerald-700/20 ${
                isAuthLoading ? "bg-slate-300 text-slate-500 border-slate-200" : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {isAuthLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-slate-400/30 border-t-emerald-600 rounded-full animate-spin"></div>
                  Verifying student account...
                </>
              ) : (
                isAuthMode === "register" ? "Create Student Account" : "Access Student Portal"
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Upper Student Card Header */}
      <div className="p-4 md:p-6 bg-slate-900 border border-emerald-500/10 text-white rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute left-0 bottom-0 translate-x-[-10%] translate-y-[20%] w-56 h-56 bg-gradient-to-tr from-emerald-500/10 to-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
        <div className="absolute right-0 top-0 translate-x-[20%] translate-y-[-20%] w-56 h-56 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
        
        <div className="flex items-center gap-4 text-left relative z-10">
          <div className="w-12 h-12 bg-gradient-to-br from-emerald-500/20 to-emerald-500/10 rounded-2xl border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-sans font-extrabold tracking-tight text-white flex items-center gap-1.5">
              {profile?.name}
              <span className="text-[10px] bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 font-mono px-2 py-0.5 rounded-full font-bold">
                Student
              </span>
            </h2>
            <div className="text-xs text-slate-300 font-mono flex items-center gap-1.5 mt-1.5 font-bold">
              <span>Roll: {profile?.rollNumber}</span>
              <span className="text-emerald-500">•</span>
              <span className="flex items-center gap-0.5 text-emerald-400">
                <Smartphone className="w-3 h-3 text-emerald-400" /> Term {profile?.deviceId.replace("device-", "").substring(0, 5)}
              </span>
            </div>
          </div>
        </div>

        {/* Device fingerprint display */}
        <div className="bg-slate-900/80 backdrop-blur-md p-3.5 rounded-2xl border border-emerald-500/20 text-left font-mono relative z-10 shadow-xs">
          <div className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest">Device Key ID (Proxy Lock)</div>
          <p className="text-xs text-emerald-400 font-extrabold tracking-wider mt-0.5">{profile?.deviceId}</p>
        </div>
      </div>

      {/* Centered Profile Card and Location Settings */}
      <div className="max-w-xl mx-auto w-full">
        
        {/* Profile Card Configuration & Sandbox simulator settings */}
        <div className="space-y-6">
          <div className="sleek-card p-5 text-left bg-white">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-4">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-800">Mock Card Credentials</h3>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleUpdateProfile(); }} className="space-y-4 text-left">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sandra Bullock"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:bg-white text-slate-800 transition-all text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">Roll Number (Unique ID)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CS260409"
                  value={rollInput}
                  onChange={(e) => setRollInput(e.target.value)}
                  className="w-full text-xs font-mono font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:bg-white text-slate-800 transition-all text-slate-800"
                />
              </div>

              {/* Coordinates Presets (For proxy classroom checks testing) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Physical GPS Verification</label>
                  <span className="text-[10px] font-mono text-emerald-600 font-bold bg-emerald-50 px-1.5 rounded">Enforced</span>
                </div>
                
                <div className="p-3 rounded-xl text-xs font-bold border border-emerald-600 bg-emerald-50/50 text-emerald-750 flex items-center justify-between">
                  <div className="flex flex-col text-left">
                    <span className="text-[10px] font-extrabold text-emerald-800">Inside Lecture Hall</span>
                    <span className="text-[9px] font-mono text-slate-500 font-medium mt-0.5">Latitude: 37.7749 • Longitude: -122.4194 (0m Offset)</span>
                  </div>
                  <span className="text-[9px] bg-emerald-600 text-white font-bold font-mono px-2 py-0.5 rounded-full uppercase tracking-wider">
                    GPS LOCK
                  </span>
                </div>

                <p className="text-[10px] text-slate-400 font-mono mt-1.5 leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-250">
                  ⚠️ Simulated Location: Active GPS verified inside classroom boundaries to fulfill attendance geofence matching rules.
                </p>
              </div>

              <button
                type="submit"
                onClick={handleUpdateProfile}
                className="w-full bg-slate-950 hover:bg-slate-900 border border-slate-800 text-white font-bold text-xs py-2.5 rounded-xl shadow-sm transition-all active:scale-[98%] cursor-pointer mb-2"
              >
                Sync Settings / Location
              </button>

              <button
                type="button"
                onClick={handleStudentLogout}
                className="w-full bg-red-50 hover:bg-red-100 text-red-650 font-bold text-xs py-2.5 rounded-xl border border-red-100 transition-colors cursor-pointer text-center"
              >
                Log Out Student Account
              </button>
            </form>
          </div>
        </div>

      </div>

      {/* Post-Scan Interactive Modal Overlay on scan completion */}
      <AnimatePresence>
        {scanResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="sleek-card w-full max-w-sm p-6 relative text-center bg-white"
            >
              <button
                onClick={() => setScanResult(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {scanResult.success ? (
                <div className="space-y-4">
                  <div className="mx-auto w-12 h-12 bg-emerald-50 text-emerald-500 rounded-full border border-emerald-100/50 flex flex-col items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 animate-bounce" />
                  </div>
                  <div className="text-center">
                    <h3 className="text-base font-bold text-emerald-700">{scanResult.title}</h3>
                    <p className="text-xs font-mono font-medium text-slate-500 leading-relaxed mt-1">
                      {scanResult.description}
                    </p>
                  </div>
                  <div className="bg-emerald-500/5 border border-emerald-200/50 p-3 rounded-2xl text-[11px] font-mono font-medium text-emerald-700 text-left space-y-1">
                    <div>✓ Name: {profile?.name}</div>
                    <div>✓ Roll: {profile?.rollNumber}</div>
                    <div>✓ Timestamp Lock: Successfully Authorized</div>
                    <div>✓ No Proxy Signature Conflicts Found</div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="mx-auto w-12 h-12 bg-rose-50 text-rose-500 rounded-full border border-rose-100/50 flex flex-col items-center justify-center">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div className="text-center">
                    <h3 className="text-base font-bold text-rose-700">{scanResult.title}</h3>
                    <p className="text-xs font-mono font-bold text-slate-500 leading-relaxed mt-1 text-left">
                      ❌ {scanResult.description}
                    </p>
                  </div>
                  <div className="bg-rose-50 border border-rose-100 p-3 rounded-2xl text-[10px] font-mono font-medium text-slate-600 text-left">
                    <span className="font-extrabold text-rose-600">Failed Validations:</span>
                    <ul className="list-disc pl-4 space-y-0.5 mt-1">
                      <li>Device fingerprint signature was checked dynamically.</li>
                      <li>Double enrollment lock block evaluated.</li>
                      <li>Geographic coordinate threshold checked.</li>
                    </ul>
                  </div>
                </div>
              )}

              <button
                onClick={() => setScanResult(null)}
                className="mt-6 w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2 rounded-xl cursor-pointer"
              >
                Done
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Class Selector & attendance mark breakdown */}
      <div className="sleek-card p-5 text-left bg-white relative overflow-hidden">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">Classrooms & Attendance Stats Monitor</h3>
              <p className="text-[10px] text-slate-400 font-mono font-medium">Select a class to view metrics and join live lectures.</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono shrink-0">Choose Class:</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-hidden focus:ring-1 focus:ring-emerald-500 font-sans shadow-xs cursor-pointer"
            >
              {classesList.length === 0 ? (
                <option value="">No classes available</option>
              ) : (
                classesList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Content detail */}
        {selectedClassId ? (() => {
          const selectedClass = classesList.find((c) => c.id === selectedClassId);
          if (!selectedClass) return null;

          const classSessions = allSessions.filter((s) => s.classId === selectedClassId);
          const presentHistory = personalHistory.filter((h) => h.classId === selectedClassId);
          const totalSessions = classSessions.length;
          const totalPresent = presentHistory.length;
          const totalAbsent = Math.max(0, totalSessions - totalPresent);
          const attendanceRate = totalSessions > 0 ? Math.round((totalPresent / totalSessions) * 100) : 100;
          
          const currActiveSession = activeSessions.find((s) => s.classId === selectedClassId);
          const isAlreadyCheckedIn = currActiveSession
            ? personalHistory.some((r) => r.sessionId === currActiveSession.id)
            : false;

          return (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Stats dashboard */}
              <div className="md:col-span-7 grid grid-cols-3 gap-3">
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center flex flex-col justify-between">
                  <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest block">Lectures</span>
                  <span className="text-lg font-extrabold text-slate-800 block my-1">{totalSessions}</span>
                  <span className="text-[9px] text-slate-400 font-mono block">Registered</span>
                </div>
                <div className="bg-emerald-50/30 p-3 rounded-2xl border border-emerald-100/30 text-center flex flex-col justify-between">
                  <span className="text-[9px] font-mono font-bold text-emerald-600/75 uppercase tracking-widest block font-bold">Present</span>
                  <span className="text-lg font-extrabold text-emerald-600 block my-1">✓ {totalPresent}</span>
                  <span className="text-[9px] text-emerald-500 font-mono block">Recorded</span>
                </div>
                <div className="bg-rose-50/30 p-3 rounded-2xl border border-rose-100/30 text-center flex flex-col justify-between">
                  <span className="text-[9px] font-mono font-bold text-rose-500 uppercase tracking-widest block font-bold">Absent</span>
                  <span className="text-lg font-extrabold text-rose-500 block my-1">✗ {totalAbsent}</span>
                  <span className="text-[9px] text-rose-400 font-mono block font-medium">Missed</span>
                </div>
                
                {/* Visual rate info */}
                <div className="col-span-3 bg-gradient-to-r from-slate-50 to-slate-100/50 p-3 rounded-2xl border border-slate-200/50 flex items-center justify-between px-4">
                  <div className="space-y-0.5 text-left">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block font-mono">My Classroom Performance</span>
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      You maintain {attendanceRate >= 75 ? "Excellent Status 🌟" : "Needs Review Status ⚠️"} rate.
                    </span>
                  </div>
                  <div className="text-right">
                    <span className={`text-base font-mono font-extrabold ${attendanceRate >= 75 ? "text-emerald-600" : "text-amber-500"}`}>
                      {attendanceRate}%
                    </span>
                    <span className="block text-[8px] font-extrabold text-slate-400 font-mono uppercase tracking-widest">Rate</span>
                  </div>
                </div>
              </div>

              {/* Action section for the selected class */}
              <div className="md:col-span-5 flex flex-col justify-center">
                {currActiveSession ? (
                  <div className="bg-emerald-50/50 border border-emerald-500/20 rounded-2xl p-4 text-center space-y-3 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-1">
                      <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
                    </div>
                    
                    <div className="space-y-1">
                      <h4 className="text-xs font-extrabold text-emerald-800 flex items-center justify-center gap-1.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Active Lecture Detected
                      </h4>
                      <p className="text-[11px] font-semibold text-slate-600">
                        {selectedClass.name} is hosting an active check-in window.
                      </p>
                    </div>

                    {isAlreadyCheckedIn ? (
                      <div className="p-2 bg-white border border-emerald-100 rounded-xl text-[11px] font-mono text-emerald-700 font-extrabold flex items-center justify-center gap-1.5 shadow-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        Attendance Marked Present!
                      </div>
                    ) : (
                      <button
                        onClick={() => handleSelfCheckIn(currActiveSession)}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-2.5 rounded-xl shadow-xs transition-all hover:shadow-xs cursor-pointer animate-pulse"
                      >
                        Join Lecture & Check-In Now
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 text-center space-y-2">
                    <div className="w-7 h-7 rounded-full bg-slate-100/80 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-slate-500">No Active Lecture</h4>
                      <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
                        The instructor has not initialized attendance for this course yet.
                      </p>
                    </div>
                    <button
                      onClick={loadProfileAndLogs}
                      className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 underline underline-offset-2 tracking-wide cursor-pointer"
                    >
                      Refresh system status
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })() : (
          <p className="text-slate-400 text-xs font-semibold py-4 text-center">No class selected. Please choose a subject above.</p>
        )}
      </div>

      {/* History log ledger */}
      <div className="sleek-card p-5 text-left bg-white">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b border-slate-100 pb-3">
          <History className="w-4 h-4 text-emerald-600" /> My Attendance History Log ({personalHistory.length})
        </h3>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 font-mono">
                <th className="py-2.5 px-3 uppercase tracking-wider font-bold">Class / Subject</th>
                <th className="py-2.5 px-3 uppercase tracking-wider font-bold">Class Code</th>
                <th className="py-2.5 px-3 uppercase tracking-wider font-bold">Date & Time Marked</th>
                <th className="py-2.5 px-3 uppercase tracking-wider font-bold">Terminal ID</th>
                <th className="py-2.5 px-3 uppercase tracking-wider font-bold">Proximity Pass</th>
                <th className="py-2.5 px-3 uppercase tracking-wider font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-slate-700 font-medium">
              {personalHistory
                .sort((a,b) => b.timestamp - a.timestamp)
                .map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-3 font-semibold text-slate-800 text-left">{log.className}</td>
                    <td className="py-3 px-3 font-mono text-left">{log.classCode}</td>
                    <td className="py-3 px-3 text-left">
                      <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                      <div className="text-[10px] font-mono text-slate-400">{new Date(log.timestamp).toLocaleTimeString()}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[10px] uppercase text-emerald-600 font-bold text-left">
                      {log.deviceId.replace("device-", "").substring(0, 8)}...
                    </td>
                    <td className="py-3 px-3 text-left">
                      {log.locationMatched ? (
                        <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded text-[10px] font-semibold border border-emerald-100">
                          Verified GPS {log.simulatedDistance ? `(${Math.round(log.simulatedDistance)}m)` : ""}
                        </span>
                      ) : (
                        <span className="text-rose-500 bg-rose-50 px-2 py-0.5 rounded text-[10px] font-semibold border border-rose-100">
                          Bypassed
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] font-bold text-emerald-600 font-mono bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-full uppercase">
                        PRESENT
                      </span>
                    </td>
                  </tr>
                ))}

              {personalHistory.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs font-mono text-slate-400">
                    No classroom attendances recorded on this profile. Scan an active QR code to register your presence!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Toast notifications portal view */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-5 right-5 z-55 flex items-center gap-2.5 px-4.5 py-3 rounded-xl shadow-lg border text-xs font-bold ${
              toast.type === "success"
                ? "bg-emerald-50 border-emerald-100 text-emerald-800"
                : toast.type === "error"
                ? "bg-rose-50 border-rose-100 text-rose-800"
                : "bg-sky-50 border-sky-100 text-sky-800"
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${toast.type === "success" ? "bg-emerald-500" : toast.type === "error" ? "bg-rose-500" : "bg-sky-500"} animate-pulse`} />
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
