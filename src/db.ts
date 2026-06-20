import { ClassEntity, SessionEntity, AttendanceRecord, StudentProfile, RosterStudent } from "./types";

export class LocalDB {
  // Classes
  static async getClasses(): Promise<ClassEntity[]> {
    const res = await fetch("/api/classes");
    if (!res.ok) throw new Error("Failed to fetch classes");
    return res.json();
  }

  static async addClass(cls: Omit<ClassEntity, "id" | "createdDate">): Promise<ClassEntity> {
    const res = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cls),
    });
    if (!res.ok) throw new Error("Failed to create class");
    return res.json();
  }

  static async deleteClass(id: string): Promise<void> {
    const res = await fetch(`/api/classes/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete class");
  }

  // Sessions
  static async getSessions(): Promise<SessionEntity[]> {
    const res = await fetch("/api/sessions");
    if (!res.ok) throw new Error("Failed to fetch sessions");
    return res.json();
  }

  static async getActiveSessions(): Promise<SessionEntity[]> {
    const res = await fetch("/api/sessions/active");
    if (!res.ok) throw new Error("Failed to fetch active sessions");
    return res.json();
  }

  static async startSession(classId: string, lat?: number, lng?: number): Promise<SessionEntity> {
    const res = await fetch("/api/sessions/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId, lat, lng }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to start session");
    }
    return res.json();
  }

  static async endSession(sessionId: string): Promise<void> {
    const res = await fetch("/api/sessions/end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    if (!res.ok) throw new Error("Failed to end session");
  }

  // Records
  static async getRecords(): Promise<AttendanceRecord[]> {
    const res = await fetch("/api/records");
    if (!res.ok) throw new Error("Failed to fetch records");
    return res.json();
  }

  static async scanAndMark(
    qrContent: string,
    studentProfile: StudentProfile
  ): Promise<{ record: AttendanceRecord; message: string }> {
    const res = await fetch("/api/records/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrContent, studentProfile }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed marking attendance");
    }
    return res.json();
  }

  static async addManualRecord(
    sessionId: string,
    studentName: string,
    studentRoll: string
  ): Promise<{ record: AttendanceRecord; message: string }> {
    const res = await fetch("/api/records/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, studentName, studentRoll }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed manually logging attendance");
    }
    return res.json();
  }

  // Master Roster
  static async getRoster(): Promise<RosterStudent[]> {
    const res = await fetch("/api/roster");
    if (!res.ok) throw new Error("Failed to fetch roster");
    return res.json();
  }

  static async addRosterStudent(name: string, rollNumber: string): Promise<RosterStudent> {
    const res = await fetch("/api/roster", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, rollNumber }),
    });
    if (!res.ok) throw new Error("Failed to add student to roster");
    return res.json();
  }

  static async deleteRosterStudent(id: string): Promise<void> {
    const res = await fetch(`/api/roster/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete student from roster");
  }

  // Wipe / Reset DB
  static async resetDB(): Promise<void> {
    const res = await fetch("/api/reset", {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to reset database");
  }

  // Profile remains stored in the student local browser space
  static getProfile(): StudentProfile {
    let profile = localStorage.getItem("qr_attendance_student_profile");
    if (!profile) {
      const uniqueDevId = "device-" + Math.random().toString(36).substring(2, 11).toUpperCase();
      const defaultProfile: StudentProfile = {
        name: "",
        rollNumber: "",
        deviceId: uniqueDevId,
        latitude: 37.7749,
        longitude: -122.4194,
      };
      this.saveProfile(defaultProfile);
      return defaultProfile;
    }
    return JSON.parse(profile) as StudentProfile;
  }

  static saveProfile(profile: StudentProfile): void {
    localStorage.setItem("qr_attendance_student_profile", JSON.stringify(profile));
  }

  // Database-backed auth endpoints
  static async login(username: string, password: string, role: "teacher" | "student"): Promise<any> {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, role }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Authentication failed");
    }
    return res.json();
  }

  static async register(payload: {
    username: string;
    password: string;
    role: "teacher" | "student";
    name: string;
    rollNumber?: string;
  }): Promise<any> {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Registration failed");
    }
    return res.json();
  }
}
