import express from "express";
import path from "path";
import os from "os";
import Database from "better-sqlite3";
import { createServer as createViteServer } from "vite";

// Initialize SQLite database
const db = new Database("attendance.db");

// Configure DB tables
db.exec(`
  CREATE TABLE IF NOT EXISTS classes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    department TEXT NOT NULL,
    semester TEXT NOT NULL,
    createdDate TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    classId TEXT NOT NULL,
    className TEXT NOT NULL,
    classCode TEXT NOT NULL,
    startedAt INTEGER NOT NULL,
    expiresAt INTEGER NOT NULL,
    isActive INTEGER NOT NULL,
    securityToken TEXT NOT NULL,
    locationLat REAL,
    locationLng REAL,
    FOREIGN KEY(classId) REFERENCES classes(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY,
    sessionId TEXT NOT NULL,
    classId TEXT NOT NULL,
    className TEXT NOT NULL,
    classCode TEXT NOT NULL,
    studentName TEXT NOT NULL,
    studentRoll TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    deviceId TEXT NOT NULL,
    locationMatched INTEGER NOT NULL,
    simulatedDistance REAL,
    ipAddress TEXT,
    FOREIGN KEY(sessionId) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY(classId) REFERENCES classes(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS roster (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    rollNumber TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    rollNumber TEXT UNIQUE
  );
`);

// Safe inline database migration to add ipAddress column if it does not yet exist
try {
  db.exec("ALTER TABLE records ADD COLUMN ipAddress TEXT;");
  console.log("SQLite Migration successfully completed: Added ipAddress field to existing records.");
} catch (_) {
  // Column already exists, safe to ignore
}

// Helper mock data arrays to preseed db if empty
const DEFAULT_CLASSES = [
  {
    id: "class-1",
    name: "CS-351 Advanced Software Engineering",
    code: "CS-351",
    department: "Computer Science",
    semester: "Semester 6",
    createdDate: "2026-05-10",
  },
  {
    id: "class-2",
    name: "CS-403 Distributed Systems & Cloud",
    code: "CS-403",
    department: "Computer Science",
    semester: "Semester 8",
    createdDate: "2026-05-12",
  },
  {
    id: "class-3",
    name: "MTH-220 Probability & Applied Statistics",
    code: "MTH-220",
    department: "Mathematics",
    semester: "Semester 4",
    createdDate: "2026-05-15",
  },
];

const DEFAULT_ROSTER = [
  { id: "roster-1", name: "Avery Chen", rollNumber: "CS260401" },
  { id: "roster-2", name: "Marcus Vance", rollNumber: "CS260405" },
  { id: "roster-3", name: "Sandra Bullock", rollNumber: "CS260409" },
  { id: "roster-4", name: "John Doe", rollNumber: "CS260410" },
  { id: "roster-5", name: "Jane Smith", rollNumber: "CS260411" },
];

const DEFAULT_SESSIONS = [
  {
    id: "old-sess-1",
    classId: "class-1",
    className: "CS-351 Advanced Software Engineering",
    classCode: "CS-351",
    startedAt: Date.now() - 3600000 * 24,
    expiresAt: Date.now() - 3600000 * 24 + 300000,
    isActive: 0,
    securityToken: "TOKEN-OLD-1",
  },
  {
    id: "old-sess-2",
    classId: "class-2",
    className: "CS-403 Distributed Systems & Cloud",
    classCode: "CS-403",
    startedAt: Date.now() - 3600000 * 48,
    expiresAt: Date.now() - 3600000 * 48 + 300000,
    isActive: 0,
    securityToken: "TOKEN-OLD-2",
  },
];

const DEFAULT_RECORDS = [
  {
    id: "rec-1",
    sessionId: "old-sess-1",
    classId: "class-1",
    className: "CS-351 Advanced Software Engineering",
    classCode: "CS-351",
    studentName: "Avery Chen",
    studentRoll: "CS260401",
    timestamp: Date.now() - 3600000 * 24,
    deviceId: "device-sim-1",
    locationMatched: 1,
    simulatedDistance: 5.4,
  },
  {
    id: "rec-2",
    sessionId: "old-sess-1",
    classId: "class-1",
    className: "CS-351 Advanced Software Engineering",
    classCode: "CS-351",
    studentName: "Marcus Vance",
    studentRoll: "CS260405",
    timestamp: Date.now() - 3600000 * 24 + 120000,
    deviceId: "device-sim-2",
    locationMatched: 1,
    simulatedDistance: 12.2,
  },
  {
    id: "rec-3",
    sessionId: "old-sess-2",
    classId: "class-2",
    className: "CS-403 Distributed Systems & Cloud",
    classCode: "CS-403",
    studentName: "Avery Chen",
    studentRoll: "CS260401",
    timestamp: Date.now() - 3600000 * 48,
    deviceId: "device-sim-1",
    locationMatched: 1,
    simulatedDistance: 8.9,
  },
];

function seedDB() {
  const classCount = db.prepare("SELECT COUNT(*) as count FROM classes").get() as { count: number };
  if (classCount.count === 0) {
    const insertClass = db.prepare("INSERT INTO classes (id, name, code, department, semester, createdDate) VALUES (?, ?, ?, ?, ?, ?)");
    for (const c of DEFAULT_CLASSES) {
      insertClass.run(c.id, c.name, c.code, c.department, c.semester, c.createdDate);
    }

    const insertRoster = db.prepare("INSERT OR IGNORE INTO roster (id, name, rollNumber) VALUES (?, ?, ?)");
    for (const r of DEFAULT_ROSTER) {
      insertRoster.run(r.id, r.name, r.rollNumber);
    }

    const insertSession = db.prepare("INSERT INTO sessions (id, classId, className, classCode, startedAt, expiresAt, isActive, securityToken) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    for (const s of DEFAULT_SESSIONS) {
      insertSession.run(s.id, s.classId, s.className, s.classCode, s.startedAt, s.expiresAt, s.isActive, s.securityToken);
    }

    const insertRecord = db.prepare("INSERT INTO records (id, sessionId, classId, className, classCode, studentName, studentRoll, timestamp, deviceId, locationMatched, simulatedDistance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    for (const r of DEFAULT_RECORDS) {
      insertRecord.run(r.id, r.sessionId, r.classId, r.className, r.classCode, r.studentName, r.studentRoll, r.timestamp, r.deviceId, r.locationMatched, r.simulatedDistance);
    }
    console.log("Database seeded successfully with default values.");
  }

  // Seed default credentials if users table has no rows
  const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
  if (userCount.count === 0) {
    db.prepare("INSERT INTO users (id, username, password, role, name, rollNumber) VALUES (?, ?, ?, ?, ?, ?)")
      .run("user-teacher-1", "teacher", "admin123", "teacher", "Console Instructor", null);
    db.prepare("INSERT INTO users (id, username, password, role, name, rollNumber) VALUES (?, ?, ?, ?, ?, ?)")
      .run("user-student-1", "student", "student123", "student", "Avery Chen", "CS260401");
    console.log("Database seeded successfully with default teacher and student credentials.");
  }
}

seedDB();

// Distance helper using Haversine formula
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth's radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Client Routes

  // Authentication Endpoints
  app.post("/api/auth/register", (req, res) => {
    try {
      const { username, password, role, name, rollNumber } = req.body;
      
      if (!username || !password || !role || !name) {
        return res.status(400).json({ error: "All fields (username, password, role, name) are required." });
      }

      const cleanRole = role.toLowerCase();
      if (cleanRole === "student" && !rollNumber) {
        return res.status(400).json({ error: "Roll number is required for students." });
      }

      // Check if username already exists
      const existingUser = db.prepare("SELECT * FROM users WHERE username = ?").get(username.trim().toLowerCase());
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists." });
      }

      // Check if roll number already exists for another student
      if (cleanRole === "student") {
        const existingRoll = db.prepare("SELECT * FROM users WHERE rollNumber = ?").get(rollNumber.trim().toUpperCase());
        if (existingRoll) {
          return res.status(400).json({ error: "Roll number is already registered under another account." });
        }
      }

      const id = "user-" + Date.now();
      const normUsername = username.trim().toLowerCase();
      const normRollNumber = cleanRole === "student" ? rollNumber.trim().toUpperCase() : null;

      // Insert into users table
      db.prepare("INSERT INTO users (id, username, password, role, name, rollNumber) VALUES (?, ?, ?, ?, ?, ?)")
        .run(id, normUsername, password, cleanRole, name.trim(), normRollNumber);

      // If they are a student, automatically add them to the master roster too!
      if (cleanRole === "student") {
        const rId = "roster-" + Date.now();
        db.prepare("INSERT OR IGNORE INTO roster (id, name, rollNumber) VALUES (?, ?, ?)")
          .run(rId, name.trim(), normRollNumber);
      }

      res.json({
        success: true,
        user: {
          id,
          username: normUsername,
          role: cleanRole,
          name: name.trim(),
          rollNumber: normRollNumber
        }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/auth/login", (req, res) => {
    try {
      const { username, password, role } = req.body;

      if (!username || !password || !role) {
        return res.status(400).json({ error: "Username, password and role are required." });
      }

      const user = db.prepare("SELECT * FROM users WHERE LOWER(username) = ? AND password = ? AND LOWER(role) = ?")
        .get(username.trim().toLowerCase(), password, role.trim().toLowerCase()) as any;

      if (!user) {
        return res.status(401).json({ error: "Invalid username, password or role selection." });
      }

      res.json({
        success: true,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          name: user.name,
          rollNumber: user.rollNumber
        }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Classes
  app.get("/api/classes", (_req, res) => {
    try {
      const classes = db.prepare("SELECT * FROM classes").all();
      res.json(classes);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/classes", (req, res) => {
    try {
      const { name, code, department, semester } = req.body;
      const id = "class-" + Date.now();
      const createdDate = new Date().toISOString().split("T")[0];
      db.prepare("INSERT INTO classes (id, name, code, department, semester, createdDate) VALUES (?, ?, ?, ?, ?, ?)")
        .run(id, name, code, department, semester, createdDate);
      res.json({ id, name, code, department, semester, createdDate });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/classes/:id", (req, res) => {
    try {
      const { id } = req.params;
      db.prepare("DELETE FROM classes WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Sessions
  app.get("/api/sessions", (_req, res) => {
    try {
      const sessions = db.prepare("SELECT * FROM sessions").all();
      // sqlite converts bools to 0/1
      const mapped = sessions.map((s: any) => ({
        ...s,
        isActive: s.isActive === 1
      }));
      res.json(mapped);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/sessions/active", (_req, res) => {
    try {
      const now = Date.now();
      const sessions = db.prepare("SELECT * FROM sessions WHERE isActive = 1 AND expiresAt > ?").all(now);
      const mapped = sessions.map((s: any) => ({
        ...s,
        isActive: s.isActive === 1
      }));
      res.json(mapped);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/sessions/start", (req, res) => {
    try {
      const { classId, lat, lng } = req.body;

      // Unactivate any existing active sessions for this class first
      db.prepare("UPDATE sessions SET isActive = 0 WHERE classId = ? AND isActive = 1").run(classId);

      const cls = db.prepare("SELECT * FROM classes WHERE id = ?").get(classId) as any;
      if (!cls) {
        return res.status(404).json({ error: "Class not found." });
      }

      const now = Date.now();
      const duration = 5 * 60 * 1000;
      const id = "session-" + now;
      const token = Math.random().toString(36).substring(2, 10).toUpperCase();

      db.prepare("INSERT INTO sessions (id, classId, className, classCode, startedAt, expiresAt, isActive, securityToken, locationLat, locationLng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(id, classId, cls.name, cls.code, now, now + duration, 1, token, lat ? parseFloat(lat) : null, lng ? parseFloat(lng) : null);

      res.json({
        id,
        classId,
        className: cls.name,
        classCode: cls.code,
        startedAt: now,
        expiresAt: now + duration,
        isActive: true,
        securityToken: token,
        locationLat: lat,
        locationLng: lng
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/sessions/end", (req, res) => {
    try {
      const { sessionId } = req.body;
      db.prepare("UPDATE sessions SET isActive = 0 WHERE id = ?").run(sessionId);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Records
  app.get("/api/records", (_req, res) => {
    try {
      const records = db.prepare("SELECT * FROM records").all();
      const mapped = records.map((r: any) => ({
        ...r,
        locationMatched: r.locationMatched === 1
      }));
      res.json(mapped);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/records/scan", (req, res) => {
    try {
      const { qrContent, studentProfile } = req.body;
      const { name, rollNumber, deviceId, latitude, longitude } = studentProfile;

      // Extract client IP address safely
      const forwarded = req.headers["x-forwarded-for"];
      const clientIp = typeof forwarded === "string"
        ? forwarded.split(",")[0].trim()
        : req.socket.remoteAddress || req.ip || "127.0.0.1";

      // Safely extract core QR payload if it is hosted on a URL query parameter (like scanning a dynamic web-redirect link)
      let qrPayload = qrContent;
      if (qrContent.includes("?qr=")) {
        try {
          const urlObj = new URL(qrContent);
          qrPayload = urlObj.searchParams.get("qr") || qrContent;
        } catch (_) {
          const parts = qrContent.split("?qr=");
          if (parts.length > 1) {
            qrPayload = parts[1];
          }
        }
      }

      // Expected QR Format: QR_ATTENDANCE:sessionId:securityToken:expiresAt
      const parts = qrPayload.split(":");
      if (parts.length < 4 || parts[0] !== "QR_ATTENDANCE") {
        return res.status(400).json({ error: "Invalid or unrecognizable QR Code structure." });
      }

      const sessionId = parts[1];
      const securityToken = parts[2];
      const expiresAt = parseInt(parts[3], 10);
      const now = Date.now();

      // 1. Validate Expiration against structural QR content
      if (now > expiresAt) {
        return res.status(400).json({ error: "Security Alert: This QR code has expired (5-minute window closed). Please ask the teacher to refresh." });
      }

      // 2. Load Session details
      const session = db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
      if (!session) {
        return res.status(404).json({ error: "Class Attendance Session does not exist in the database." });
      }

      // 3. Validate Session status and inner signature
      if (session.isActive !== 1) {
        return res.status(400).json({ error: "This attendance session has been closed or archived by the teacher." });
      }

      if (session.expiresAt < now) {
        return res.status(400).json({ error: "Attendance window closed: The 5-minute limit expired." });
      }

      if (session.securityToken !== securityToken) {
        return res.status(400).json({ error: "Anti-Tamper Warning: Revoked QR signature detected. This QR code has been superseded by a newer generate session." });
      }

      // 0. Master Student Roster Identification
      let enrolledStudent = db.prepare("SELECT * FROM roster WHERE UPPER(TRIM(rollNumber)) = UPPER(TRIM(?))").get(rollNumber) as any;
      if (!enrolledStudent) {
        // Automatically enroll the student into the roster directory if not already there!
        const rId = "roster-" + Date.now();
        db.prepare("INSERT INTO roster (id, name, rollNumber) VALUES (?, ?, ?)")
          .run(rId, name, rollNumber.toUpperCase());
        enrolledStudent = { id: rId, name, rollNumber: rollNumber.toUpperCase() };
      } else if (enrolledStudent.name !== name && name) {
        // Automatically updates their official name if changed/corrected by student
        db.prepare("UPDATE roster SET name = ? WHERE id = ?").run(name, enrolledStudent.id);
        enrolledStudent.name = name;
      }

      // 4. Duplicate Check: Has this student already marked attendance in this session?
      const hasCheckedIn = db.prepare("SELECT COUNT(*) as count FROM records WHERE sessionId = ? AND UPPER(studentRoll) = UPPER(?)")
        .get(sessionId, rollNumber) as { count: number };
      if (hasCheckedIn.count > 0) {
        return res.status(400).json({ error: `Duplicate Check-in: You have already marked attendance for ${session.className}.` });
      }

      // 5. Proxy Prevention Check: Has this device already checked in someone else?
      const deviceInUseBy = db.prepare("SELECT * FROM records WHERE sessionId = ? AND deviceId = ?").get(sessionId, deviceId) as any;
      if (deviceInUseBy) {
        return res.status(400).json({ error: `Proxy Lockout: This device was already used to check in student "${deviceInUseBy.studentName}" (Roll: ${deviceInUseBy.studentRoll}). Only one attendance submission per device is permitted.` });
      }

      // 5b. Network / Client IP Logging (collects IP for teacher auditing, but bypasses blocking to support classrooms sharing WiFi)
      const isLocalhost = clientIp === "127.0.0.1" || clientIp === "::1" || clientIp === "::ffff:127.0.0.1";

      // 6. Geofence Check
      let locationMatched = 1;
      let distance: number | undefined;

      if (session.locationLat && session.locationLng && latitude && longitude) {
        distance = calculateDistance(parseFloat(session.locationLat), parseFloat(session.locationLng), parseFloat(latitude), parseFloat(longitude));
        if (distance > 100) {
          return res.status(400).json({ error: `Location Proximity Error: You are too far from the classroom geofence to register (${Math.round(distance)}m away, limit is 100m).` });
        }
      }

      // 0.7 Add registration
      const rId = "rec-" + Date.now();
      db.prepare("INSERT INTO records (id, sessionId, classId, className, classCode, studentName, studentRoll, timestamp, deviceId, locationMatched, simulatedDistance, ipAddress) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(rId, sessionId, session.classId, session.className, session.classCode, enrolledStudent.name, enrolledStudent.rollNumber, now, deviceId, locationMatched, distance !== undefined ? distance : null, clientIp);

      const record = {
        id: rId,
        sessionId,
        classId: session.classId,
        className: session.className,
        classCode: session.classCode,
        studentName: enrolledStudent.name,
        studentRoll: enrolledStudent.rollNumber,
        timestamp: now,
        deviceId,
        locationMatched: true,
        simulatedDistance: distance,
        ipAddress: clientIp
      };

      res.json({
        record,
        message: `Successfully registered! Welcome to ${session.className}.`
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/records/manual", (req, res) => {
    try {
      const { sessionId, studentName, studentRoll } = req.body;
      if (!sessionId || !studentRoll || !studentRoll.trim()) {
        return res.status(400).json({ error: "Session ID and student roll number are required." });
      }

      // Check if session exists
      const session = db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
      if (!session) {
        return res.status(404).json({ error: "Attendance session not found." });
      }

      const roll = studentRoll.trim().toUpperCase();
      const name = (studentName || "Manual Entry").trim();

      // Ensure student is in the roster. If not, auto-enroll them in roster
      let enrolledStudent = db.prepare("SELECT * FROM roster WHERE UPPER(TRIM(rollNumber)) = UPPER(TRIM(?))").get(roll) as any;
      if (!enrolledStudent) {
        const rId = "roster-" + Date.now();
        db.prepare("INSERT INTO roster (id, name, rollNumber) VALUES (?, ?, ?)")
          .run(rId, name, roll);
        enrolledStudent = { id: rId, name, rollNumber: roll };
      }

      // Check duplicate
      const hasCheckedIn = db.prepare("SELECT COUNT(*) as count FROM records WHERE sessionId = ? AND UPPER(studentRoll) = UPPER(?)")
        .get(sessionId, roll) as { count: number };
      if (hasCheckedIn.count > 0) {
        return res.status(400).json({ error: `Duplicate Check-in: "${enrolledStudent.name}" (Roll: ${roll}) is already marked present for this session.` });
      }

      const now = Date.now();
      const rId = "rec-manual-" + now + "-" + Math.floor(Math.random() * 1000);
      
      db.prepare("INSERT INTO records (id, sessionId, classId, className, classCode, studentName, studentRoll, timestamp, deviceId, locationMatched, simulatedDistance, ipAddress) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(rId, sessionId, session.classId, session.className, session.classCode, enrolledStudent.name, enrolledStudent.rollNumber, now, "MANUAL_STAFF_RECORD", 1, null, "127.0.0.1");

      const record = {
        id: rId,
        sessionId,
        classId: session.classId,
        className: session.className,
        classCode: session.classCode,
        studentName: enrolledStudent.name,
        studentRoll: enrolledStudent.rollNumber,
        timestamp: now,
        deviceId: "MANUAL_STAFF_RECORD",
        locationMatched: true,
        simulatedDistance: null,
        ipAddress: "127.0.0.1"
      };

      res.json({
        record,
        message: `Successfully logged student "${enrolledStudent.name}" present manually!`
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Roster
  app.get("/api/roster", (_req, res) => {
    try {
      const roster = db.prepare("SELECT * FROM roster").all();
      res.json(roster);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/roster", (req, res) => {
    try {
      const { name, rollNumber } = req.body;
      const id = "student-" + Date.now();
      db.prepare("INSERT OR IGNORE INTO roster (id, name, rollNumber) VALUES (?, ?, ?)")
        .run(id, name.trim(), rollNumber.trim().toUpperCase());
      res.json({ id, name, rollNumber });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/roster/:id", (req, res) => {
    try {
      const { id } = req.params;
      db.prepare("DELETE FROM roster WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/host-info", (_req, res) => {
    try {
      const interfaces = os.networkInterfaces();
      const localIps: string[] = [];
      for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
          if (iface.family === "IPv4" && !iface.internal) {
            localIps.push(iface.address);
          }
        }
      }
      res.json({ localIps, port: PORT });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Reset database API
  app.post("/api/reset", (_req, res) => {
    try {
      db.prepare("DELETE FROM records").run();
      db.prepare("DELETE FROM sessions").run();
      db.prepare("DELETE FROM roster").run();
      db.prepare("DELETE FROM classes").run();

      // re-seed
      const insertClass = db.prepare("INSERT INTO classes (id, name, code, department, semester, createdDate) VALUES (?, ?, ?, ?, ?, ?)");
      for (const c of DEFAULT_CLASSES) {
        insertClass.run(c.id, c.name, c.code, c.department, c.semester, c.createdDate);
      }

      const insertRoster = db.prepare("INSERT OR IGNORE INTO roster (id, name, rollNumber) VALUES (?, ?, ?)");
      for (const r of DEFAULT_ROSTER) {
        insertRoster.run(r.id, r.name, r.rollNumber);
      }

      const insertSession = db.prepare("INSERT INTO sessions (id, classId, className, classCode, startedAt, expiresAt, isActive, securityToken) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
      for (const s of DEFAULT_SESSIONS) {
        insertSession.run(s.id, s.classId, s.className, s.classCode, s.startedAt, s.expiresAt, s.isActive, s.securityToken);
      }

      const insertRecord = db.prepare("INSERT INTO records (id, sessionId, classId, className, classCode, studentName, studentRoll, timestamp, deviceId, locationMatched, simulatedDistance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      for (const r of DEFAULT_RECORDS) {
        insertRecord.run(r.id, r.sessionId, r.classId, r.className, r.classCode, r.studentName, r.studentRoll, r.timestamp, r.deviceId, r.locationMatched, r.simulatedDistance);
      }

      res.json({ success: true, message: "Database wiped and seeded with factory values successfully." });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Serve static assets in production, otherwise Vite dev middleware in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server fully hydrated and listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
