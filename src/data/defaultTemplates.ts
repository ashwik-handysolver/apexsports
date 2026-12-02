import { MessageTemplate } from '../types';

/** Starter templates. Admins can edit, add or delete them under Settings → Message templates. */
export const DEFAULT_TEMPLATES: MessageTemplate[] = [
  {
    id: 'TPL-FRIENDLY',
    name: 'Friendly reminder',
    channels: ['whatsapp', 'email'],
    subject: 'Fee reminder for {{studentName}} · {{installmentName}}',
    body:
      'Hi {{parentName}},\n\n' +
      'A gentle reminder that {{amountDue}} for {{studentName}} ({{installmentName}}, {{programName}}) is {{dueStatus}}.\n\n' +
      'You can pay by UPI to {{upiId}} or bank transfer to {{bankName}}, A/c {{accountNumber}}, IFSC {{ifscCode}}.\n' +
      "I've attached the invoice for your reference.\n\n" +
      'Thank you,\n{{orgName}}\n{{orgPhone}}',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'TPL-OVERDUE',
    name: 'Overdue notice',
    channels: ['whatsapp', 'email'],
    subject: 'Overdue: {{amountDue}} for {{studentName}}',
    body:
      'Dear {{parentName}},\n\n' +
      'Our records show {{amountDue}} for {{studentName}} ({{installmentName}}) was due on {{dueDate}} and is now {{daysOverdue}} days overdue. ' +
      'The total balance on the account is {{balance}}.\n\n' +
      'Please clear the payment at the earliest via UPI {{upiId}}, or reply here if you have already paid so we can update our records. The invoice is attached.\n\n' +
      'Regards,\n{{signatoryName}}\n{{orgName}}',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'TPL-DUE-TODAY',
    name: 'Due today',
    channels: ['whatsapp'],
    subject: 'Due today: {{installmentName}} for {{studentName}}',
    body:
      'Hi {{parentName}}, {{installmentName}} of {{amountDue}} for {{studentName}} is due today ({{dueDate}}). ' +
      'UPI: {{upiId}}. Invoice attached. Thank you! {{orgName}}',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

/** Fields that can be inserted into a template, with a description for the editor. */
export const TEMPLATE_FIELDS: { key: string; label: string }[] = [
  { key: 'parentName', label: 'Parent name' },
  { key: 'studentName', label: 'Student name' },
  { key: 'studentId', label: 'Student ID' },
  { key: 'programName', label: 'Programme' },
  { key: 'installmentName', label: 'Instalment' },
  { key: 'amountDue', label: 'Amount due' },
  { key: 'dueDate', label: 'Due date' },
  { key: 'dueStatus', label: 'Due status (e.g. "12 days overdue")' },
  { key: 'daysOverdue', label: 'Days overdue' },
  { key: 'balance', label: 'Total balance' },
  { key: 'invoiceNumber', label: 'Invoice number' },
  { key: 'orgName', label: 'Academy name' },
  { key: 'orgPhone', label: 'Academy phone' },
  { key: 'upiId', label: 'UPI ID' },
  { key: 'bankName', label: 'Bank' },
  { key: 'accountNumber', label: 'Account number' },
  { key: 'ifscCode', label: 'IFSC' },
  { key: 'signatoryName', label: 'Signatory' },
];
