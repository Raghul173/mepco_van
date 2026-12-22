export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(Math.round(safe));
  const str = abs.toString();
  if (str.length <= 3) {
    return `${isNeg ? '-' : ''}₹${str}`;
  }
  const lastThree = str.slice(-3);
  const rest = str.slice(0, -3);
  const formattedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${isNeg ? '-' : ''}₹${formattedRest},${lastThree}`;
}

export function formatMonthLabel(billingMonth: string): string {
  const parts = billingMonth.split('-');
  if (parts.length !== 2) return billingMonth;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(year)) return billingMonth;
  return `${months[monthIdx]} ${year}`;
}

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return '-';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthName = months[Number(m) - 1] ?? m;
  return `${d} ${monthName} ${y}`;
}

export function getCurrentBillingMonth(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getNextBillingMonth(billingMonth: string): string {
  const [yStr, mStr] = billingMonth.split('-');
  let y = Number(yStr);
  let m = Number(mStr) + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getPreviousBillingMonth(billingMonth: string): string {
  const [yStr, mStr] = billingMonth.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getTodayIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeDisplay(date = new Date()): string {
  const hours24 = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${minutes} ${ampm}`;
}

export function buildDueDate(billingMonth: string, dueDay: number): string {
  const clampedDay = Math.max(1, Math.min(28, Math.round(dueDay)));
  return `${billingMonth}-${String(clampedDay).padStart(2, '0')}`;
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const escaped = raw.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatPaymentMode(mode: string): string {
  const trimmed = mode.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'upi') return 'GPay / UPI';
  if (lower === 'cash') return 'Cash';
  if (lower === 'bank_transfer') return 'Bank Transfer';
  if (lower === 'other') return 'Other';
  return trimmed || '-';
}
