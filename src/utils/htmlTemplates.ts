import { Payment, Student, VanSettings } from '../types/domain';
import { formatDateDisplay, formatINR, formatMonthLabel } from './formatters';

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
  const modeLabel =
    payment.paymentMode === 'upi'
      ? 'UPI'
      : payment.paymentMode === 'bank_transfer'
      ? 'Bank Transfer'
      : payment.paymentMode === 'cash'
      ? 'Cash'
      : 'Other';

  const deptYear = student
    ? `${escapeHtml(student.department)} (${escapeHtml(student.academicYear)})`
    : '-';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, sans-serif; color: #172033; padding: 28px; background: #fff; }
    .box { border: 1.5px solid #142B4A; border-radius: 12px; padding: 24px; max-width: 620px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #142B4A; padding-bottom: 14px; margin-bottom: 18px; }
    .title { font-size: 20px; font-weight: 700; color: #142B4A; margin: 0; }
    .sub { font-size: 12px; color: #64748B; margin-top: 4px; }
    .badge { background: ${payment.status === 'completed' ? '#ECFDF5' : '#FEF2F2'}; color: ${
    payment.status === 'completed' ? '#059669' : '#DC2626'
  }; padding: 6px 12px; border-radius: 999px; font-weight: 700; font-size: 12px; height: fit-content; }
    .demo { background: #FEF3C7; color: #92400E; padding: 6px 10px; border-radius: 6px; font-size: 11px; margin-bottom: 14px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    td { padding: 8px 4px; border-bottom: 1px solid #E2E8F0; font-size: 13px; }
    td.label { color: #64748B; width: 42%; }
    td.val { font-weight: 600; text-align: right; }
    .total { font-size: 18px; font-weight: 700; color: #142B4A; }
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
      <tr><td class="label">Register Number</td><td class="val">${escapeHtml(student?.registerNumber ?? '-')}</td></tr>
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
    body { font-family: Arial, sans-serif; color: #172033; padding: 24px; }
    h1 { color: #142B4A; margin-bottom: 4px; font-size: 20px; }
    p { color: #64748B; margin-top: 0; font-size: 12px; }
    .banner { background: #FEF3C7; color: #92400E; padding: 6px 10px; border-radius: 6px; font-size: 11px; margin-bottom: 12px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
    th { background: #142B4A; color: #FFFFFF; text-align: left; padding: 8px; }
    td { border-bottom: 1px solid #E2E8F0; padding: 8px; }
    tr:nth-child(even) td { background: #F8FAFC; }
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
   <Interior ss:Color="#142B4A" ss:Pattern="Solid"/>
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
