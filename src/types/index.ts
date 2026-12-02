export type UserRole = 'admin' | 'accounts' | 'auditor';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string;
  designation: string;
}

export type ProgramType =
  | 'International Clinic'
  | 'India Camp'
  | 'Tournament'
  | 'Training Program'
  | 'Other Event';

export type ProgramStatus = 'Draft' | 'Active' | 'Completed' | 'Cancelled';

export interface Program {
  id: string;
  name: string;
  type: ProgramType;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
  maxParticipants: number;
  enrolledCount: number;
  totalFee: number;
  currency: string;
  status: ProgramStatus;
  coordinatorName: string;
  coordinatorPhone: string;
  createdAt: string;
  updatedAt: string;
}

export type StudentStatus = 'Active' | 'Completed' | 'Withdrawn' | 'Waitlisted';

export type PaymentPlanPreset =
  | '100% Lump Sum'
  | '10% Reg + 90% Balance'
  | '30% Reg + 30% Mid + 40% Final'
  | 'Custom Installments';

export interface Student {
  id: string;
  studentId: string; // STU-2026-001
  fullName: string;
  phoneNumber: string;
  email: string;
  parentName: string;
  parentPhone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  sport: string;
  programId: string;
  programName: string;
  enrollmentDate: string;
  totalProgramFee: number;
  paymentPlan: PaymentPlanPreset;
  status: StudentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type InstallmentStatus =
  | 'Pending'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Due Today';

export interface Installment {
  id: string;
  studentId: string;
  programId: string;
  installmentNumber: number;
  installmentName: string;
  amount: number;
  percentage: number;
  dueDate: string;
  paidAmount: number;
  status: InstallmentStatus;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMode =
  | 'Bank Transfer / NEFT / RTGS / IMPS'
  | 'Razorpay'
  | 'QR Code'
  | 'Cash'
  | 'Other';

export interface Payment {
  id: string;
  paymentId: string; // PAY-2026-0001
  studentId: string;
  studentName: string;
  programId: string;
  programName: string;
  installmentId?: string;
  installmentName?: string;
  amount: number;
  paymentDate: string;
  paymentMode: PaymentMode;
  transactionReference: string;
  bankDetails?: string;
  remarks: string;
  createdBy: string;
  createdByName: string;
  createdByRole: UserRole;
  receiptId: string;
  receiptNumber: string;
  createdAt: string;
}

export interface PaymentReceipt {
  id: string;
  receiptNumber: string; // RCP-2026-0001
  paymentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  parentName: string;
  programId: string;
  programName: string;
  installmentName: string;
  amountPaid: number;
  paymentMode: PaymentMode;
  transactionReference: string;
  paymentDate: string;
  previousPaidAmount: number;
  remainingAmount: number;
  totalProgramFee: number;
  issuedBy: string;
  issuedByName: string;
  notes?: string;
  createdAt: string;
}

export type InvoiceStatus = 'Generated' | 'Paid' | 'Partially Paid' | 'Cancelled';

export interface InvoicePaymentKnockoff {
  paymentId: string;
  receiptNumber: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string; // INV-2026-0001
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  parentName: string;
  parentPhone: string;
  studentAddress: string;
  programId: string;
  programName: string;
  programType: ProgramType;
  programLocation: string;
  programDates: string;
  totalFee: number;
  paidAmount: number;
  outstandingBalance: number;
  status: InvoiceStatus;
  generatedDate: string;
  dueDate: string;
  generatedBy: string;
  generatedByName: string;
  isLocked: boolean;
  knockedOffPayments: InvoicePaymentKnockoff[];
  notes?: string;
  createdAt: string;
}

export type ReminderStatus = 'Upcoming' | 'Due Today' | 'Overdue' | 'Fully Paid';

export interface ReminderLog {
  id: string;
  sentAt: string;
  sentBy: string;
  channel: 'WhatsApp' | 'Email' | 'SMS';
  recipientPhone: string;
  recipientEmail: string;
  message: string;
  status: 'Delivered' | 'Pending';
}

export interface PaymentReminder {
  id: string;
  studentId: string;
  studentName: string;
  studentPhone: string;
  studentEmail: string;
  parentName: string;
  parentPhone: string;
  programId: string;
  programName: string;
  installmentId: string;
  installmentName: string;
  amountDue: number;
  dueDate: string;
  daysRemainingOrOverdue: number; // positive = overdue by X days, 0 = due today, negative = due in X days
  status: ReminderStatus;
  lastReminderSentAt?: string;
  reminderCount: number;
  logs: ReminderLog[];
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  module:
    | 'Programs'
    | 'Students'
    | 'Fee Plans'
    | 'Installments'
    | 'Payments'
    | 'Receipts'
    | 'Invoices'
    | 'Reminders'
    | 'Settings'
    | 'System';
  recordId: string;
  recordTitle: string;
  timestamp: string;
  previousValue?: Record<string, any> | string | null;
  newValue?: Record<string, any> | string | null;
  details?: string;
}

export type MessageChannel = 'whatsapp' | 'email';

/** A reusable reminder message. {{placeholders}} are filled from the student's record when sending. */
export interface MessageTemplate {
  id: string;
  name: string;
  channels: MessageChannel[];
  /** Email subject line (ignored for WhatsApp) */
  subject: string;
  body: string;
  updatedAt: string;
}

export interface OrgSettings {
  /** Reminder templates used by the WhatsApp / Email buttons. Missing in older data: defaults apply. */
  messageTemplates?: MessageTemplate[];
  /** Authorised signatory's signature as a PNG data URL, printed on invoices and receipts */
  signatureImage?: string;
  orgName: string;
  legalEntityName: string;
  tagline: string;
  gstin: string;
  pan: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  website: string;
  currency: string;
  currencySymbol: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  accountHolderName: string;
  upiId: string;
  receiptFooterNote: string;
  invoiceFooterNote: string;
  authorizedSignatoryName: string;
  authorizedSignatoryDesignation: string;
}

export interface DatabaseSchema {
  users: User[];
  programs: Program[];
  students: Student[];
  installments: Installment[];
  payments: Payment[];
  receipts: PaymentReceipt[];
  invoices: Invoice[];
  reminders: PaymentReminder[];
  auditLogs: AuditLog[];
  settings: OrgSettings;
  counters: {
    studentSeq: number;
    paymentSeq: number;
    receiptSeq: number;
    invoiceSeq: number;
    auditSeq: number;
  };
}

export interface DashboardMetrics {
  totalPrograms: number;
  activePrograms: number;
  totalStudents: number;
  totalFeeValue: number;
  totalReceived: number;
  totalOutstanding: number;
  collectionRate: number;
  upcomingPaymentsCount: number;
  upcomingPaymentsAmount: number;
  overduePaymentsCount: number;
  overduePaymentsAmount: number;
  dueTodayCount: number;
  dueTodayAmount: number;
  fullyPaidStudentsCount: number;
  programCollections: {
    programId: string;
    programName: string;
    type: string;
    totalFee: number;
    received: number;
    outstanding: number;
    studentCount: number;
  }[];
  monthlyCollections: {
    month: string;
    amount: number;
  }[];
  paymentModeBreakdown: {
    mode: PaymentMode;
    amount: number;
    count: number;
    percentage: number;
  }[];
}
