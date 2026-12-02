import React from 'react';
import { Badge, statusMeta } from '../ui';

interface StatusBadgeProps {
  status: string;
  /** Optional display text when the stored status reads poorly (e.g. "Generated" shown as "Open") */
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** Status shown with colour, an icon and a word, so it never depends on colour alone. */
export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, className }) => {
  const meta = statusMeta(label || status);
  return (
    <Badge tone={meta.tone} icon={meta.icon} className={className}>
      {label || status}
    </Badge>
  );
};
