export interface ClassEntity {
  id: string;
  name: string;
  code: string;
  department: string;
  semester: string;
  createdDate: string;
}

export interface SessionEntity {
  id: string;
  classId: string;
  className: string;
  classCode: string;
  startedAt: number; // timestamp ms
  expiresAt: number; // timestamp ms
  isActive: boolean;
  securityToken: string; // token to validate QR authenticity
  locationLat?: number;
  locationLng?: number;
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  classId: string;
  className: string;
  classCode: string;
  studentName: string;
  studentRoll: string;
  timestamp: number; // timestamp ms
  deviceId: string; // unique device ID to prevent multiple roll numbers on one device
  locationMatched: boolean;
  simulatedDistance?: number; // distance in meters in simulator
  ipAddress?: string; // Client IP address to prevent proxy check-ins
}

export interface StudentProfile {
  name: string;
  rollNumber: string;
  deviceId: string; // persists in localStorage as the device identity
  latitude?: number;
  longitude?: number;
}

export interface RosterStudent {
  id: string;
  name: string;
  rollNumber: string;
}
