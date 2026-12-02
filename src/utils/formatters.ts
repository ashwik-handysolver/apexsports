export function formatCurrency(amount: number = 0, symbol: string = '₹'): string {
  const rounded = Math.round(amount || 0);
  return `${rounded < 0 ? '-' : ''}${symbol}${Math.abs(rounded).toLocaleString('en-IN')}`;
}

// Short Indian-style amounts for KPIs: ₹9.4L, ₹1.2Cr, ₹85K
export function formatCompact(amount: number = 0, symbol: string = '₹'): string {
  const n = Math.abs(amount || 0);
  const sign = amount < 0 ? '-' : '';
  const trim = (v: number) => (v >= 100 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, ''));
  if (n >= 1e7) return `${sign}${symbol}${trim(n / 1e7)}Cr`;
  if (n >= 1e5) return `${sign}${symbol}${trim(n / 1e5)}L`;
  if (n >= 1e3) return `${sign}${symbol}${trim(n / 1e3)}K`;
  return `${sign}${symbol}${Math.round(n)}`;
}

export function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

// Whole days from today to the date: negative = past, 0 = today, positive = future
export function daysFromToday(dateString?: string): number {
  if (!dateString) return 0;
  const d = new Date(dateString.slice(0, 10) + 'T00:00:00');
  const t = new Date(todayISO() + 'T00:00:00');
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

export function relativeDue(dateString?: string): string {
  const d = daysFromToday(dateString);
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  if (d > 1) return `Due in ${d} days`;
  if (d === -1) return '1 day overdue';
  return `${Math.abs(d)} days overdue`;
}

export function timeAgo(isoString?: string): string {
  if (!isoString) return '—';
  const diff = Date.now() - new Date(isoString).getTime();
  if (isNaN(diff)) return '—';
  const m = Math.round(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return formatDate(isoString);
}

export function shortMode(mode: string): string {
  if (mode.startsWith('Bank Transfer')) return 'Bank transfer';
  if (mode === 'QR Code') return 'UPI / QR';
  return mode;
}

export function formatDate(dateString?: string): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export function formatDateTime(isoString?: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return isoString;
  }
}

// Convert INR number to words for official receipts and invoices
export function numberToWordsINR(num: number): string {
  if (num === 0) return 'Zero Rupees Only';
  const a = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n: number): string {
    let str = '';
    if (n > 99) {
      str += a[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n > 19) {
      str += b[Math.floor(n / 10)] + ' ' + a[n % 10];
    } else {
      str += a[n];
    }
    return str.trim();
  }

  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = num;

  let res = '';
  if (crore > 0) res += inWords(crore) + ' Crore ';
  if (lakh > 0) res += inWords(lakh) + ' Lakh ';
  if (thousand > 0) res += inWords(thousand) + ' Thousand ';
  if (hundred > 0) res += inWords(hundred);

  return `Rupees ${res.trim()} Only`;
}
