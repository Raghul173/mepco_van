import { MonthlyBill, Payment, Student, VanSettings } from '../types/domain';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  formatPaymentMode,
  getTodayIsoDate,
} from './formatters';

export function escapeHtml(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPaymentReceiptHtml(
  payment: Payment,
  student: Student | undefined,
  settings: VanSettings
): string {
  const modeLabel = formatPaymentMode(payment.paymentMode);

  const deptYear = student
    ? `${escapeHtml(student.department)} (${escapeHtml(student.academicYear)})`
    : '-';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, sans-serif; color: #0F172A; padding: 28px; background: #fff; }
    .box { border: 1.5px solid #0284C7; border-radius: 12px; padding: 24px; max-width: 620px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0284C7; padding-bottom: 14px; margin-bottom: 18px; }
    .title { font-size: 20px; font-weight: 700; color: #0284C7; margin: 0; }
    .sub { font-size: 12px; color: #64748B; margin-top: 4px; }
    .badge { background: ${payment.status === 'completed' ? '#E0F2FE' : '#FEE2E2'}; color: ${
    payment.status === 'completed' ? '#0284C7' : '#DC2626'
  }; padding: 6px 12px; border-radius: 999px; font-weight: 700; font-size: 12px; height: fit-content; }
    .demo { background: #E0F2FE; color: #0369A1; padding: 6px 10px; border-radius: 6px; font-size: 11px; margin-bottom: 14px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    td { padding: 8px 4px; border-bottom: 1px solid #E2E8F0; font-size: 13px; }
    td.label { color: #64748B; width: 42%; }
    td.val { font-weight: 600; text-align: right; }
    .total { font-size: 18px; font-weight: 700; color: #0284C7; }
    .footer { margin-top: 20px; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="box">
    <div class="demo">PHASE 1 DEMO RECEIPT — Temporary local demonstration record (not a live cloud receipt)</div>
    <div class="header">
      <div>
        <p class="title">${escapeHtml(settings.vanName)}</p>
        <p class="sub">Vehicle: ${escapeHtml(settings.vehicleNumber)} | Owner: ${escapeHtml(settings.ownerName)} (${escapeHtml(settings.ownerPhone)})</p>
      </div>
      <div class="badge">${payment.status === 'completed' ? 'MANUAL PAYMENT RECEIPT' : 'REVERSED'}</div>
    </div>
    <table>
      <tr><td class="label">Receipt Number</td><td class="val">${escapeHtml(payment.receiptNumber)}</td></tr>
      <tr><td class="label">Student Name</td><td class="val">${escapeHtml(student?.fullName ?? payment.studentId)}</td></tr>
      <tr><td class="label">Department & Year</td><td class="val">${deptYear}</td></tr>
      <tr><td class="label">Billing Month</td><td class="val">${escapeHtml(formatMonthLabel(payment.billingMonth))}</td></tr>
      <tr><td class="label">Payment Date & Time</td><td class="val">${escapeHtml(
        payment.paymentTime
          ? `${formatDateDisplay(payment.paymentDate)}, ${payment.paymentTime}`
          : formatDateDisplay(payment.paymentDate)
      )}</td></tr>
      <tr><td class="label">Payment Mode</td><td class="val">${escapeHtml(modeLabel)}</td></tr>
      ${payment.upiReference ? `<tr><td class="label">Transaction Ref</td><td class="val">${escapeHtml(payment.upiReference)}</td></tr>` : ''}
      <tr><td class="label">Recorded By</td><td class="val">${escapeHtml(payment.recordedBy)}</td></tr>
      <tr><td class="label">Remarks</td><td class="val">${escapeHtml(payment.remarks || '-')}</td></tr>
      <tr><td class="label total">Amount Paid</td><td class="val total">${escapeHtml(formatINR(payment.amount))}</td></tr>
    </table>
    <div class="footer">
      College Van Management System • Manual Payment Acknowledgement
    </div>
  </div>
</body>
</html>`;
}

export function buildReportTableHtml(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][]
): string {
  const th = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = rows
    .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, sans-serif; color: #0F172A; padding: 24px; }
    h1 { color: #0284C7; margin-bottom: 4px; font-size: 20px; }
    p { color: #64748B; margin-top: 0; font-size: 12px; }
    .banner { background: #E0F2FE; color: #0369A1; padding: 6px 10px; border-radius: 6px; font-size: 11px; margin-bottom: 12px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
    th { background: #0284C7; color: #FFFFFF; text-align: left; padding: 8px; }
    td { border-bottom: 1px solid #E2E8F0; padding: 8px; }
    tr:nth-child(even) td { background: #F0F9FF; }
  </style>
</head>
<body>
  <div class="banner">PHASE 1 DEMO REPORT — Local in-memory demonstration dataset</div>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(subtitle)}</p>
  <table>
    <thead><tr>${th}</tr></thead>
    <tbody>${trs}</tbody>
  </table>
</body>
</html>`;
}

export function buildExcelWorkbookXml(
  sheetName: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const safeSheet = escapeHtml(sheetName.slice(0, 31) || 'Report');
  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeHtml(h)}</Data></Cell>`)
    .join('');
  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => `<Cell><Data ss:Type="String">${escapeHtml(cell ?? '')}</Data></Cell>`)
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0284C7" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${safeSheet}">
  <Table>
   <Row>${headerCells}</Row>
   ${bodyRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

export function buildMonthlyBusBillHtml(
  billingMonth: string,
  bills: MonthlyBill[],
  students: Student[],
  settings: VanSettings
): string {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const totalPayable = bills.reduce((s, b) => s + b.totalPayable, 0);
  const totalPaid = bills.reduce((s, b) => s + b.amountPaid, 0);
  const totalPending = bills.reduce((s, b) => s + Math.max(0, b.remainingBalance), 0);

  const rowsHtml = bills
    .map((b, idx) => {
      const stu = studentMap.get(b.studentId);
      const isPaid = b.remainingBalance <= 0;
      const badgeBg = isPaid ? '#E0F2FE' : '#FEE2E2';
      const badgeFg = isPaid ? '#0284C7' : '#DC2626';
      return `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <strong>${escapeHtml(stu?.fullName ?? 'Former Student')}</strong><br />
          <span class="muted">${escapeHtml(stu ? `${stu.department} • ${stu.academicYear}` : '-')}</span>
        </td>
        <td>${escapeHtml(b.stopNameSnapshot)}</td>
        <td class="num">${escapeHtml(formatINR(b.originalFee))}</td>
        <td class="num">${escapeHtml(formatINR(b.carryForwardAmount))}</td>
        <td class="num"><strong>${escapeHtml(formatINR(b.totalPayable))}</strong></td>
        <td class="num">${escapeHtml(formatINR(b.amountPaid))}</td>
        <td class="num">${escapeHtml(formatINR(b.remainingBalance))}</td>
        <td><span class="pill" style="background:${badgeBg};color:${badgeFg};">${isPaid ? 'PAID' : 'PENDING'}</span></td>
      </tr>`;
    })
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, sans-serif; color: #0F172A; padding: 24px; background: #fff; }
    .sheet { border: 2px solid #0284C7; border-radius: 14px; padding: 22px; max-width: 780px; margin: 0 auto; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px dashed #BAE6FD; padding-bottom: 14px; margin-bottom: 16px; }
    .vanName { font-size: 22px; font-weight: 800; color: #0284C7; margin: 0; }
    .meta { font-size: 12px; color: #64748B; margin-top: 4px; line-height: 1.5; }
    .monthTag { background: #E0F2FE; color: #0284C7; border: 1px solid #BAE6FD; padding: 7px 14px; border-radius: 999px; font-size: 12px; font-weight: 800; }
    .summary { display: flex; gap: 10px; margin-bottom: 16px; }
    .sumBox { flex: 1; background: #F0F9FF; border: 1px solid #BAE6FD; border-radius: 10px; padding: 10px 12px; }
    .sumLbl { font-size: 11px; color: #64748B; font-weight: 600; }
    .sumVal { font-size: 17px; font-weight: 800; margin-top: 4px; color: #0F172A; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #0284C7; color: #fff; text-align: left; padding: 9px 7px; font-weight: 700; }
    th.num, td.num { text-align: right; }
    td { padding: 9px 7px; border-bottom: 1px solid #E2E8F0; vertical-align: middle; }
    tr:nth-child(even) td { background: #F5FAFF; }
    .muted { font-size: 10px; color: #64748B; }
    .pill { padding: 3px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; display: inline-block; }
    .footer { margin-top: 18px; border-top: 1.5px dashed #BAE6FD; padding-top: 12px; font-size: 11px; color: #64748B; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <p class="vanName">${escapeHtml(settings.vanName)} — Monthly Bus Bill</p>
        <div class="meta">
          Vehicle No: <strong>${escapeHtml(settings.vehicleNumber)}</strong> &nbsp;|&nbsp;
          Owner: <strong>${escapeHtml(settings.ownerName)}</strong> (${escapeHtml(settings.ownerPhone)})<br />
          ${settings.ownerUpiId ? `UPI ID: <strong>${escapeHtml(settings.ownerUpiId)}</strong>` : ''}
        </div>
      </div>
      <div class="monthTag">${escapeHtml(formatMonthLabel(billingMonth))}</div>
    </div>

    <div class="summary">
      <div class="sumBox">
        <div class="sumLbl">Students Billed</div>
        <div class="sumVal">${bills.length}</div>
      </div>
      <div class="sumBox">
        <div class="sumLbl">Total Bill Amount</div>
        <div class="sumVal">${escapeHtml(formatINR(totalPayable))}</div>
      </div>
      <div class="sumBox">
        <div class="sumLbl">Collected</div>
        <div class="sumVal" style="color:#059669;">${escapeHtml(formatINR(totalPaid))}</div>
      </div>
      <div class="sumBox">
        <div class="sumLbl">Balance Pending</div>
        <div class="sumVal" style="color:${totalPending > 0 ? '#DC2626' : '#059669'};">${escapeHtml(formatINR(totalPending))}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Student</th>
          <th>Pickup Stop</th>
          <th class="num">Fee</th>
          <th class="num">Prev. Bal</th>
          <th class="num">Total Bill</th>
          <th class="num">Paid</th>
          <th class="num">Balance</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="9" style="text-align:center;color:#64748B;">No bills generated for this month.</td></tr>'}
      </tbody>
    </table>

    <div class="footer">
      <span>${escapeHtml(settings.vanName)} • Bus Fee Statement</span>
      <span>Generated on ${escapeHtml(formatDateDisplay(getTodayIsoDate()))}</span>
    </div>
  </div>
</body>
</html>`;
}
