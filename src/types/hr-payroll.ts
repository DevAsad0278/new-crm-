export interface EmployeeRecord {
  id: string;
  organizationId: string;
  employeeCode: string;
  name: string;
  email: string;
  phone: string;
  personalEmail?: string;
  nationalIdMasked?: string;
  emergencyContact?: string;
  address?: string;
  department: string;
  departmentId: string;
  designation: string;
  employmentType: "full_time" | "part_time" | "contract";
  location: string;
  status: "active" | "on_leave" | "probation" | "offboarding";
  joinedAt: string;
  managerName: string;
  workSchedule?: string;
}

export interface DepartmentRecord {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  headName: string;
  memberCount: number;
  location: string;
}

export interface DesignationRecord {
  id: string;
  organizationId: string;
  title: string;
  department: string;
  level: string;
  activeCount: number;
}

export interface AttendanceRecord {
  id: string;
  organizationId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  timezone: string;
  status: "present" | "late" | "absent" | "missing_punch" | "remote";
  workHours: number;
  exceptionNote?: string;
}

export interface LeaveBalance {
  type: string;
  used: number;
  total: number;
  remaining: number;
}

export interface LeaveRequestRecord {
  id: string;
  organizationId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  leaveType: "Annual Leave" | "Sick Leave" | "Personal Leave" | "Parental Leave";
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  decisionNote?: string;
  submittedAt: string;
}

export interface ShiftRecord {
  id: string;
  organizationId: string;
  name: string;
  timeRange: string;
  timezone: string;
  assignedEmployees: number;
  days: string;
}

export interface PerformanceReviewRecord {
  id: string;
  organizationId: string;
  employeeName: string;
  department: string;
  cycle: string;
  reviewerName: string;
  rating: string;
  status: "completed" | "in_review" | "self_assessment";
  updatedAt: string;
}

export interface HRDocumentRecord {
  id: string;
  organizationId: string;
  employeeId: string;
  employeeName: string;
  title: string;
  category: "Contract" | "Policy" | "Tax Form" | "Certificate";
  uploadedAt: string;
  fileSize: string;
  status: "verified" | "pending_signature";
}

// Payroll
export interface SalaryStructureRecord {
  id: string;
  organizationId: string;
  name: string;
  grade: string;
  baseMonthly: number;
  allowancesMonthly: number;
  currency: string;
  assignedCount: number;
}

export interface PayrollRunLineItem {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  grossPay: number;
  deductions: number;
  netPay: number;
  exception?: string;
}

export interface PayrollRunRecord {
  id: string;
  organizationId: string;
  periodLabel: string;
  payDate: string;
  status: "draft" | "review" | "approved" | "processing" | "paid";
  employeeCount: number;
  exceptionsCount: number;
  grossTotal: number;
  deductionsTotal: number;
  netTotal: number;
  currency: string;
  submittedBy?: string;
  approvedBy?: string;
  items: PayrollRunLineItem[];
}

export interface PayslipRecord {
  id: string;
  organizationId: string;
  runId: string;
  employeeId: string;
  employeeName: string;
  periodLabel: string;
  payDate: string;
  grossPay: number;
  taxWithheld: number;
  benefitsDeduction: number;
  netPay: number;
  currency: string;
  status: "released" | "pending";
}

export interface DeductionRuleRecord {
  id: string;
  organizationId: string;
  name: string;
  category: "Statutory Tax" | "Benefit" | "Retirement" | "Garnishment";
  calculationBasis: string;
  activeEmployees: number;
  status: "active" | "paused";
}
