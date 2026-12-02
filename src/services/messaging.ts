/**
 * Reminder messages: fill a template from a student's record, build WhatsApp / Gmail links,
 * and draw a fee invoice as a PNG that can be copied to the clipboard and pasted into the chat.
 * Read-only: nothing here changes data. Sending is logged by the caller through dbStore.sendReminder.
 */
import { Installment, Invoice, MessageTemplate, OrgSettings, PaymentReminder, Student } from '../types';
import { daysFromToday, formatCurrency, formatDate } from '../utils/formatters';

export interface MessageContext {
  reminder: PaymentReminder;
  student?: Student;
  installments: Installment[];
  invoice?: Invoice;
  balance: number;
  settings: OrgSettings;
}

/* ---------------- Template filling ---------------- */

export const buildVariables = (ctx: MessageContext): Record<string, string> => {
  const { reminder: r, student: s, settings: o } = ctx;
  const days = -daysFromToday(r.dueDate);
  const dueStatus = days > 1 ? `${days} days overdue` : days === 1 ? '1 day overdue' : days === 0 ? 'due today' : `due on ${formatDate(r.dueDate)}`;
  return {
    parentName: r.parentName || s?.parentName || 'Parent',
    studentName: r.studentName,
    studentId: s?.studentId || '',
    programName: r.programName,
    installmentName: r.installmentName,
    amountDue: formatCurrency(r.amountDue),
    dueDate: formatDate(r.dueDate),
    dueStatus,
    daysOverdue: String(Math.max(0, days)),
    balance: formatCurrency(ctx.balance),
    invoiceNumber: ctx.invoice?.invoiceNumber || referenceFor(ctx),
    orgName: o.orgName,
    orgPhone: o.phone,
    upiId: o.upiId,
    bankName: o.bankName,
    accountNumber: o.accountNumber,
    ifscCode: o.ifscCode,
    signatoryName: o.authorizedSignatoryName,
  };
};

/** Replaces {{key}} with its value. Unknown keys stay visible so a typo is easy to spot. */
export const fillTemplate = (text: string, vars: Record<string, string>) =>
  text.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, key) => (key in vars ? vars[key] : whole));

export const referenceFor = (ctx: MessageContext) =>
  `FEE-${(ctx.student?.studentId || ctx.reminder.studentId).replace(/^STU-/, '')}-${ctx.reminder.installmentId.split('-').pop()}`;

/* ---------------- Recipients and links ---------------- */

/** Indian numbers without a country code get 91 in front; wa.me needs digits only. */
export const normalisePhone = (raw?: string) => {
  let d = (raw || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d;
};

export const whatsappLink = (phone: string, text: string) => `https://wa.me/${normalisePhone(phone)}?text=${encodeURIComponent(text)}`;

export const gmailLink = (to: string, subject: string, body: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const templatesFor = (templates: MessageTemplate[], channel: 'whatsapp' | 'email') => templates.filter((t) => t.channels.includes(channel));

/* ---------------- Invoice image ---------------- */

const W = 1240;
const PAD = 80;
const C = {
  ink: '#151816',
  muted: '#62625c',
  line: '#dedbd1',
  soft: '#f6f5f0',
  band: '#0b2b1e',
  gold: '#c8f04c',
  leaf: '#1f5a3e',
  rust: '#b73a25',
  amber: '#d69a1d',
  white: '#ffffff',
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const roundRect = (x: CanvasRenderingContext2D, left: number, top: number, w: number, h: number, r: number) => {
  x.beginPath();
  x.moveTo(left + r, top);
  x.arcTo(left + w, top, left + w, top + h, r);
  x.arcTo(left + w, top + h, left, top + h, r);
  x.arcTo(left, top + h, left, top, r);
  x.arcTo(left, top, left + w, top, r);
  x.closePath();
};

/** Draws the student's fee invoice (schedule, amount due, how to pay, signature) and returns a PNG. */
export async function renderInvoiceImage(ctx: MessageContext): Promise<Blob> {
  const { reminder: r, student: s, settings: o, installments } = ctx;
  await Promise.all(['700 30px "Barlow Condensed"', '400 20px Manrope', '700 20px Manrope', '500 20px "IBM Plex Mono"'].map((f) => document.fonts.load(f).catch(() => null)));
  const signature = o.signatureImage ? await loadImage(o.signatureImage) : null;

  const rows = [...installments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const H = 1180 + rows.length * 58;
  const canvas = document.createElement('canvas');
  const scale = 1.5; // crisp when zoomed in a chat
  canvas.width = W * scale;
  canvas.height = H * scale;
  const x = canvas.getContext('2d')!;
  x.scale(scale, scale);

  const sans = (w: number, size: number) => `${w} ${size}px Manrope, sans-serif`;
  const display = (size: number) => `700 ${size}px "Barlow Condensed", Manrope, sans-serif`;
  const mono = (size: number, w = 500) => `${w} ${size}px "IBM Plex Mono", monospace`;
  const text = (t: string, left: number, top: number, font: string, color = C.ink, align: CanvasTextAlign = 'left') => {
    x.font = font;
    x.fillStyle = color;
    x.textAlign = align;
    x.fillText(t, left, top);
  };

  // Paper
  x.fillStyle = C.white;
  x.fillRect(0, 0, W, H);

  // Header band with the brand mark
  x.fillStyle = C.band;
  x.fillRect(0, 0, W, 200);
  x.fillStyle = C.gold;
  x.fillRect(0, 200, W, 6);
  roundRect(x, PAD, 56, 72, 72, 14);
  x.fillStyle = C.leaf;
  x.fill();
  x.beginPath();
  x.moveTo(PAD + 36, 72);
  x.lineTo(PAD + 62, 116);
  x.lineTo(PAD + 49, 116);
  x.lineTo(PAD + 36, 92);
  x.lineTo(PAD + 23, 116);
  x.lineTo(PAD + 10, 116);
  x.closePath();
  x.fillStyle = C.gold;
  x.fill();

  text(o.orgName, PAD + 96, 84, sans(700, 26), C.white);
  text(o.legalEntityName, PAD + 96, 112, sans(400, 17), '#b9c9bf');
  text(`GSTIN ${o.gstin}  ·  PAN ${o.pan}  ·  ${o.phone}`, PAD + 96, 138, sans(400, 15), '#b9c9bf');
  text('FEE INVOICE', W - PAD, 96, display(30), C.gold, 'right');
  text(ctx.invoice?.invoiceNumber || referenceFor(ctx), W - PAD, 128, mono(18), C.white, 'right');
  text(`Issued ${formatDate(new Date().toISOString())}`, W - PAD, 156, sans(400, 16), '#b9c9bf', 'right');

  // Bill to / programme
  let y = 268;
  text('BILL TO', PAD, y, sans(700, 14), C.muted);
  text('PROGRAMME', W / 2 + 20, y, sans(700, 14), C.muted);
  y += 32;
  text(r.parentName || s?.parentName || '', PAD, y, sans(700, 22));
  text(r.programName.length > 46 ? r.programName.slice(0, 45) + '…' : r.programName, W / 2 + 20, y, sans(700, 20));
  y += 28;
  text(`for ${r.studentName}${s ? `  ·  ${s.studentId}` : ''}`, PAD, y, sans(400, 18), C.muted);
  text(s?.paymentPlan || '', W / 2 + 20, y, sans(400, 18), C.muted);
  y += 26;
  text([r.parentPhone || r.studentPhone, r.studentEmail].filter(Boolean).join('  ·  '), PAD, y, sans(400, 16), C.muted);

  // Amount due now
  y += 40;
  const overdue = daysFromToday(r.dueDate) < 0;
  const dueToday = daysFromToday(r.dueDate) === 0;
  roundRect(x, PAD, y, W - PAD * 2, 150, 22);
  x.fillStyle = C.soft;
  x.fill();
  x.fillStyle = overdue ? C.rust : dueToday ? C.amber : C.leaf;
  x.fillRect(PAD, y + 22, 6, 106);
  text('AMOUNT DUE NOW', PAD + 40, y + 46, sans(700, 14), C.muted);
  text(formatCurrency(r.amountDue), PAD + 40, y + 104, display(48), C.ink);
  text(r.installmentName, PAD + 40, y + 134, sans(400, 17), C.muted);
  const pill = overdue ? `OVERDUE · ${-daysFromToday(r.dueDate)} DAYS` : dueToday ? 'DUE TODAY' : 'UPCOMING';
  x.font = sans(700, 15);
  const pw = x.measureText(pill).width + 36;
  roundRect(x, W - PAD - 40 - pw, y + 30, pw, 34, 17);
  x.fillStyle = overdue ? '#fbebe7' : dueToday ? '#fbf2dc' : '#e8f0ea';
  x.fill();
  text(pill, W - PAD - 40 - pw / 2, y + 53, sans(700, 15), overdue ? C.rust : dueToday ? '#855b00' : C.leaf, 'center');
  text(`Due ${formatDate(r.dueDate)}`, W - PAD - 40, y + 104, sans(700, 22), C.ink, 'right');
  text(`Balance on account ${formatCurrency(ctx.balance)}`, W - PAD - 40, y + 134, sans(400, 17), C.muted, 'right');

  // Instalment schedule
  y += 200;
  text('PAYMENT SCHEDULE', PAD, y, sans(700, 14), C.muted);
  y += 20;
  const cols = [PAD + 16, 560, 760, 920, W - PAD - 16];
  x.fillStyle = C.band;
  roundRect(x, PAD, y, W - PAD * 2, 46, 10);
  x.fill();
  text('Instalment', cols[0], y + 30, sans(700, 15), C.white);
  text('Due date', cols[1], y + 30, sans(700, 15), C.white);
  text('Amount', cols[2] + 120, y + 30, sans(700, 15), C.white, 'right');
  text('Paid', cols[3] + 110, y + 30, sans(700, 15), C.white, 'right');
  text('Balance', cols[4], y + 30, sans(700, 15), C.white, 'right');
  y += 46;
  rows.forEach((ins, i) => {
    if (i % 2 === 1) {
      x.fillStyle = '#f6f5f0';
      x.fillRect(PAD, y, W - PAD * 2, 58);
    }
    const bal = Math.max(0, ins.amount - (ins.paidAmount || 0));
    const isThis = ins.id === r.installmentId;
    const name = ins.installmentName.length > 34 ? ins.installmentName.slice(0, 33) + '…' : ins.installmentName;
    text(name, cols[0], y + 36, sans(isThis ? 700 : 400, 17), C.ink);
    text(formatDate(ins.dueDate), cols[1], y + 36, sans(400, 17), C.muted);
    text(formatCurrency(ins.amount), cols[2] + 120, y + 36, mono(16), C.ink, 'right');
    text(formatCurrency(ins.paidAmount || 0), cols[3] + 110, y + 36, mono(16), C.leaf, 'right');
    text(bal ? formatCurrency(bal) : 'Paid', cols[4], y + 36, mono(16, bal ? 600 : 500), bal ? (ins.dueDate < new Date().toISOString().slice(0, 10) ? C.rust : C.ink) : C.leaf, 'right');
    x.fillStyle = C.line;
    x.fillRect(PAD, y + 57, W - PAD * 2, 1);
    y += 58;
  });

  // Totals
  const fee = s?.totalProgramFee ?? rows.reduce((a, b) => a + b.amount, 0);
  y += 30;
  const tx = W - PAD - 16;
  [
    ['Programme fee', formatCurrency(fee)],
    ['Paid so far', formatCurrency(Math.max(0, fee - ctx.balance))],
  ].forEach(([k, v]) => {
    text(k, tx - 300, y, sans(400, 18), C.muted);
    text(v, tx, y, mono(17), C.ink, 'right');
    y += 32;
  });
  x.fillStyle = C.ink;
  x.fillRect(tx - 300, y - 12, 300, 2);
  y += 22;
  text('Balance outstanding', tx - 300, y, sans(700, 19), C.ink);
  text(formatCurrency(ctx.balance), tx, y, mono(19, 600), C.ink, 'right');

  // How to pay
  y += 60;
  roundRect(x, PAD, y, 620, 170, 18);
  x.strokeStyle = C.line;
  x.lineWidth = 2;
  x.stroke();
  text('HOW TO PAY', PAD + 28, y + 40, sans(700, 14), C.muted);
  text(`UPI  ${o.upiId}`, PAD + 28, y + 76, mono(17, 600), C.ink);
  text(`${o.bankName}  ·  A/c ${o.accountNumber}`, PAD + 28, y + 108, sans(400, 17), C.ink);
  text(`IFSC ${o.ifscCode}  ·  ${o.accountHolderName}`.slice(0, 64), PAD + 28, y + 138, sans(400, 16), C.muted);

  // Signature
  const sx = W - PAD - 300;
  if (signature) {
    const h = 90;
    const w = Math.min(280, (signature.width / signature.height) * h);
    x.drawImage(signature, sx + (300 - w) / 2, y + 10, w, h);
  }
  x.fillStyle = C.ink;
  x.fillRect(sx, y + 110, 300, 1.5);
  text(o.authorizedSignatoryName, sx + 150, y + 138, sans(700, 17), C.ink, 'center');
  text(o.authorizedSignatoryDesignation.slice(0, 40), sx + 150, y + 162, sans(400, 15), C.muted, 'center');

  // Footer
  x.fillStyle = C.soft;
  x.fillRect(0, H - 70, W, 70);
  text(o.invoiceFooterNote.slice(0, 120), W / 2, H - 30, sans(400, 15), C.muted, 'center');

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the invoice image'))), 'image/png'));
}

/**
 * Puts the invoice image on the clipboard. The ClipboardItem takes a promise, so this can be called
 * straight from a click (keeping the browser's permission) while the image is still being drawn.
 */
export async function copyInvoiceImage(image: Promise<Blob>): Promise<boolean> {
  try {
    if (!('ClipboardItem' in window) || !navigator.clipboard?.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
    return true;
  } catch {
    return false;
  }
}

export const downloadBlob = (blob: Blob, name: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
