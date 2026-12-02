import {
  AuditLog,
  DatabaseSchema,
  DashboardMetrics,
  Installment,
  Invoice,
  MessageTemplate,
  OrgSettings,
  Payment,
  PaymentMode,
  PaymentReceipt,
  PaymentReminder,
  Program,
  Student,
  User,
  UserRole,
} from '../types';
import { initialDatabase } from '../data/seedData';
import { DEFAULT_TEMPLATES } from '../data/defaultTemplates';

const DB_STORAGE_KEY = 'apex_sports_erp_database_v1';
const CURRENT_USER_KEY = 'apex_sports_current_user_v1';

// Current session user defaults to Accounts Executive, but can be switched
export const DEFAULT_USER: User = initialDatabase.users[1]; // Rohan Deshmukh (accounts)

export class DBStore {
  private db: DatabaseSchema;
  private currentUser: User;
  private listeners: (() => void)[] = [];

  constructor() {
    this.db = this.loadDatabase();
    this.currentUser = this.loadCurrentUser();
    this.refreshAllInstallmentAndReminderStatuses();
  }

  private loadDatabase(): DatabaseSchema {
    try {
      const stored = localStorage.getItem(DB_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.programs && parsed.students) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load DB from localStorage, using seed data', e);
    }
    this.saveDatabase(initialDatabase);
    return JSON.parse(JSON.stringify(initialDatabase));
  }

  private saveDatabase(data: DatabaseSchema) {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(data));
      this.notifyListeners();
    } catch (e) {
      console.error('Failed to save to localStorage', e);
    }
  }

  private loadCurrentUser(): User {
    try {
      const stored = localStorage.getItem(CURRENT_USER_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      // ignore
    }
    return DEFAULT_USER;
  }

  public setCurrentUser(user: User) {
    this.currentUser = user;
    try {
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    } catch (e) {
      // ignore
    }
    this.recordAudit({
      action: 'User Session Switched',
      module: 'System',
      recordId: user.id,
      recordTitle: `${user.name} (${user.role})`,
      details: `Active operator switched to ${user.name} (${user.designation})`,
    });
    this.notifyListeners();
  }

  public getCurrentUser(): User {
    return this.currentUser;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((fn) => fn());
  }

  public resetToSeedData() {
    this.db = JSON.parse(JSON.stringify(initialDatabase));
    this.saveDatabase(this.db);
    this.recordAudit({
      action: 'Database Re-seeded',
      module: 'System',
      recordId: 'SYS-SEED',
      recordTitle: 'Initial Seed Data Restored',
      details: 'Restored database to 3 programs, 18 students, receipts, and invoices.',
    });
  }

  // --- Audit Logging ---
  public recordAudit(params: {
    action: string;
    module: AuditLog['module'];
    recordId: string;
    recordTitle: string;
    previousValue?: any;
    newValue?: any;
    details?: string;
  }) {
    const seq = (this.db.counters.auditSeq || 0) + 1;
    this.db.counters.auditSeq = seq;
    const auditEntry: AuditLog = {
      id: `AUD-${String(seq).padStart(4, '0')}`,
      userId: this.currentUser.id,
      userName: this.currentUser.name,
      userRole: this.currentUser.role,
      action: params.action,
      module: params.module,
      recordId: params.recordId,
      recordTitle: params.recordTitle,
      timestamp: new Date().toISOString(),
      previousValue: params.previousValue ?? null,
      newValue: params.newValue ?? null,
      details: params.details,
    };
    this.db.auditLogs.unshift(auditEntry);
    this.saveDatabase(this.db);
  }

  public getAuditLogs(): AuditLog[] {
    return [...this.db.auditLogs];
  }

  // --- Org Settings ---
  public getSettings(): OrgSettings {
    return {
      ...this.db.settings,
      messageTemplates: this.db.settings.messageTemplates ?? DEFAULT_TEMPLATES.map((t) => ({ ...t })),
    };
  }

  /** Settings without the bulky fields, for audit entries */
  private settingsForAudit(s: OrgSettings) {
    const { messageTemplates, signatureImage, ...rest } = s;
    return { ...rest, signatureImage: signatureImage ? '(image)' : null, messageTemplates: messageTemplates?.map((t) => t.name) };
  }

  public updateSettings(newSettings: Partial<OrgSettings>): OrgSettings {
    const prev = { ...this.db.settings };
    // Templates and the signature have their own save actions; never overwrite them from the general form
    const { messageTemplates, signatureImage, ...general } = newSettings;
    this.db.settings = { ...this.db.settings, ...general };
    this.recordAudit({
      action: 'Organization Settings Updated',
      module: 'Settings',
      recordId: 'ORG-SETTINGS',
      recordTitle: 'Business & Bank Details',
      previousValue: this.settingsForAudit(prev),
      newValue: this.settingsForAudit(this.db.settings),
      details: 'Updated legal entity, GSTIN, bank details, or receipt/invoice templates.',
    });
    this.saveDatabase(this.db);
    return this.db.settings;
  }

  public saveMessageTemplates(templates: MessageTemplate[], change: string): MessageTemplate[] {
    const prevNames = (this.db.settings.messageTemplates ?? DEFAULT_TEMPLATES).map((t) => t.name);
    this.db.settings = { ...this.db.settings, messageTemplates: templates };
    this.recordAudit({
      action: 'Message Template Updated',
      module: 'Settings',
      recordId: 'ORG-TEMPLATES',
      recordTitle: change,
      previousValue: prevNames,
      newValue: templates.map((t) => t.name),
      details: `${change}. ${templates.length} template(s) saved.`,
    });
    this.saveDatabase(this.db);
    return templates;
  }

  public setSignatureImage(dataUrl: string | null) {
    const had = !!this.db.settings.signatureImage;
    this.db.settings = { ...this.db.settings, signatureImage: dataUrl || undefined };
    this.recordAudit({
      action: dataUrl ? 'Signature Uploaded' : 'Signature Removed',
      module: 'Settings',
      recordId: 'ORG-SIGNATURE',
      recordTitle: `Signature of ${this.db.settings.authorizedSignatoryName}`,
      previousValue: had ? '(image)' : null,
      newValue: dataUrl ? '(image)' : null,
      details: dataUrl ? 'Signature image set for invoices and receipts.' : 'Signature image removed from invoices and receipts.',
    });
    this.saveDatabase(this.db);
  }

  // --- Users ---
  public getUsers(): User[] {
    return [...this.db.users];
  }

  // --- Programs ---
  public getPrograms(): Program[] {
    return [...this.db.programs];
  }

  public getProgramById(id: string): Program | undefined {
    return this.db.programs.find((p) => p.id === id);
  }

  public createProgram(programData: Omit<Program, 'id' | 'enrolledCount' | 'createdAt' | 'updatedAt'>): Program {
    const id = `PRG-${String(this.db.programs.length + 1).padStart(2, '0')}`;
    const newProgram: Program = {
      ...programData,
      id,
      enrolledCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.db.programs.push(newProgram);
    this.recordAudit({
      action: 'Program Created',
      module: 'Programs',
      recordId: newProgram.id,
      recordTitle: newProgram.name,
      previousValue: null,
      newValue: newProgram,
      details: `Created new sports program "${newProgram.name}" (${newProgram.type}) at ${newProgram.location}. Total Fee: ₹${newProgram.totalFee.toLocaleString('en-IN')}`,
    });
    this.saveDatabase(this.db);
    return newProgram;
  }

  public updateProgram(id: string, updates: Partial<Program>): Program {
    const idx = this.db.programs.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Program ${id} not found`);
    const prev = { ...this.db.programs[idx] };
    this.db.programs[idx] = {
      ...this.db.programs[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.recordAudit({
      action: 'Program Updated',
      module: 'Programs',
      recordId: id,
      recordTitle: this.db.programs[idx].name,
      previousValue: prev,
      newValue: this.db.programs[idx],
      details: `Updated program details. Status: ${this.db.programs[idx].status}`,
    });
    this.saveDatabase(this.db);
    return this.db.programs[idx];
  }

  public deleteProgram(id: string) {
    const prg = this.getProgramById(id);
    if (!prg) throw new Error('Program not found');
    const studentCount = this.db.students.filter((s) => s.programId === id).length;
    if (studentCount > 0) {
      throw new Error(`Cannot delete program with ${studentCount} enrolled students. Please cancel or withdraw students first.`);
    }
    this.db.programs = this.db.programs.filter((p) => p.id !== id);
    this.recordAudit({
      action: 'Program Deleted',
      module: 'Programs',
      recordId: id,
      recordTitle: prg.name,
      previousValue: prg,
      newValue: null,
      details: `Program "${prg.name}" deleted.`,
    });
    this.saveDatabase(this.db);
  }

  // --- Students ---
  public getStudents(): Student[] {
    return [...this.db.students];
  }

  public getStudentById(id: string): Student | undefined {
    return this.db.students.find((s) => s.id === id || s.studentId === id);
  }

  public enrollStudent(
    studentData: Omit<Student, 'id' | 'studentId' | 'createdAt' | 'updatedAt'>,
    customInstallments?: { name: string; amount: number; percentage: number; dueDate: string; remarks?: string }[]
  ): Student {
    const seq = (this.db.counters.studentSeq || 0) + 1;
    this.db.counters.studentSeq = seq;
    const studentId = `STU-2026-${String(seq).padStart(3, '0')}`;
    const id = `STU-${String(seq).padStart(2, '0')}`;

    const newStudent: Student = {
      ...studentData,
      id,
      studentId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.db.students.push(newStudent);

    // Update program enrolled count
    const program = this.db.programs.find((p) => p.id === newStudent.programId);
    if (program) {
      program.enrolledCount = (program.enrolledCount || 0) + 1;
    }

    // Generate Installment Schedule
    this.generateInstallmentPlanForStudent(newStudent, customInstallments);

    this.recordAudit({
      action: 'Student enrolled',
      module: 'Students',
      recordId: newStudent.id,
      recordTitle: `${newStudent.fullName} (${newStudent.studentId})`,
      previousValue: null,
      newValue: newStudent,
      details: `Enrolled in "${newStudent.programName}" with total fee ₹${newStudent.totalProgramFee.toLocaleString('en-IN')} on ${newStudent.paymentPlan} schedule.`,
    });

    this.saveDatabase(this.db);
    return newStudent;
  }

  public updateStudent(id: string, updates: Partial<Student>): Student {
    const idx = this.db.students.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error(`Student ${id} not found`);
    const prev = { ...this.db.students[idx] };
    this.db.students[idx] = {
      ...this.db.students[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.recordAudit({
      action: 'Student Updated',
      module: 'Students',
      recordId: id,
      recordTitle: this.db.students[idx].fullName,
      previousValue: prev,
      newValue: this.db.students[idx],
      details: `Updated profile details for student ${this.db.students[idx].fullName}`,
    });
    this.saveDatabase(this.db);
    return this.db.students[idx];
  }

  // --- Fee & Installments ---
  public getInstallments(studentId?: string): Installment[] {
    if (studentId) {
      return this.db.installments.filter((i) => i.studentId === studentId);
    }
    return [...this.db.installments];
  }

  private generateInstallmentPlanForStudent(
    student: Student,
    customPlan?: { name: string; amount: number; percentage: number; dueDate: string; remarks?: string }[]
  ) {
    const fee = student.totalProgramFee;
    const enrollDate = new Date(student.enrollmentDate || new Date());

    let installmentConfigs: { name: string; amount: number; percentage: number; dueDate: string; remarks: string }[] = [];

    if (customPlan && customPlan.length > 0) {
      installmentConfigs = customPlan.map((c) => ({
        name: c.name,
        amount: Math.round(c.amount),
        percentage: c.percentage,
        dueDate: c.dueDate,
        remarks: c.remarks || '',
      }));
    } else if (student.paymentPlan === '100% Lump Sum') {
      const d = new Date(enrollDate);
      d.setDate(d.getDate() + 7);
      installmentConfigs = [
        {
          name: 'Full Program Fee (100%)',
          amount: fee,
          percentage: 100,
          dueDate: d.toISOString().split('T')[0],
          remarks: 'Single lump sum clearance',
        },
      ];
    } else if (student.paymentPlan === '10% Reg + 90% Balance') {
      const d1 = new Date(enrollDate);
      d1.setDate(d1.getDate() + 5);
      const d2 = new Date(enrollDate);
      d2.setDate(d2.getDate() + 30);
      const reg = Math.round(fee * 0.1);
      installmentConfigs = [
        {
          name: 'Registration & Seat Deposit (10%)',
          amount: reg,
          percentage: 10,
          dueDate: d1.toISOString().split('T')[0],
          remarks: 'Seat confirmation',
        },
        {
          name: 'Comprehensive Balance (90%)',
          amount: fee - reg,
          percentage: 90,
          dueDate: d2.toISOString().split('T')[0],
          remarks: 'Remaining balance before camp',
        },
      ];
    } else {
      // 30% Reg + 30% Mid + 40% Final (Default)
      const d1 = new Date(enrollDate);
      d1.setDate(d1.getDate() + 7);
      const d2 = new Date(enrollDate);
      d2.setDate(d2.getDate() + 30);
      const d3 = new Date(enrollDate);
      d3.setDate(d3.getDate() + 50);

      const ins1 = Math.round(fee * 0.3);
      const ins2 = Math.round(fee * 0.3);
      const ins3 = fee - (ins1 + ins2);

      installmentConfigs = [
        {
          name: 'Registration & Seat Deposit (30%)',
          amount: ins1,
          percentage: 30,
          dueDate: d1.toISOString().split('T')[0],
          remarks: 'Initial deposit',
        },
        {
          name: 'Mid-Program Visa & Hotel (30%)',
          amount: ins2,
          percentage: 30,
          dueDate: d2.toISOString().split('T')[0],
          remarks: 'Logistics installment',
        },
        {
          name: 'Final Pitch & Kit Balance (40%)',
          amount: ins3,
          percentage: 40,
          dueDate: d3.toISOString().split('T')[0],
          remarks: 'Final balance',
        },
      ];
    }

    installmentConfigs.forEach((cfg, idx) => {
      const installment: Installment = {
        id: `INS-${student.id.replace('STU-', '')}-${idx + 1}`,
        studentId: student.id,
        programId: student.programId,
        installmentNumber: idx + 1,
        installmentName: cfg.name,
        amount: cfg.amount,
        percentage: cfg.percentage,
        dueDate: cfg.dueDate,
        paidAmount: 0,
        status: this.calculateInstallmentStatus(cfg.dueDate, 0, cfg.amount),
        remarks: cfg.remarks,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      this.db.installments.push(installment);
    });

    this.refreshRemindersForStudent(student.id);
  }

  public updateInstallment(id: string, updates: Partial<Installment>): Installment {
    const idx = this.db.installments.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error(`Installment ${id} not found`);
    const prev = { ...this.db.installments[idx] };
    const merged = { ...this.db.installments[idx], ...updates, updatedAt: new Date().toISOString() };
    merged.status = this.calculateInstallmentStatus(merged.dueDate, merged.paidAmount, merged.amount);
    this.db.installments[idx] = merged;

    this.recordAudit({
      action: 'Installment Modified',
      module: 'Installments',
      recordId: id,
      recordTitle: `${merged.installmentName}`,
      previousValue: prev,
      newValue: merged,
      details: `Modified installment schedule for student ${merged.studentId}. Due Date: ${merged.dueDate}, Amount: ₹${merged.amount}`,
    });

    this.refreshRemindersForStudent(merged.studentId);
    this.saveDatabase(this.db);
    return merged;
  }

  private calculateInstallmentStatus(dueDate: string, paidAmount: number, totalAmount: number): Installment['status'] {
    if (paidAmount >= totalAmount) return 'Paid';
    const today = new Date().toISOString().split('T')[0];
    if (dueDate < today) {
      return paidAmount > 0 ? 'Overdue' : 'Overdue';
    }
    if (dueDate === today) return 'Due Today';
    if (paidAmount > 0) return 'Partially Paid';
    return 'Pending';
  }

  // --- Payments & Automatic Receipts ---
  public getPayments(studentId?: string): Payment[] {
    if (studentId) {
      return this.db.payments.filter((p) => p.studentId === studentId);
    }
    return [...this.db.payments];
  }

  public getReceipts(studentId?: string): PaymentReceipt[] {
    if (studentId) {
      return this.db.receipts.filter((r) => r.studentId === studentId);
    }
    return [...this.db.receipts];
  }

  public getReceiptById(idOrNumber: string): PaymentReceipt | undefined {
    return this.db.receipts.find((r) => r.id === idOrNumber || r.receiptNumber === idOrNumber);
  }

  public recordPayment(params: {
    studentId: string;
    amount: number;
    paymentDate: string;
    paymentMode: PaymentMode;
    transactionReference: string;
    bankDetails?: string;
    remarks?: string;
    installmentId?: string;
  }): { payment: Payment; receipt: PaymentReceipt } {
    const student = this.getStudentById(params.studentId);
    if (!student) throw new Error('Student not found');

    if (params.amount <= 0) {
      throw new Error('Payment amount must be a positive number');
    }

    const studentPayments = this.db.payments.filter((p) => p.studentId === student.id);
    const totalPreviouslyPaid = studentPayments.reduce((acc, p) => acc + p.amount, 0);
    const outstandingBefore = student.totalProgramFee - totalPreviouslyPaid;

    if (params.amount > outstandingBefore) {
      throw new Error(
        `Payment of ₹${params.amount.toLocaleString('en-IN')} exceeds the applicable outstanding balance of ₹${outstandingBefore.toLocaleString('en-IN')}. Overpayment is prohibited.`
      );
    }

    const paySeq = (this.db.counters.paymentSeq || 0) + 1;
    this.db.counters.paymentSeq = paySeq;
    const paymentIdStr = `PAY-2026-${String(paySeq).padStart(4, '0')}`;
    const payInternalId = `PAY-${String(paySeq).padStart(2, '0')}`;

    const rcpSeq = (this.db.counters.receiptSeq || 0) + 1;
    this.db.counters.receiptSeq = rcpSeq;
    const receiptNum = `RCP-2026-${String(rcpSeq).padStart(4, '0')}`;
    const rcpInternalId = `RCP-${String(rcpSeq).padStart(2, '0')}`;

    // Allocate payment to installment(s)
    let targetInstallmentName = 'Program Fee Installment';
    let targetInstallmentId = params.installmentId;

    if (targetInstallmentId) {
      const ins = this.db.installments.find((i) => i.id === targetInstallmentId);
      if (ins) {
        targetInstallmentName = ins.installmentName;
        ins.paidAmount = (ins.paidAmount || 0) + params.amount;
        ins.status = this.calculateInstallmentStatus(ins.dueDate, ins.paidAmount, ins.amount);
        ins.updatedAt = new Date().toISOString();
      }
    } else {
      // Automatically allocate against pending/overdue installments sequentially
      let remainingToAllocate = params.amount;
      const studentInstallments = this.db.installments
        .filter((i) => i.studentId === student.id)
        .sort((a, b) => a.installmentNumber - b.installmentNumber);

      for (const ins of studentInstallments) {
        const insPending = ins.amount - (ins.paidAmount || 0);
        if (insPending > 0 && remainingToAllocate > 0) {
          const alloc = Math.min(insPending, remainingToAllocate);
          ins.paidAmount = (ins.paidAmount || 0) + alloc;
          ins.status = this.calculateInstallmentStatus(ins.dueDate, ins.paidAmount, ins.amount);
          ins.updatedAt = new Date().toISOString();
          remainingToAllocate -= alloc;
          targetInstallmentName = ins.installmentName;
          targetInstallmentId = ins.id;
        }
      }
    }

    const remainingAmountAfter = outstandingBefore - params.amount;

    const payment: Payment = {
      id: payInternalId,
      paymentId: paymentIdStr,
      studentId: student.id,
      studentName: student.fullName,
      programId: student.programId,
      programName: student.programName,
      installmentId: targetInstallmentId,
      installmentName: targetInstallmentName,
      amount: params.amount,
      paymentDate: params.paymentDate,
      paymentMode: params.paymentMode,
      transactionReference: params.transactionReference,
      bankDetails: params.bankDetails,
      remarks: params.remarks || 'Payment successfully recorded.',
      createdBy: this.currentUser.id,
      createdByName: this.currentUser.name,
      createdByRole: this.currentUser.role,
      receiptId: rcpInternalId,
      receiptNumber: receiptNum,
      createdAt: new Date().toISOString(),
    };

    const receipt: PaymentReceipt = {
      id: rcpInternalId,
      receiptNumber: receiptNum,
      paymentId: payInternalId,
      studentId: student.id,
      studentName: student.fullName,
      studentEmail: student.email,
      studentPhone: student.phoneNumber,
      parentName: student.parentName,
      programId: student.programId,
      programName: student.programName,
      installmentName: targetInstallmentName,
      amountPaid: params.amount,
      paymentMode: params.paymentMode,
      transactionReference: params.transactionReference,
      paymentDate: params.paymentDate,
      previousPaidAmount: totalPreviouslyPaid,
      remainingAmount: remainingAmountAfter,
      totalProgramFee: student.totalProgramFee,
      issuedBy: this.currentUser.id,
      issuedByName: this.currentUser.name,
      notes: params.remarks,
      createdAt: new Date().toISOString(),
    };

    this.db.payments.unshift(payment);
    this.db.receipts.unshift(receipt);

    // Refresh reminders
    this.refreshRemindersForStudent(student.id);

    // Record audit trail
    this.recordAudit({
      action: 'Payment Recorded',
      module: 'Payments',
      recordId: payment.id,
      recordTitle: `Payment ${payment.paymentId} for ${student.fullName}`,
      previousValue: {
        outstandingBalance: outstandingBefore,
        previouslyPaid: totalPreviouslyPaid,
      },
      newValue: {
        amount: params.amount,
        receiptNumber: receiptNum,
        mode: params.paymentMode,
        reference: params.transactionReference,
        remainingBalance: remainingAmountAfter,
      },
      details: `Recorded payment of ₹${params.amount.toLocaleString('en-IN')} via ${params.paymentMode}. Unique Receipt ${receiptNum} automatically generated.`,
    });

    this.saveDatabase(this.db);
    return { payment, receipt };
  }

  // --- Invoices ---
  // IMPORTANT BUSINESS RULE: Invoices are NOT automatically generated when payments are received.
  // They are generated when the program/event is completed (or explicitly finalized by Accounts/Admin).
  // When generated, the system fetches total fee, all payments already received, knocks them off,
  // and displays paid vs outstanding clearly.
  public getInvoices(studentId?: string): Invoice[] {
    if (studentId) {
      return this.db.invoices.filter((i) => i.studentId === studentId);
    }
    return [...this.db.invoices];
  }

  public getInvoiceById(idOrNumber: string): Invoice | undefined {
    return this.db.invoices.find((i) => i.id === idOrNumber || i.invoiceNumber === idOrNumber);
  }

  public generateFinalInvoice(params: {
    studentId: string;
    dueDate?: string;
    notes?: string;
  }): Invoice {
    const student = this.getStudentById(params.studentId);
    if (!student) throw new Error('Student not found');

    const existingInvoice = this.db.invoices.find((i) => i.studentId === student.id);
    if (existingInvoice && existingInvoice.isLocked) {
      throw new Error(`Final invoice ${existingInvoice.invoiceNumber} has already been generated and locked for this student.`);
    }

    const program = this.getProgramById(student.programId);
    const payments = this.db.payments.filter((p) => p.studentId === student.id);
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    const outstanding = student.totalProgramFee - totalPaid;

    const knockedOff = payments.map((p) => ({
      paymentId: p.paymentId,
      receiptNumber: p.receiptNumber,
      date: p.paymentDate,
      amount: p.amount,
      mode: p.paymentMode,
      reference: p.transactionReference,
    }));

    const invSeq = (this.db.counters.invoiceSeq || 0) + 1;
    this.db.counters.invoiceSeq = invSeq;
    const invoiceNumber = `INV-2026-${String(invSeq).padStart(4, '0')}`;
    const id = `INV-${String(invSeq).padStart(2, '0')}`;

    const defaultDueDate = new Date();
    defaultDueDate.setDate(defaultDueDate.getDate() + 10);

    const invoice: Invoice = {
      id,
      invoiceNumber,
      studentId: student.id,
      studentName: student.fullName,
      studentEmail: student.email,
      studentPhone: student.phoneNumber,
      parentName: student.parentName,
      parentPhone: student.parentPhone,
      studentAddress: `${student.address}, ${student.city}, ${student.state}, ${student.country}`,
      programId: student.programId,
      programName: student.programName,
      programType: program?.type || 'Other Event',
      programLocation: program?.location || 'India',
      programDates: program ? `${program.startDate} to ${program.endDate}` : '2026 Season',
      totalFee: student.totalProgramFee,
      paidAmount: totalPaid,
      outstandingBalance: outstanding,
      status: outstanding === 0 ? 'Paid' : totalPaid > 0 ? 'Partially Paid' : 'Generated',
      generatedDate: new Date().toISOString().split('T')[0],
      dueDate: params.dueDate || defaultDueDate.toISOString().split('T')[0],
      generatedBy: this.currentUser.id,
      generatedByName: this.currentUser.name,
      isLocked: true, // finalized invoices are locked from editing
      knockedOffPayments: knockedOff,
      notes:
        params.notes ||
        `Final comprehensive invoice generated upon program completion. Total fee ₹${student.totalProgramFee.toLocaleString(
          'en-IN'
        )} knocked off against ${knockedOff.length} prior payment receipt(s).`,
      createdAt: new Date().toISOString(),
    };

    this.db.invoices.unshift(invoice);

    this.recordAudit({
      action: 'Invoice Generated',
      module: 'Invoices',
      recordId: invoice.id,
      recordTitle: `${invoice.invoiceNumber} for ${student.fullName}`,
      previousValue: null,
      newValue: {
        invoiceNumber: invoice.invoiceNumber,
        totalFee: invoice.totalFee,
        paidKnockedOff: invoice.paidAmount,
        outstanding: invoice.outstandingBalance,
        receiptsCount: knockedOff.length,
      },
      details: `Generated final invoice ${invoice.invoiceNumber}. Automatically adjusted ${knockedOff.length} prior payments (₹${totalPaid.toLocaleString(
        'en-IN'
      )}). Outstanding balance: ₹${outstanding.toLocaleString('en-IN')}`,
    });

    this.saveDatabase(this.db);
    return invoice;
  }

  // --- Payment Reminders ---
  public getReminders(): PaymentReminder[] {
    return [...this.db.reminders];
  }

  public sendReminder(
    reminderId: string,
    channel: 'WhatsApp' | 'Email' | 'SMS',
    customMessage?: string
  ): PaymentReminder {
    const reminder = this.db.reminders.find((r) => r.id === reminderId);
    if (!reminder) throw new Error('Reminder record not found');

    const defaultMsg = `Dear ${reminder.parentName}, reminder from Apex Sports: Installment for ${reminder.studentName} of ₹${reminder.amountDue.toLocaleString('en-IN')} (${reminder.installmentName}) is ${reminder.daysRemainingOrOverdue > 0 ? `${reminder.daysRemainingOrOverdue} days overdue` : 'due on ' + reminder.dueDate}. Please remit via: https://apexsports.org/pay`;

    const logEntry = {
      id: `RLOG-${Date.now()}`,
      sentAt: new Date().toISOString(),
      sentBy: this.currentUser.name,
      channel,
      recipientPhone: reminder.parentPhone || reminder.studentPhone,
      recipientEmail: reminder.studentEmail,
      message: customMessage || defaultMsg,
      status: 'Delivered' as const,
    };

    reminder.reminderCount = (reminder.reminderCount || 0) + 1;
    reminder.lastReminderSentAt = logEntry.sentAt;
    if (!reminder.logs) reminder.logs = [];
    reminder.logs.unshift(logEntry);

    this.recordAudit({
      action: 'Payment Reminder Sent',
      module: 'Reminders',
      recordId: reminder.id,
      recordTitle: `Reminder sent to ${reminder.parentName} for ${reminder.studentName}`,
      previousValue: { count: reminder.reminderCount - 1 },
      newValue: { count: reminder.reminderCount, channel, time: logEntry.sentAt },
      details: `Delivered ${channel} reminder to ${logEntry.recipientPhone} for ₹${reminder.amountDue.toLocaleString('en-IN')}.`,
    });

    this.saveDatabase(this.db);
    return reminder;
  }

  private refreshRemindersForStudent(studentId: string) {
    const student = this.getStudentById(studentId);
    if (!student) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const today = new Date(todayStr);

    const installments = this.db.installments.filter((i) => i.studentId === student.id);
    const pendingIns = installments.filter((i) => i.amount > (i.paidAmount || 0));

    // Keep each installment's reminder history (count, last sent, logs) across refreshes
    const previous = new Map(
      this.db.reminders.filter((r) => r.studentId === student.id).map((r) => [r.installmentId, r])
    );

    // Remove old active reminders for this student
    this.db.reminders = this.db.reminders.filter((r) => r.studentId !== student.id);

    if (pendingIns.length === 0) {
      // Student is fully paid
      return;
    }

    pendingIns.forEach((ins) => {
      const due = new Date(ins.dueDate);
      const diffTime = today.getTime() - due.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      let status: PaymentReminder['status'] = 'Upcoming';
      if (diffDays > 0) status = 'Overdue';
      else if (diffDays === 0) status = 'Due Today';
      else status = 'Upcoming';

      const reminder: PaymentReminder = {
        id: `REM-${ins.id}`,
        studentId: student.id,
        studentName: student.fullName,
        studentPhone: student.phoneNumber,
        studentEmail: student.email,
        parentName: student.parentName,
        parentPhone: student.parentPhone,
        programId: student.programId,
        programName: student.programName,
        installmentId: ins.id,
        installmentName: ins.installmentName,
        amountDue: ins.amount - (ins.paidAmount || 0),
        dueDate: ins.dueDate,
        daysRemainingOrOverdue: diffDays,
        status,
        reminderCount: previous.get(ins.id)?.reminderCount || 0,
        lastReminderSentAt: previous.get(ins.id)?.lastReminderSentAt,
        logs: previous.get(ins.id)?.logs || [],
      };

      this.db.reminders.push(reminder);
    });
  }

  private refreshAllInstallmentAndReminderStatuses() {
    const todayStr = new Date().toISOString().split('T')[0];
    const today = new Date(todayStr);

    this.db.installments.forEach((ins) => {
      ins.status = this.calculateInstallmentStatus(ins.dueDate, ins.paidAmount || 0, ins.amount);
    });

    this.db.students.forEach((s) => {
      this.refreshRemindersForStudent(s.id);
    });

    this.saveDatabase(this.db);
  }

  // --- Dashboard Metrics & Analytics ---
  public getDashboardMetrics(filterProgramId?: string): DashboardMetrics {
    let students = this.db.students;
    let programs = this.db.programs;
    let payments = this.db.payments;
    let installments = this.db.installments;

    if (filterProgramId && filterProgramId !== 'all') {
      students = students.filter((s) => s.programId === filterProgramId);
      programs = programs.filter((p) => p.id === filterProgramId);
      payments = payments.filter((p) => p.programId === filterProgramId);
      installments = installments.filter((i) => i.programId === filterProgramId);
    }

    const totalFeeValue = students.reduce((sum, s) => sum + s.totalProgramFee, 0);
    const totalReceived = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalOutstanding = Math.max(0, totalFeeValue - totalReceived);
    const collectionRate = totalFeeValue > 0 ? Math.round((totalReceived / totalFeeValue) * 100) : 0;

    const todayStr = new Date().toISOString().split('T')[0];

    let upcomingCount = 0;
    let upcomingAmount = 0;
    let overdueCount = 0;
    let overdueAmount = 0;
    let dueTodayCount = 0;
    let dueTodayAmount = 0;

    installments.forEach((ins) => {
      const pending = ins.amount - (ins.paidAmount || 0);
      if (pending > 0) {
        if (ins.dueDate < todayStr) {
          overdueCount++;
          overdueAmount += pending;
        } else if (ins.dueDate === todayStr) {
          dueTodayCount++;
          dueTodayAmount += pending;
        } else {
          upcomingCount++;
          upcomingAmount += pending;
        }
      }
    });

    // Program collections
    const programCollections = this.db.programs.map((prog) => {
      const progStudents = this.db.students.filter((s) => s.programId === prog.id);
      const progPayments = this.db.payments.filter((p) => p.programId === prog.id);
      const progTotalFee = progStudents.reduce((sum, s) => sum + s.totalProgramFee, 0);
      const progReceived = progPayments.reduce((sum, p) => sum + p.amount, 0);
      return {
        programId: prog.id,
        programName: prog.name,
        type: prog.type,
        totalFee: progTotalFee,
        received: progReceived,
        outstanding: Math.max(0, progTotalFee - progReceived),
        studentCount: progStudents.length,
      };
    });

    // Monthly collection trend
    const monthMap: Record<string, number> = {};
    payments.forEach((p) => {
      const monthYear = p.paymentDate.slice(0, 7); // YYYY-MM
      monthMap[monthYear] = (monthMap[monthYear] || 0) + p.amount;
    });

    const monthlyCollections = Object.keys(monthMap)
      .sort()
      .map((k) => {
        const [year, month] = k.split('-');
        const dateObj = new Date(parseInt(year), parseInt(month) - 1, 1);
        const label = dateObj.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        return {
          month: label,
          amount: monthMap[k],
        };
      });

    // Payment Mode Breakdown
    const modeMap: Record<PaymentMode, { amount: number; count: number }> = {
      'Bank Transfer / NEFT / RTGS / IMPS': { amount: 0, count: 0 },
      Razorpay: { amount: 0, count: 0 },
      'QR Code': { amount: 0, count: 0 },
      Cash: { amount: 0, count: 0 },
      Other: { amount: 0, count: 0 },
    };

    payments.forEach((p) => {
      if (modeMap[p.paymentMode]) {
        modeMap[p.paymentMode].amount += p.amount;
        modeMap[p.paymentMode].count += 1;
      }
    });

    const paymentModeBreakdown = Object.entries(modeMap).map(([mode, data]) => ({
      mode: mode as PaymentMode,
      amount: data.amount,
      count: data.count,
      percentage: totalReceived > 0 ? Math.round((data.amount / totalReceived) * 100) : 0,
    }));

    // Fully paid students
    const fullyPaidStudentsCount = students.filter((s) => {
      const paid = this.db.payments.filter((p) => p.studentId === s.id).reduce((sum, p) => sum + p.amount, 0);
      return paid >= s.totalProgramFee;
    }).length;

    return {
      totalPrograms: programs.length,
      activePrograms: programs.filter((p) => p.status === 'Active').length,
      totalStudents: students.length,
      totalFeeValue,
      totalReceived,
      totalOutstanding,
      collectionRate,
      upcomingPaymentsCount: upcomingCount,
      upcomingPaymentsAmount: upcomingAmount,
      overduePaymentsCount: overdueCount,
      overduePaymentsAmount: overdueAmount,
      dueTodayCount,
      dueTodayAmount,
      fullyPaidStudentsCount,
      programCollections,
      monthlyCollections,
      paymentModeBreakdown,
    };
  }
}

// Global Singleton Instance
export const dbStore = new DBStore();
