import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus,
  Trash2,
  Play,
  Square,
  Users,
  QrCode,
  MapPin,
  RotateCw,
  Search,
  Download,
  GraduationCap,
  Calendar,
  Clock,
  CheckCircle,
  AlertTriangle,
  X,
  FileSpreadsheet,
  Layers,
  Database,
  UserPlus,
} from "lucide-react";
import { LocalDB } from "../db";
import { ClassEntity, SessionEntity, AttendanceRecord, RosterStudent } from "../types";
import { QRCodeDisplay } from "./QRCodeDisplay";

// Stagger animation container and child item variants
const registryContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05
    }
  }
};

const registryItemVariants = {
  hidden: { opacity: 0, scale: 0.93, y: 12 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 24
    }
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -8,
    transition: { duration: 0.18 }
  }
};

export function TeacherDashboard() {
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [sessions, setSessions] = useState<SessionEntity[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [activeSession, setActiveSession] = useState<SessionEntity | null>(null);

  // Master Roster States
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [showAddRoster, setShowAddRoster] = useState(false);
  const [rosterNameInput, setRosterNameInput] = useState("");
  const [rosterRollInput, setRosterRollInput] = useState("");
  const [rosterSearch, setRosterSearch] = useState("");

  // Manual Attendance States
  const [manualAttendanceModal, setManualAttendanceModal] = useState<{
    show: boolean;
    sessionId: string;
    sessionName: string;
  } | null>(null);
  const [manualStudentName, setManualStudentName] = useState("");
  const [manualStudentRoll, setManualStudentRoll] = useState("");

  // Toast notifications
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => prev && prev.message === message ? null : prev);
    }, 3000);
  };

  // Form states for new Class
  const [showAddClass, setShowAddClass] = useState(false);
  const [classNameInput, setClassNameInput] = useState("");
  const [classCodeInput, setClassCodeInput] = useState("");
  const [deptInput, setDeptInput] = useState("Computer Science");
  const [semesterInput, setSemesterInput] = useState("Semester 6");

  // Geofence states for Class Session Start
  const [useGeofence, setUseGeofence] = useState(true);
  const [teacherLat, setTeacherLat] = useState(37.7749);
  const [teacherLng, setTeacherLng] = useState(-122.4194);

  // Time remaining state for active session countdown
  const [timeLeft, setTimeLeft] = useState<string>("");
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(300);

  // Search and filter list
  const [selectedHistoryClass, setSelectedHistoryClass] = useState<string>("all");
  const [searchHistoryText, setSearchHistoryText] = useState<string>("");

  // Custom confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // QR Code Routing host/IP configuration
  const [hostIps, setHostIps] = useState<string[]>([]);
  const [selectedHostPrefix, setSelectedHostPrefix] = useState<string>("");

  useEffect(() => {
    loadData();
    // Fetch system local IP addresses to construct routable student scanning URLs
    fetch("/api/host-info")
      .then((res) => {
        if (!res.ok) throw new Error("Status " + res.status);
        return res.json();
      })
      .then((data: { localIps: string[]; port: number }) => {
        if (data && data.localIps) {
          setHostIps(data.localIps);
          const currentUrl = window.location.origin;
          
          // If loaded on localhost/0.0.0.0 inside teacher's browser, auto-resolve to MacBook's LAN network IP
          if (
            currentUrl.includes("localhost") || 
            currentUrl.includes("0.0.0.0") || 
            currentUrl.includes("127.0.0.1")
          ) {
            const realIp = data.localIps.find((ip: string) => ip !== "127.0.0.1" && !ip.startsWith("127."));
            if (realIp) {
              setSelectedHostPrefix(`http://${realIp}:3000`);
              return;
            }
          }
          setSelectedHostPrefix(currentUrl);
        } else {
          setSelectedHostPrefix(window.location.origin);
        }
      })
      .catch((err) => {
        console.error("Failed to detect router IP host:", err);
        setSelectedHostPrefix(window.location.origin);
      });
  }, []);

  const loadData = async () => {
    try {
      const [c, s, rec, rost, active] = await Promise.all([
        LocalDB.getClasses(),
        LocalDB.getSessions(),
        LocalDB.getRecords(),
        LocalDB.getRoster(),
        LocalDB.getActiveSessions(),
      ]);
      setClasses(c);
      setSessions(s);
      setRecords(rec);
      setRoster(rost);

      if (active.length > 0) {
        const sorted = active.sort((a, b) => b.startedAt - a.startedAt);
        setActiveSession(sorted[0]);
      } else {
        setActiveSession(null);
      }
    } catch (e: any) {
      console.error("Failed loading data", e);
    }
  };

  // Keep countdown updated
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeSession) {
      const updateTimer = () => {
        const now = Date.now();
        const diff = activeSession.expiresAt - now;
        if (diff <= 0) {
          setTimeLeft("00:00 (Expired)");
          setTimeLeftSeconds(0);
          // Auto end session in database and update
          LocalDB.endSession(activeSession.id).then(() => {
            setActiveSession(null);
            loadData();
          }).catch(console.error);
        } else {
          const mins = Math.floor(diff / 60000);
          const secs = Math.floor((diff % 60000) / 1000);
          setTimeLeft(`${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`);
          setTimeLeftSeconds(Math.floor(diff / 1000));
        }
      };

      updateTimer();
      interval = setInterval(updateTimer, 1000);
    }
    return () => clearInterval(interval);
  }, [activeSession]);

  // Read current records for the active session at rapid intervals (simulating live polling / DB change)
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeSession) {
      interval = setInterval(() => {
        LocalDB.getRecords().then(setRecords).catch(console.error);
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [activeSession]);

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classNameInput || !classCodeInput) return;

    try {
      await LocalDB.addClass({
        name: classNameInput,
        code: classCodeInput.toUpperCase(),
        department: deptInput,
        semester: semesterInput,
      });

      setClassNameInput("");
      setClassCodeInput("");
      setShowAddClass(false);
      await loadData();
      showToast("Classroom registered successfully!", "success");
    } catch (err: any) {
      showToast(err.message || "Failed to register class", "error");
    }
  };

  const handleDeleteClass = (id: string) => {
    setConfirmModal({
      show: true,
      title: "Delete Classroom",
      message: "Are you sure you want to delete this class? This will also remove all its session and attendance histories. This action is permanent.",
      onConfirm: async () => {
        try {
          await LocalDB.deleteClass(id);
          await loadData();
          showToast("Class successfully deleted.", "info");
        } catch (err: any) {
          showToast(err.message || "Failed to delete class", "error");
        }
      }
    });
  };

  const handleAddRosterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterNameInput.trim() || !rosterRollInput.trim()) {
      showToast("Please provide both Student Name and Roll Number.", "error");
      return;
    }
    const dup = roster.some(s => s.rollNumber.toUpperCase() === rosterRollInput.trim().toUpperCase());
    if (dup) {
      showToast("A student with this roll number already exists in the roster.", "error");
      return;
    }
    try {
      await LocalDB.addRosterStudent(rosterNameInput, rosterRollInput);
      setRosterNameInput("");
      setRosterRollInput("");
      setShowAddRoster(false);
      await loadData();
      showToast("Student enrolled in roster directory list!", "success");
    } catch (err: any) {
      showToast(err.message || "Failed to add roster student", "error");
    }
  };

  const handleDeleteRosterStudent = (id: string, name: string) => {
    setConfirmModal({
      show: true,
      title: "Remove Student from Roster",
      message: `Are you sure you want to remove "${name}" from the authorized Master Roster? This student will no longer be allowed to report attendance.`,
      onConfirm: async () => {
        try {
          await LocalDB.deleteRosterStudent(id);
          await loadData();
          showToast("Student deleted from roster.", "info");
        } catch (err: any) {
          showToast(err.message || "Failed to delete student", "error");
        }
      }
    });
  };

  const handleManualAttendanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAttendanceModal) return;
    if (!manualStudentRoll.trim()) {
      showToast("Please provide a valid Roll Number.", "error");
      return;
    }
    const nameToLog = manualStudentName.trim() || "Manual Entry";
    const rollToLog = manualStudentRoll.trim().toUpperCase();

    try {
      const res = await LocalDB.addManualRecord(
        manualAttendanceModal.sessionId,
        nameToLog,
        rollToLog
      );
      showToast(res.message || "Manual attendance recorded!", "success");
      
      // Reset inputs and close modal
      setManualStudentName("");
      setManualStudentRoll("");
      setManualAttendanceModal(null);
      
      // Reload stats
      await loadData();
    } catch (err: any) {
      showToast(err.message || "Failed marking manual attendance", "error");
    }
  };

  const handleStartSession = async (classId: string) => {
    try {
      const lat = useGeofence ? teacherLat : undefined;
      const lng = useGeofence ? teacherLng : undefined;
      const session = await LocalDB.startSession(classId, lat, lng);
      setActiveSession(session);
      await loadData();
      showToast("Attendance live session started!", "success");
    } catch (e: any) {
      showToast(e.message || "Could not start session.", "error");
    }
  };

  const handleForceEndSession = async () => {
    if (activeSession) {
      try {
        await LocalDB.endSession(activeSession.id);
        setActiveSession(null);
        await loadData();
        showToast("Live session suspended and archived.", "info");
      } catch (e: any) {
        showToast(e.message || "Could not end session.", "error");
      }
    }
  };

  const handleRegenerateQR = async () => {
    if (!activeSession) return;
    try {
      const session = await LocalDB.startSession(activeSession.classId, activeSession.locationLat, activeSession.locationLng);
      setActiveSession(session);
      await loadData();
      showToast("Dynamic signature regenerated and counter refreshed!", "success");
    } catch (e: any) {
      showToast(e.message, "error");
    }
  };

  const handleExportCSV = (sessionExport: SessionEntity) => {
    const sessionRecords = records.filter((r) => r.sessionId === sessionExport.id);
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "QR Code Attendance Registry Log\n";
    csvContent += `Class,${sessionExport.className} (${sessionExport.classCode})\n`;
    csvContent += `Started At,${new Date(sessionExport.startedAt).toLocaleString()}\n`;
    csvContent += `Total Checked-In Present,${sessionRecords.length}\n\n`;
    csvContent += "Record ID,Student Name,Roll Number,Timestamp,Device Identity,Anti-Proxy Geofence Matched,Simulated Offset (m)\n";

    sessionRecords.forEach((r) => {
      const row = [
        r.id,
        `"${r.studentName}"`,
        r.studentRoll,
        new Date(r.timestamp).toISOString(),
        r.deviceId,
        r.locationMatched ? "YES" : "NO",
        r.simulatedDistance ? Math.round(r.simulatedDistance) : "N/A"
      ].join(",");
      csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Attendance_${sessionExport.classCode}_${new Date(sessionExport.startedAt).toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleResetDatabase = () => {
    setConfirmModal({
      show: true,
      title: "Reset Database Settings",
      message: "Are you sure you want to reset the database? This will wipe all current live sessions, roster enrollments, and check-in histories, restoring factory defaults.",
      onConfirm: async () => {
        try {
          await LocalDB.resetDB();
          await loadData();
          showToast("Database successfully reset and seeded!", "success");
        } catch (e: any) {
          showToast(e.message || "Failed to reset database", "error");
        }
      }
    });
  };

  // Dynamic values for QR code validation
  // Syntax: URL containing qr=QR_ATTENDANCE:sessionId:securityToken:expiresAt
  const qrStringValue = activeSession
    ? `${selectedHostPrefix || window.location.origin}/?qr=QR_ATTENDANCE:${activeSession.id}:${activeSession.securityToken}:${activeSession.expiresAt}`
    : "";

  const activeSessionRecords = activeSession
    ? records.filter((r) => r.sessionId === activeSession.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Upper Status Block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 md:p-6 bg-slate-900 border border-pink-500/10 text-white rounded-3xl shadow-xl overflow-hidden relative">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-gradient-to-tr from-pink-500/10 to-emerald-500/10 rounded-full blur-2xl pointer-events-none"></div>
        <div className="absolute left-0 bottom-0 translate-x-[-15%] translate-y-[20%] w-64 h-64 bg-pink-500/5 rounded-full blur-2xl pointer-events-none"></div>
        
        <div className="relative z-10 text-left">
          <h1 className="text-2xl md:text-3xl font-sans font-extrabold tracking-tight">
            QR Code <span className="bg-gradient-to-r from-pink-400 to-emerald-500 bg-clip-text text-transparent">Attendance</span> System
          </h1>
          <p className="text-slate-350 text-sm mt-1 max-w-xl font-medium">
            Create academic courses and start dynamic check-in sessions. Generate offline validation QR codes secured against student proxies.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0 relative z-10">
          <button
            onClick={() => setShowAddClass(true)}
            className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-500 active:scale-95 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-md shadow-sky-600/15 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Class
          </button>
        </div>
      </div>

      {/* Grid: First layer is Active Class session if any, alongside the Classes list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Active Session Display */}
        <div className="lg:col-span-7 space-y-6">
          <AnimatePresence mode="popLayout">
            {activeSession ? (
              <motion.div
                key="active-session"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="sleek-card p-6 relative overflow-hidden"
              >
                {/* Active Indicator Pulse */}
                <div className="absolute top-6 right-6 flex items-center gap-2">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                  <span className="text-xs font-bold text-emerald-600 uppercase font-mono">Live Session</span>
                </div>

                <div className="flex items-start gap-4">
                  <div className="p-3.5 bg-sky-50 text-sky-600 rounded-2xl border border-sky-100/50">
                    <QrCode className="w-6 h-6" />
                  </div>
                  <div className="text-left">
                    <h2 className="text-lg font-sans font-extrabold text-slate-900 tracking-tight">
                      {activeSession.className}
                    </h2>
                    <p className="text-sm font-mono text-sky-600 font-bold mt-0.5">
                      Class Code: {activeSession.classCode}
                    </p>
                  </div>
                </div>

                {/* Main QR Display Block with design-defined gradient */}
                <div className="mt-6 flex flex-col md:flex-row items-center gap-6 p-5 rounded-2xl qr-container">
                  <div className="shrink-0 p-2.5 bg-white rounded-xl shadow-md">
                    <QRCodeDisplay
                      value={qrStringValue}
                      size={180}
                      label={activeSession.securityToken}
                    />
                  </div>
                  <div className="flex-1 space-y-4 text-center md:text-left">
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-slate-300 font-bold uppercase tracking-wider">
                        Session Countdown Window
                      </div>
                      <div className="flex items-center justify-center md:justify-start gap-2">
                        <Clock className={`w-5 h-5 ${timeLeftSeconds < 60 ? 'text-rose-400 animate-pulse' : 'text-sky-300'}`} />
                        <span className={`text-2xl font-mono font-extrabold tracking-tight ${timeLeftSeconds < 60 ? 'text-rose-400' : 'text-slate-100'}`}>
                          {timeLeft}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-200 space-y-1 rounded-xl bg-slate-900/40 backdrop-blur-md p-3.5 border border-white/10 text-left">
                      <span className="font-bold text-sky-300 block">Student Proxy Defense Active:</span>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
                        <li>Dynamic Anti-tamper verification signature code.</li>
                        <li>Expiration enforced locally inside QR content parameters.</li>
                        <li>Blocks multiple roll check-ins from matching physical device fingerprints.</li>
                        {activeSession.locationLat && (
                          <li className="text-sky-300 font-semibold">GPS classroom distance tracking required within 100 meters.</li>
                        )}
                      </ul>
                    </div>

                    <div className="bg-slate-950/70 border border-amber-500/20 rounded-xl p-3.5 text-left space-y-2.5">
                      <div className="flex items-center gap-1.5 text-amber-300 text-[11px] font-bold uppercase font-mono tracking-wider">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        Wi-Fi Router Connectivity Info
                      </div>
                      <p className="text-[10px] text-slate-300 leading-relaxed font-sans">
                        To support school scans, the QR code must route to your laptop's Wi-Fi network IP (instead of local loopbacks like <code className="bg-slate-900 text-amber-400 px-1 py-0.5 rounded font-mono font-medium">localhost</code> or <code className="bg-slate-900 text-amber-400 px-1 py-0.5 rounded font-mono font-medium">0.0.0.0</code>).
                      </p>
                      
                      <div className="space-y-1">
                        <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                          Active QR URL Prefix Path
                        </label>
                        <input
                          type="text"
                          value={selectedHostPrefix}
                          onChange={(e) => setSelectedHostPrefix(e.target.value)}
                          placeholder="e.g., http://192.168.1.15:3000"
                          className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 font-mono focus:ring-1 focus:ring-sky-500 focus:outline-hidden"
                        />
                      </div>
                      
                      {hostIps.length > 0 && (
                        <div className="space-y-1">
                          <span className="block text-[9px] text-slate-400 font-bold uppercase font-mono tracking-wider">
                            Detected Network IPv4 Address Options:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {hostIps.map((ip) => {
                              const hostVal = `http://${ip}:3000`;
                              return (
                                <button
                                  key={ip}
                                  type="button"
                                  onClick={() => setSelectedHostPrefix(hostVal)}
                                  className={`text-[10px] font-mono px-2 py-1 rounded transition-all cursor-pointer ${
                                    selectedHostPrefix === hostVal
                                      ? "bg-sky-600/30 text-sky-300 border border-sky-400/40 font-bold"
                                      : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
                                  }`}
                                >
                                  {ip} (Port 3000)
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                      <button
                        onClick={handleRegenerateQR}
                        className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/15 text-white border border-white/10 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer"
                        title="Invalidates old barcode and starts fresh 5 minute countdown"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-sky-300" /> Refresh Barcode
                      </button>
                      <button
                        onClick={() => handleExportCSV(activeSession)}
                        className="inline-flex items-center gap-1.5 bg-emerald-600/90 hover:bg-emerald-600 text-white border border-emerald-500 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer"
                        title="Export current active session's check-ins as a CSV spreadsheet"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-white" /> Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualAttendanceModal({
                          show: true,
                          sessionId: activeSession.id,
                          sessionName: activeSession.className
                        })}
                        className="inline-flex items-center gap-1.5 bg-indigo-600/95 hover:bg-indigo-600 text-white border border-indigo-500 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer"
                        title="Manually log a student present for this lecture session"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-white" /> Manual Check-In
                      </button>
                      <button
                        onClick={handleForceEndSession}
                        className="inline-flex items-center gap-1.5 bg-rose-500/20 border border-rose-500/25 text-rose-300 hover:bg-rose-500/30 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5" /> Stop Session
                      </button>
                    </div>
                  </div>
                </div>

                {/* Arriving Students list */}
                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-slate-500" /> Checked-In Present ({activeSessionRecords.length})
                    </h3>
                    <span className="text-[11px] font-mono font-medium text-slate-400">Live Updating...</span>
                  </div>

                  <div className="max-h-60 overflow-y-auto pr-1 space-y-2">
                    <AnimatePresence>
                      {activeSessionRecords.length === 0 ? (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="text-center py-6 text-xs text-slate-400 font-mono"
                        >
                          Waiting for students to scan and mark attendance...
                        </motion.div>
                      ) : (
                        <motion.div
                          variants={registryContainerVariants}
                          initial="hidden"
                          animate="show"
                          className="space-y-2 pointer-events-auto"
                        >
                          {activeSessionRecords
                            .sort((a, b) => b.timestamp - a.timestamp)
                            .map((record) => {
                              const isNew = Date.now() - record.timestamp < 15000;
                              return (
                                <motion.div
                                  key={record.id}
                                  layout="position"
                                  variants={registryItemVariants}
                                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                  className={`flex items-center justify-between p-3 rounded-xl border transition-all duration-300 ${
                                    isNew
                                      ? "bg-emerald-50/90 border-emerald-300 ring-2 ring-emerald-400/20 shadow-md shadow-emerald-500/5"
                                      : "bg-slate-50 border-slate-200/50 hover:bg-slate-100/50"
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center transition-all ${
                                      isNew 
                                        ? "bg-emerald-500 text-white border-emerald-400 animate-bounce" 
                                        : "bg-emerald-150 text-emerald-600 border-emerald-200/40"
                                    }`}>
                                      ✓
                                    </div>
                                    <div className="text-left">
                                      <div className="flex items-center gap-2">
                                        <div className="text-xs font-semibold text-slate-800">{record.studentName}</div>
                                        {isNew && (
                                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold font-mono tracking-wider bg-emerald-500 text-white animate-pulse">
                                            <span className="w-1 h-1 bg-white rounded-full"></span>
                                            NEW
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-500 font-semibold">
                                        Roll: {record.studentRoll} • Device Locked
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="text-[10px] font-mono text-slate-500 font-medium">
                                      {new Date(record.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                    </div>
                                    {record.simulatedDistance !== undefined && (
                                      <span className={`inline-flex items-center text-[9px] font-semibold px-1.5 rounded border mt-0.5 ${
                                        isNew 
                                          ? "text-emerald-700 bg-emerald-100/60 border-emerald-200" 
                                          : "text-emerald-600 bg-emerald-50 border-emerald-100"
                                      }`}>
                                        <MapPin className="w-2 h-2 mr-0.5" />
                                        {Math.round(record.simulatedDistance)}m proxy-check pass
                                      </span>
                                    )}
                                  </div>
                                </motion.div>
                              );
                            })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="no-active-session"
                className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-8 flex flex-col items-center justify-center text-center min-h-[300px]"
              >
                <div className="p-4 bg-slate-100 text-slate-400 rounded-full mb-3 border border-slate-200/50">
                  <Clock className="w-8 h-8" />
                </div>
                <h3 className="text-base font-bold text-slate-800">No Active Attendance Session</h3>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  Ready to check credentials and mark student cards? Select one of your registered classroom courses below to start a 5-minute timed QR stream.
                </p>
                
                {/* Embedded quick setup info */}
                <div className="mt-4 p-3 bg-white border border-slate-200/80 rounded-2xl text-left text-xs max-w-md">
                  <div className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1 text-xs">
                    <MapPin className="w-3.5 h-3.5 text-sky-600" />
                    School Location Settings (Anti-Proxy Geofence)
                  </div>
                  <div className="flex items-center gap-3 mt-1.5">
                    <label className="flex items-center gap-1.5 text-slate-600 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useGeofence}
                        onChange={(e) => setUseGeofence(e.target.checked)}
                        className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      Enable GPS validation
                    </label>
                  </div>
                  {useGeofence && (
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <div>
                        <label className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">Simulator Lat</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={teacherLat}
                          onChange={(e) => setTeacherLat(parseFloat(e.target.value))}
                          className="w-full text-xs font-mono p-1 border border-slate-200 rounded bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">Simulator Lng</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={teacherLng}
                          onChange={(e) => setTeacherLng(parseFloat(e.target.value))}
                          className="w-full text-xs font-mono p-1 border border-slate-200 rounded bg-slate-50"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Classes List Slider */}
        <div className="lg:col-span-5 space-y-4 text-left">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <GraduationCap className="w-5 h-5 text-sky-600" /> Classrooms ({classes.length})
            </h2>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {classes.map((cls) => {
              const isClassActive = activeSession?.classId === cls.id;
              return (
                <div
                  key={cls.id}
                  className={`bg-white border rounded-2xl p-4 transition-all duration-200 ${
                    isClassActive
                      ? "border-sky-200 shadow-sm ring-1 ring-sky-500/20 bg-sky-50/10"
                      : "border-slate-100 hover:border-slate-200 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold font-mono tracking-wider bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full uppercase border border-slate-200/50">
                        {cls.department}
                      </span>
                      <h3 className="text-sm font-bold text-slate-800 mt-1">{cls.name}</h3>
                      <div className="text-xs text-slate-500 font-medium font-mono mt-0.5">
                        {cls.code} • {cls.semester}
                      </div>
                    </div>

                    <div className="flex gap-1">
                      {isClassActive ? (
                        <span className="inline-flex items-center justify-center text-xs font-bold text-emerald-600 bg-emerald-100/50 border border-emerald-250 h-8 px-3 rounded-xl font-mono">
                          ACTIVE
                        </span>
                      ) : (
                        <button
                          onClick={() => handleStartSession(cls.id)}
                          disabled={!!activeSession}
                          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            activeSession
                              ? "bg-slate-100 text-slate-400 border border-slate-200/50 cursor-not-allowed"
                              : "bg-sky-50 border border-sky-100 text-sky-600 hover:bg-sky-100"
                          }`}
                          title={activeSession ? "End previous session first" : "Start timed attendance code"}
                        >
                          <Play className="w-3.5 h-3.5" /> Start Code
                        </button>
                      )}
                      
                      <button
                        onClick={() => handleDeleteClass(cls.id)}
                        className="w-8 h-8 rounded-xl border border-rose-100 text-rose-500 hover:bg-rose-50 flex items-center justify-center transition-all"
                        title="Remove Class"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {classes.length === 0 && (
              <div className="text-center py-8 bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-slate-400 text-xs font-mono">
                No classes registered yet. Create one!
              </div>
            )}
          </div>

          {/* Authorized Student Directory Roster */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4.5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-sky-600" /> Authorized Student Roster ({roster.length})
                </h3>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">Only listed students' attendance can be recorded</p>
              </div>
              <button
                onClick={() => setShowAddRoster(!showAddRoster)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 bg-sky-50 border border-sky-100 py-1.5 px-3 rounded-lg hover:bg-sky-100 transition-all cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Student
              </button>
            </div>

            {/* Inline Add Student Form */}
            <AnimatePresence>
              {showAddRoster && (
                <motion.form
                  onSubmit={handleAddRosterStudent}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-3 bg-slate-50 p-3 rounded-xl border border-slate-200 overflow-hidden"
                >
                  <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest font-mono">Register New Student</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Student Name"
                      value={rosterNameInput}
                      onChange={(e) => setRosterNameInput(e.target.value)}
                      className="text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:outline-hidden font-semibold text-slate-705"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Roll Number"
                      value={rosterRollInput}
                      onChange={(e) => setRosterRollInput(e.target.value)}
                      className="text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:outline-hidden font-mono font-bold text-slate-705"
                    />
                  </div>
                  <div className="flex justify-end gap-2 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddRoster(false);
                        setRosterNameInput("");
                        setRosterRollInput("");
                      }}
                      className="px-2.5 py-1 text-[10px] font-bold border border-slate-200 rounded-lg text-slate-505 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 text-[10px] font-bold bg-sky-600 rounded-lg text-white hover:bg-sky-505 cursor-pointer"
                    >
                      Save Enroll
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Search filter input */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search roster by roll or name..."
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:bg-white focus:outline-hidden font-bold text-slate-700"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>

            {/* Scrollable List */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {roster
                .filter(
                  (s) =>
                    s.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
                    s.rollNumber.toLowerCase().includes(rosterSearch.toLowerCase())
                )
                .map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between p-2 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                  >
                    <div className="text-left">
                      <span className="text-xs font-bold text-slate-805">{student.name}</span>
                      <span className="text-[10px] font-mono text-sky-600 bg-sky-50 border border-sky-100 font-bold px-2 py-0.5 rounded-full ml-2">
                        {student.rollNumber}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRosterStudent(student.id, student.name)}
                      className="p-1 rounded-lg text-rose-505 hover:bg-rose-50 active:scale-90 text-rose-500 transition-all cursor-pointer"
                      title="Deregister Student"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

              {roster.filter(
                (s) =>
                  s.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
                  s.rollNumber.toLowerCase().includes(rosterSearch.toLowerCase())
              ).length === 0 && (
                <div className="text-center py-4 text-slate-405 font-mono text-[11px]">
                  No matching registered student records.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pop-up Overlay component: Add Class form */}
      <AnimatePresence>
        {showAddClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="sleek-card w-full max-w-md p-6 relative bg-white"
            >
              <button
                onClick={() => setShowAddClass(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
                <div className="p-2 bg-sky-50 rounded-xl text-sky-600 border border-sky-100/50">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Add Academic Course</h3>
                  <p className="text-[11px] text-slate-505 font-mono">Create an offline classroom register</p>
                </div>
              </div>

              <form onSubmit={handleAddClass} className="space-y-4 mt-4 text-left">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1 font-mono">Course Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CS-351 Advanced Software Engineering"
                    value={classNameInput}
                    onChange={(e) => setClassNameInput(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all text-slate-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1 font-mono">Course Code</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. CS-351"
                      value={classCodeInput}
                      onChange={(e) => setClassCodeInput(e.target.value)}
                      className="w-full text-xs font-mono font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1 font-mono">Academic Term</label>
                    <select
                      value={semesterInput}
                      onChange={(e) => setSemesterInput(e.target.value)}
                      className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all text-slate-800"
                    >
                      <option>Semester 1</option>
                      <option>Semester 2</option>
                      <option>Semester 3</option>
                      <option>Semester 4</option>
                      <option>Semester 5</option>
                      <option>Semester 6</option>
                      <option>Semester 7</option>
                      <option>Semester 8</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1 font-mono">Department Branch</label>
                  <select
                    value={deptInput}
                    onChange={(e) => setDeptInput(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all text-slate-800"
                  >
                    <option>Computer Science</option>
                    <option>Mathematics</option>
                    <option>Physics & Electronics</option>
                    <option>Business & Economics</option>
                    <option>Electrical Engineering</option>
                  </select>
                </div>

                <div className="flex gap-2 pt-4 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAddClass(false)}
                    className="bg-white text-slate-600 hover:bg-slate-100 px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-sky-600 hover:bg-sky-505 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md shadow-sky-600/15 cursor-pointer transition-all"
                  >
                    Register Classroom
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Historical Ledger Section */}
      <div className="sleek-card p-6 text-left">
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-4 gap-4">
          <div className="text-left">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <Calendar className="w-5 h-5 text-sky-600" /> Historical Attendance Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">Review completed registries and export offline backups</p>
          </div>

          {/* Filters and search */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <input
                type="text"
                placeholder="Search..."
                value={searchHistoryText}
                onChange={(e) => setSearchHistoryText(e.target.value)}
                className="w-48 pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:bg-white focus:outline-hidden font-bold text-slate-700"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>

            <select
              value={selectedHistoryClass}
              onChange={(e) => setSelectedHistoryClass(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden font-bold text-slate-700 cursor-pointer"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500">
                <th className="py-3 px-4 font-bold font-mono uppercase tracking-wider">Date & Time</th>
                <th className="py-3 px-4 font-bold font-mono uppercase tracking-wider">Classroom</th>
                <th className="py-3 px-4 font-bold font-mono uppercase tracking-wider">Code Signature</th>
                <th className="py-3 px-4 font-bold font-mono uppercase tracking-wider text-center">Registrar Count</th>
                <th className="py-3 px-4 font-bold font-mono uppercase tracking-wider">Status</th>
                <th className="py-3 px-4 font-bold font-mono uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-medium text-slate-700">
              {sessions
                .filter((s) => s.id !== activeSession?.id) // omit active session from history table
                .filter((s) => selectedHistoryClass === "all" || s.classId === selectedHistoryClass)
                .filter((s) => {
                  if (!searchHistoryText) return true;
                  const query = searchHistoryText.toLowerCase();
                  return s.className.toLowerCase().includes(query) || s.classCode.toLowerCase().includes(query) || s.id.includes(query);
                })
                .sort((a, b) => b.startedAt - a.startedAt)
                .map((s) => {
                  const subRecords = records.filter((r) => r.sessionId === s.id);
                  const isExpired = Date.now() > s.expiresAt;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">
                          {new Date(s.startedAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {new Date(s.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{s.className}</div>
                        <div className="text-[10px] font-mono text-slate-500">{s.classCode}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <code className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200/50 font-bold">
                          {s.securityToken}
                        </code>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 text-slate-800 bg-slate-100 py-1 px-2.5 rounded-full font-mono text-xs font-bold border border-slate-200">
                          <Users className="w-3 h-3 text-slate-500" /> {subRecords.length} present
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {isExpired ? (
                          <span className="inline-flex items-center text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full font-mono">
                            ARCHIVED
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[10px] font-bold text-rose-500 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-full font-mono">
                            SUSPENDED
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setManualAttendanceModal({
                              show: true,
                              sessionId: s.id,
                              sessionName: s.className
                            })}
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 bg-transparent py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            title="Manually log attendance for a student for this specific past lecture"
                          >
                            <UserPlus className="w-3.5 h-3.5" /> Log Check-In
                          </button>
                          <button
                             onClick={() => handleExportCSV(s)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 hover:text-sky-800 hover:bg-sky-50 border border-transparent hover:border-sky-100 bg-transparent py-1.5 px-3 rounded-lg transition-all cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" /> CSV Export
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {sessions.filter((s) => s.id !== activeSession?.id).length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-400 font-mono">
                    No historical logs captured yet. Complete an attendance session to populate this ledger.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reset System Database at Page Bottom */}
      <div className="p-5 bg-slate-100 rounded-3xl border border-slate-200/60 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-500" />
            System Maintenance
          </h4>
          <p className="text-xs text-slate-500 font-semibold leading-relaxed">
            Need to clear current lectures, student profiles, and attendance logs? You can restore the database to its pristine default seed state.
          </p>
        </div>
        <button
          onClick={handleResetDatabase}
          className="inline-flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-700 transition-all cursor-pointer whitespace-nowrap"
          title="Reset to default seed data"
        >
          <Database className="w-3.5 h-3.5 text-slate-400" /> Reset System Database
        </button>
      </div>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmModal && confirmModal.show && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl border border-slate-100 shadow-2xl p-6 max-w-md w-full text-left relative overflow-hidden"
            >
              <div className="flex items-start gap-4">
                <div className="p-3 bg-rose-50 rounded-2xl text-rose-500 shrink-0">
                  <AlertTriangle className="w-6 h-6 border-transparent" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-slate-900 font-sans tracking-tight">
                    {confirmModal.title}
                  </h3>
                  <p className="text-sm text-slate-500 leading-relaxed font-medium">
                    {confirmModal.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-250 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmModal.onConfirm();
                    setConfirmModal(null);
                  }}
                  className="px-4 py-2 text-sm font-bold text-white bg-rose-600 hover:bg-rose-500 active:scale-95 rounded-xl transition-all shadow-md shadow-rose-600/10 cursor-pointer"
                >
                  Confirm Action
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Manual Attendance Entry Modal */}
      <AnimatePresence>
        {manualAttendanceModal && manualAttendanceModal.show && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl border border-slate-100 shadow-2xl p-6 max-w-md w-full text-left relative overflow-hidden"
            >
              <div className="flex items-start gap-4 mb-4">
                <div className="p-3 bg-indigo-50 rounded-2xl text-indigo-600 shrink-0">
                  <UserPlus className="w-6 h-6 border-transparent" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-slate-900 font-sans tracking-tight">
                    Manual Attendance Logger
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Session: <span className="text-slate-800 font-bold">{manualAttendanceModal.sessionName}</span>
                  </p>
                </div>
              </div>

              <form onSubmit={handleManualAttendanceSubmit} className="space-y-4">
                {/* Roster Lookup Dropdown if roster has students */}
                {roster.length > 0 && (
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                      Quick Fill from Registered Roster
                    </label>
                    <select
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          const [name, roll] = val.split("||");
                          setManualStudentName(name);
                          setManualStudentRoll(roll);
                        } else {
                          setManualStudentName("");
                          setManualStudentRoll("");
                        }
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-semibold focus:ring-1 focus:ring-indigo-500 focus:outline-hidden cursor-pointer"
                    >
                      <option value="">-- Choose a registered student to auto-fill --</option>
                      {roster.map((s) => (
                        <option key={s.id} value={`${s.name}||${s.rollNumber}`}>
                          {s.name} ({s.rollNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Student Name */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    value={manualStudentName}
                    onChange={(e) => setManualStudentName(e.target.value)}
                    placeholder="e.g., Avery Chen"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-semibold focus:ring-1 focus:ring-indigo-500 focus:outline-hidden"
                  />
                </div>

                {/* Roll Number */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                    Roll Number / Registration ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualStudentRoll}
                    onChange={(e) => setManualStudentRoll(e.target.value)}
                    placeholder="e.g., CS260401"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-mono font-bold uppercase focus:ring-1 focus:ring-indigo-500 focus:outline-hidden"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 mt-6 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setManualStudentName("");
                      setManualStudentRoll("");
                      setManualAttendanceModal(null);
                    }}
                    className="px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer"
                  >
                    Log Student Present
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
