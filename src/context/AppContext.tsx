import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { dbStore } from '../services/dbStore';
import { Program, Student, Payment, PaymentReceipt, Invoice, PaymentReminder, AuditLog, OrgSettings, Installment } from '../types';

export type NavigationTab =
  | 'dashboard'
  | 'programs'
  | 'students'
  | 'enrollments'
  | 'fee-plans'
  | 'installments'
  | 'payments'
  | 'receipts'
  | 'invoices'
  | 'reminders'
  | 'reports'
  | 'audit'
  | 'users'
  | 'settings';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message: string;
}

interface AppContextType {
  currentTab: NavigationTab;
  setCurrentTab: (tab: NavigationTab) => void;
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
  selectedProgramId: string | null;
  setSelectedProgramId: (id: string | null) => void;
  selectedReceiptId: string | null;
  setSelectedReceiptId: (id: string | null) => void;
  selectedInvoiceId: string | null;
  setSelectedInvoiceId: (id: string | null) => void;
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], title: string, message: string) => void;
  removeToast: (id: string) => void;
  programs: Program[];
  students: Student[];
  payments: Payment[];
  receipts: PaymentReceipt[];
  invoices: Invoice[];
  reminders: PaymentReminder[];
  installments: Installment[];
  auditLogs: AuditLog[];
  settings: OrgSettings;
  refreshData: () => void;
  resetDatabase: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentTab, setCurrentTab] = useState<NavigationTab>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // State loaded from dbStore
  const [programs, setPrograms] = useState<Program[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<OrgSettings>(dbStore.getSettings());

  const syncState = useCallback(() => {
    setPrograms(dbStore.getPrograms());
    setStudents(dbStore.getStudents());
    setPayments(dbStore.getPayments());
    setReceipts(dbStore.getReceipts());
    setInvoices(dbStore.getInvoices());
    setReminders(dbStore.getReminders());
    setInstallments(dbStore.getInstallments());
    setAuditLogs(dbStore.getAuditLogs());
    setSettings(dbStore.getSettings());
  }, []);

  useEffect(() => {
    syncState();
    const unsub = dbStore.subscribe(() => {
      syncState();
    });
    return unsub;
  }, [syncState]);

  const addToast = (type: ToastMessage['type'], title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const resetDatabase = () => {
    dbStore.resetToSeedData();
    syncState();
    addToast('info', 'System Reset', 'Demo data successfully re-initialized to default state.');
  };

  return (
    <AppContext.Provider
      value={{
        currentTab,
        setCurrentTab,
        selectedStudentId,
        setSelectedStudentId,
        selectedProgramId,
        setSelectedProgramId,
        selectedReceiptId,
        setSelectedReceiptId,
        selectedInvoiceId,
        setSelectedInvoiceId,
        toasts,
        addToast,
        removeToast,
        programs,
        students,
        payments,
        receipts,
        invoices,
        reminders,
        installments,
        auditLogs,
        settings,
        refreshData: syncState,
        resetDatabase,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
