/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar, SIDEBAR_FULL, SIDEBAR_RAIL } from './components/common/Sidebar';
import { Header } from './components/common/Header';
import { MobileTabBar } from './components/common/MobileTabBar';
import { ToastContainer } from './components/common/ToastContainer';
import { CommandMenu } from './components/common/CommandMenu';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageSkeleton } from './components/common/PageSkeleton';
import { cx } from './components/ui';
import { DashboardView } from './components/dashboard/DashboardView';
import { ProgramModal } from './components/programs/ProgramModal';
import { ProgramDetailDrawer } from './components/programs/ProgramDetailDrawer';
import { StudentEnrollModal } from './components/students/StudentEnrollModal';
import { RecordPaymentModal } from './components/payments/RecordPaymentModal';
import { PaymentReceiptViewer } from './components/receipts/PaymentReceiptViewer';
import { GenerateInvoiceModal } from './components/invoices/GenerateInvoiceModal';
import { FinalInvoiceViewer } from './components/invoices/FinalInvoiceViewer';
import { Program } from './types';

// Screens other than the dashboard load on first visit; the skeleton shows while they do.
const named = <T extends Record<string, any>>(loader: () => Promise<T>, name: keyof T) =>
  lazy(() => loader().then((m) => ({ default: m[name] as React.ComponentType<any> })));

const ProgramListView = named(() => import('./components/programs/ProgramListView'), 'ProgramListView');
const StudentListView = named(() => import('./components/students/StudentListView'), 'StudentListView');
const StudentDetailView = named(() => import('./components/students/StudentDetailView'), 'StudentDetailView');
const EnrollmentsView = named(() => import('./components/enrollments/EnrollmentsView'), 'EnrollmentsView');
const FeePlansView = named(() => import('./components/fee-plans/FeePlansView'), 'FeePlansView');
const InstallmentsTimelineView = named(() => import('./components/installments/InstallmentsTimelineView'), 'InstallmentsTimelineView');
const PaymentListView = named(() => import('./components/payments/PaymentListView'), 'PaymentListView');
const ReceiptListView = named(() => import('./components/receipts/ReceiptListView'), 'ReceiptListView');
const InvoiceListView = named(() => import('./components/invoices/InvoiceListView'), 'InvoiceListView');
const RemindersView = named(() => import('./components/reminders/RemindersView'), 'RemindersView');
const ReportsView = named(() => import('./components/reports/ReportsView'), 'ReportsView');
const AuditLogsView = named(() => import('./components/audit/AuditLogsView'), 'AuditLogsView');
const UsersView = named(() => import('./components/users/UsersView'), 'UsersView');
const SettingsView = named(() => import('./components/settings/SettingsView'), 'SettingsView');

const AppContent: React.FC = () => {
  const {
    currentTab,
    setCurrentTab,
    selectedStudentId,
    setSelectedStudentId,
    setSelectedProgramId,
    selectedReceiptId,
    setSelectedReceiptId,
    selectedInvoiceId,
    setSelectedInvoiceId,
  } = useApp();
  const { canEdit } = useAuth();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // Pinned sidebar preference survives reloads (per browser); falls back to unpinned
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('apex.sidebarPinned') === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebarPin = () =>
    setSidebarPinned((v) => {
      try {
        localStorage.setItem('apex.sidebarPinned', v ? '0' : '1');
      } catch {
        /* storage unavailable: keep it for this visit only */
      }
      return !v;
    });
  const [isCommandOpen, setIsCommandOpen] = useState(false);

  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [recordPaymentStudentId, setRecordPaymentStudentId] = useState<string | null>(null);

  const [isEnrollStudentOpen, setIsEnrollStudentOpen] = useState(false);
  const [isProgramModalOpen, setIsProgramModalOpen] = useState(false);
  const [programToEdit, setProgramToEdit] = useState<Program | null>(null);
  const [openProgramId, setOpenProgramId] = useState<string | null>(null);

  const [isGenerateInvoiceOpen, setIsGenerateInvoiceOpen] = useState(false);
  const [generateInvoiceStudentId, setGenerateInvoiceStudentId] = useState<string | null>(null);

  const handleOpenRecordPayment = (studentId?: string) => {
    setRecordPaymentStudentId(studentId || null);
    setIsRecordPaymentOpen(true);
  };

  const handleOpenGenerateInvoice = (studentId?: string) => {
    setGenerateInvoiceStudentId(studentId || null);
    setIsGenerateInvoiceOpen(true);
  };

  const handleOpenCreateProgram = () => {
    setProgramToEdit(null);
    setIsProgramModalOpen(true);
  };

  const handleEditProgram = (program: Program) => {
    setOpenProgramId(null);
    setProgramToEdit(program);
    setIsProgramModalOpen(true);
  };

  const showProgramStudents = (programId: string) => {
    setOpenProgramId(null);
    setSelectedProgramId(programId);
    setSelectedStudentId(null);
    setCurrentTab('students');
  };

  const openStudent = (studentId: string) => {
    setOpenProgramId(null);
    setSelectedStudentId(studentId);
    setCurrentTab('students');
  };

  const openEnroll = () => {
    setOpenProgramId(null);
    setIsEnrollStudentOpen(true);
  };

  const anySheetOpen =
    isRecordPaymentOpen ||
    isEnrollStudentOpen ||
    isProgramModalOpen ||
    isGenerateInvoiceOpen ||
    !!openProgramId ||
    !!selectedReceiptId ||
    !!selectedInvoiceId;

  // Keyboard: Ctrl/Cmd+K search, P record payment, N enroll student
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((v) => !v);
        return;
      }
      const target = e.target as HTMLElement;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
      if (typing || e.metaKey || e.ctrlKey || e.altKey || isCommandOpen || anySheetOpen || !canEdit) return;
      if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handleOpenRecordPayment();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setIsEnrollStudentOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCommandOpen, anySheetOpen, canEdit]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentTab, selectedStudentId]);

  return (
    <div className="min-h-screen flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow-pop">
        Skip to content
      </a>

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenSearch={() => setIsCommandOpen(true)}
        pinned={sidebarPinned}
        onTogglePin={toggleSidebarPin}
      />

      <div
        className="flex-1 flex flex-col min-w-0 lg:pl-[var(--content-offset)] transition-[padding] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]"
        style={{ ['--content-offset' as any]: `${sidebarPinned ? SIDEBAR_FULL : SIDEBAR_RAIL}px` }}
      >
        {/* Header bar: sticks to the top, content scrolls beneath */}
        <div className="no-print sticky top-0 z-30">
        <Header
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenRecordPayment={() => handleOpenRecordPayment()}
          onOpenEnrollStudent={() => setIsEnrollStudentOpen(true)}
          onOpenSearch={() => setIsCommandOpen(true)}
        />
        </div>

        <main
          id="main"
          // The dashboard's greeting runs edge to edge; every other screen sits in a centred column
          className={cx('flex-1 w-full px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pt-6 lg:pb-12', currentTab !== 'dashboard' && 'max-w-[1360px] mx-auto')}
        >
          <ErrorBoundary resetKey={`${currentTab}-${selectedStudentId}`}>
            <Suspense fallback={<PageSkeleton />}>
              {/* Re-keyed per screen so each visit replays the staggered entrance */}
              <div key={`${currentTab}-${selectedStudentId ?? ''}`} className="page-reveal">
              {currentTab === 'dashboard' && (
                <DashboardView
                  onOpenRecordPayment={(sId) => handleOpenRecordPayment(sId)}
                  onOpenEnrollStudent={() => setIsEnrollStudentOpen(true)}
                  onSelectReceipt={(id) => setSelectedReceiptId(id)}
                  onSelectStudent={openStudent}
                  onSelectInvoice={(id) => setSelectedInvoiceId(id)}
                  onOpenProgram={setOpenProgramId}
                />
              )}

              {currentTab === 'programs' && (
                <ProgramListView
                  onOpenCreateProgram={handleOpenCreateProgram}
                  onEditProgram={handleEditProgram}
                  onSelectProgram={showProgramStudents}
                  onOpenProgram={setOpenProgramId}
                />
              )}

              {currentTab === 'enrollments' && (
                <EnrollmentsView onNewEnrollment={openEnroll} onSelectStudent={openStudent} onOpenProgram={setOpenProgramId} />
              )}

              {currentTab === 'students' &&
                (selectedStudentId ? (
                  <StudentDetailView
                    studentId={selectedStudentId}
                    onBack={() => setSelectedStudentId(null)}
                    onOpenRecordPayment={(sId: string) => handleOpenRecordPayment(sId)}
                    onOpenGenerateInvoice={(sId: string) => handleOpenGenerateInvoice(sId)}
                    onSelectReceipt={(rId: string) => setSelectedReceiptId(rId)}
                    onSelectInvoice={(invId: string) => setSelectedInvoiceId(invId)}
                  />
                ) : (
                  <StudentListView
                    onSelectStudent={(id: string) => setSelectedStudentId(id)}
                    onOpenEnrollStudent={() => setIsEnrollStudentOpen(true)}
                    onOpenRecordPayment={(sId?: string) => handleOpenRecordPayment(sId)}
                  />
                ))}

              {currentTab === 'fee-plans' && <FeePlansView />}

              {currentTab === 'installments' && (
                <InstallmentsTimelineView onOpenRecordPayment={(sId: string) => handleOpenRecordPayment(sId)} onSelectStudent={openStudent} />
              )}

              {currentTab === 'payments' && (
                <PaymentListView onOpenRecordPayment={() => handleOpenRecordPayment()} onSelectReceipt={(rId: string) => setSelectedReceiptId(rId)} />
              )}

              {currentTab === 'receipts' && (
                <ReceiptListView onSelectReceipt={(rId: string) => setSelectedReceiptId(rId)} onOpenRecordPayment={() => handleOpenRecordPayment()} />
              )}

              {currentTab === 'invoices' && (
                <InvoiceListView
                  onSelectInvoice={(invId: string) => setSelectedInvoiceId(invId)}
                  onOpenGenerateInvoice={() => handleOpenGenerateInvoice()}
                  onOpenRecordPayment={(sId: string) => handleOpenRecordPayment(sId)}
                />
              )}

              {currentTab === 'reminders' && (
                <RemindersView onSelectStudent={openStudent} onOpenRecordPayment={(sId: string) => handleOpenRecordPayment(sId)} />
              )}

              {currentTab === 'reports' && <ReportsView />}
              {currentTab === 'audit' && <AuditLogsView />}
              {currentTab === 'users' && <UsersView />}
              {currentTab === 'settings' && <SettingsView />}
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <MobileTabBar onRecordPayment={() => handleOpenRecordPayment()} onOpenMenu={() => setIsSidebarOpen(true)} />

      <ProgramDetailDrawer
        programId={openProgramId}
        onClose={() => setOpenProgramId(null)}
        onEdit={handleEditProgram}
        onSelectStudent={openStudent}
        onEnroll={openEnroll}
        onViewStudents={showProgramStudents}
      />

      <RecordPaymentModal
        isOpen={isRecordPaymentOpen}
        onClose={() => setIsRecordPaymentOpen(false)}
        preselectedStudentId={recordPaymentStudentId}
        onPaymentSuccess={(receiptId) => setSelectedReceiptId(receiptId)}
      />

      <StudentEnrollModal isOpen={isEnrollStudentOpen} onClose={() => setIsEnrollStudentOpen(false)} onSuccess={openStudent} />

      <ProgramModal isOpen={isProgramModalOpen} onClose={() => setIsProgramModalOpen(false)} programToEdit={programToEdit} />

      <GenerateInvoiceModal
        isOpen={isGenerateInvoiceOpen}
        onClose={() => setIsGenerateInvoiceOpen(false)}
        preselectedStudentId={generateInvoiceStudentId}
        onInvoiceSuccess={(invId) => setSelectedInvoiceId(invId)}
      />

      <PaymentReceiptViewer receiptId={selectedReceiptId} onClose={() => setSelectedReceiptId(null)} />

      <FinalInvoiceViewer invoiceId={selectedInvoiceId} onClose={() => setSelectedInvoiceId(null)} />

      <CommandMenu
        open={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onRecordPayment={() => handleOpenRecordPayment()}
        onEnrollStudent={() => setIsEnrollStudentOpen(true)}
        onCreateProgram={handleOpenCreateProgram}
        onGenerateInvoice={() => handleOpenGenerateInvoice()}
      />

      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AuthProvider>
  );
}
