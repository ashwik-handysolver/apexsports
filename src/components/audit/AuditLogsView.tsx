import React, { useState } from 'react';
import { ChevronRight, Lock, ScrollText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AuditLog } from '../../types';
import { Avatar, Badge, Card, EmptyState, PageHeader, SearchInput, Select, cx } from '../ui';
import { formatDateTime, timeAgo } from '../../utils/formatters';

const MODULES: AuditLog['module'][] = ['Programs', 'Students', 'Fee Plans', 'Installments', 'Payments', 'Receipts', 'Invoices', 'Reminders', 'Settings', 'System'];

const pretty = (v: AuditLog['previousValue']) => {
  if (v === null || v === undefined || v === '') return null;
  return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
};

export const AuditLogsView: React.FC = () => {
  const { auditLogs } = useApp();
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const filtered = auditLogs.filter(
    (log) =>
      (module === 'all' || log.module === module) &&
      (!q || [log.action, log.recordId, log.recordTitle, log.userName, log.details].some((f) => f?.toLowerCase().includes(q)))
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit log"
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            Insights · <Lock className="w-3 h-3" aria-hidden /> Append-only record
          </span>
        }
        description="Every change to fees, payments and records, with who made it and when."
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput placeholder="Action, record ID or person" value={search} onChange={(e) => setSearch(e.target.value)} containerClassName="flex-1 sm:max-w-sm" />
        <Select value={module} onChange={(e) => setModule(e.target.value)} className="sm:w-48">
          <option value="all">All areas</option>
          {MODULES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </Select>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={ScrollText} title="No entries found" />
        ) : (
          <ul>
            {filtered.map((log) => {
              const open = openId === log.id;
              const before = pretty(log.previousValue);
              const after = pretty(log.newValue);
              return (
                <li key={log.id} className="border-b border-zinc-100 last:border-0">
                  <button
                    onClick={() => setOpenId(open ? null : log.id)}
                    className="w-full flex items-start gap-3 px-5 py-3 text-left hover:bg-zinc-50/70 transition-colors"
                  >
                    <Avatar name={log.userName} size="sm" className="mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] text-zinc-900">
                        <span className="font-medium">{log.userName}</span> <span className="text-zinc-600">{log.action.toLowerCase()}</span>
                      </p>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">{log.recordTitle}</p>
                    </div>
                    <span className="hidden sm:inline-flex">
                      <Badge tone="neutral" dot={false}>
                        {log.module}
                      </Badge>
                    </span>
                    <span className="text-xs text-zinc-500 w-20 text-right shrink-0 pt-0.5" title={formatDateTime(log.timestamp)}>
                      {timeAgo(log.timestamp)}
                    </span>
                    <ChevronRight className={cx('w-4 h-4 text-zinc-300 shrink-0 mt-0.5 transition-transform', open && 'rotate-90')} />
                  </button>
                  {open && (
                    <div className="px-5 pb-4 pl-[60px] space-y-3 text-[13px]">
                      <dl className="grid grid-cols-[100px_1fr] gap-y-1">
                        <dt className="text-zinc-500">When</dt>
                        <dd className="text-zinc-900">{formatDateTime(log.timestamp)}</dd>
                        <dt className="text-zinc-500">Role</dt>
                        <dd className="text-zinc-900 capitalize">{log.userRole}</dd>
                        <dt className="text-zinc-500">Record</dt>
                        <dd className="font-mono text-xs text-zinc-900 pt-0.5">{log.recordId}</dd>
                        {log.details && (
                          <>
                            <dt className="text-zinc-500">Details</dt>
                            <dd className="text-zinc-700">{log.details}</dd>
                          </>
                        )}
                      </dl>
                      {(before || after) && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {before && (
                            <div>
                              <p className="text-xs text-zinc-500 mb-1">Before</p>
                              <pre className="text-xs font-mono bg-red-50/60 text-red-900 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">{before}</pre>
                            </div>
                          )}
                          {after && (
                            <div>
                              <p className="text-xs text-zinc-500 mb-1">After</p>
                              <pre className="text-xs font-mono bg-emerald-50/60 text-emerald-900 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">{after}</pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
};
