import React from 'react';
import { Check, Minus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { Avatar, Badge, Button, Card, CardHeader, PageHeader, cx } from '../ui';
import { UserRole } from '../../types';

const ROLES: { id: UserRole; label: string; description: string }[] = [
  { id: 'admin', label: 'Admin', description: 'Full access, including organisation and bank settings.' },
  { id: 'accounts', label: 'Accounts', description: 'Day-to-day: enroll students, record payments, send reminders.' },
  { id: 'auditor', label: 'Auditor', description: 'Read-only access to every record and the audit log.' },
];

const PERMISSIONS: { label: string; roles: UserRole[] }[] = [
  { label: 'View dashboard and reports', roles: ['admin', 'accounts', 'auditor'] },
  { label: 'Create and edit programs', roles: ['admin', 'accounts'] },
  { label: 'Enroll students and set fee plans', roles: ['admin', 'accounts'] },
  { label: 'Record payments and issue receipts', roles: ['admin', 'accounts'] },
  { label: 'Issue final invoices', roles: ['admin', 'accounts'] },
  { label: 'Send WhatsApp and email reminders', roles: ['admin', 'accounts'] },
  { label: 'Export reports', roles: ['admin', 'accounts', 'auditor'] },
  { label: 'View audit log', roles: ['admin', 'accounts', 'auditor'] },
  { label: 'Change organisation and bank settings', roles: ['admin'] },
];

const roleTone = { admin: 'violet', accounts: 'blue', auditor: 'amber' } as const;

export const UsersView: React.FC = () => {
  const { users, currentUser, switchUser } = useAuth();
  const { addToast } = useApp();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Administration · access" title="Team & roles" description="Who can see and change fee records." />

      <Card className="overflow-hidden">
        <ul>
          {users.map((u) => {
            const me = u.id === currentUser.id;
            return (
              <li key={u.id} className="flex items-center gap-3 px-5 py-3.5 border-b border-zinc-100 last:border-0">
                <Avatar name={u.name} src={u.avatar} size="md" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-zinc-900">
                    {u.name} {me && <span className="text-zinc-500 font-normal">(you)</span>}
                  </p>
                  <p className="text-xs text-zinc-500 truncate">
                    {u.designation} · {u.email}
                  </p>
                </div>
                <Badge tone={roleTone[u.role]} dot={false} className="capitalize">
                  {u.role}
                </Badge>
                <Button
                  size="xs"
                  variant={me ? 'ghost' : 'secondary'}
                  disabled={me}
                  onClick={() => {
                    switchUser(u);
                    addToast('info', `Signed in as ${u.name}`, `You now have ${u.role} access.`);
                  }}
                  className="w-24"
                >
                  {me ? 'Current' : 'Switch to'}
                </Button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="Permissions" />
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-y border-zinc-200/80 text-xs text-zinc-500">
                <th className="text-left font-medium px-5 h-auto py-2.5">Action</th>
                {ROLES.map((r) => (
                  <th key={r.id} className="font-medium px-4 py-2.5 w-36 text-center">
                    <span className={cx(currentUser.role === r.id && 'text-zinc-900')}>{r.label}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((p) => (
                <tr key={p.label} className="border-b border-zinc-100 last:border-0">
                  <td className="px-5 py-2.5 text-zinc-700">{p.label}</td>
                  {ROLES.map((r) => (
                    <td key={r.id} className={cx('px-4 py-2.5 text-center', currentUser.role === r.id && 'bg-zinc-50')}>
                      {p.roles.includes(r.id) ? (
                        <Check className="w-4 h-4 text-emerald-600 inline" strokeWidth={2.5} />
                      ) : (
                        <Minus className="w-4 h-4 text-zinc-300 inline" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
