import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { sanitizeCsvCell } from './formatters';
import { buildExcelWorkbookXml } from './htmlTemplates';

export {
  buildExcelWorkbookXml,
  buildMonthlyBusBillHtml,
  buildPaymentReceiptHtml,
  buildReportTableHtml,
} from './htmlTemplates';

export async function printHtmlAsPdf(html: string): Promise<void> {
  await Print.printAsync({ html });
}

export async function exportHtmlAsPdfAndShare(html: string, title: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: title,
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function exportCsvAndShare(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): Promise<string> {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ];
  const csvContent = lines.join('\n');
  const file = new File(Paths.cache, filename);
  file.write(csvContent);
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: `Share ${filename}`,
    });
  }
  return file.uri;
}

export async function exportExcelAndShare(
  filename: string,
  sheetTitle: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): Promise<string> {
  const xml = buildExcelWorkbookXml(sheetTitle, headers, rows);
  const file = new File(Paths.cache, filename);
  file.write(xml);
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/vnd.ms-excel',
      dialogTitle: `Share ${filename}`,
    });
  }
  return file.uri;
}
