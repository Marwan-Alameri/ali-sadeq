export type ReportCell = string | number;
export type ReportDocument = { title: string; subtitle: string; headers: string[]; rows: ReportCell[][] };
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function csvCell(value: ReportCell) {
  const text = String(value);
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function exportCSV(report: ReportDocument, filename: string) {
  const rows = [[report.title], [report.subtitle], report.headers, ...report.rows];
  download(new Blob(['\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`);
}
export async function exportExcel(report: ReportDocument, filename: string) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook(); book.creator = 'محلات علي صادق';
  const sheet = book.addWorksheet('التقرير', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 4 }] });
  sheet.addRow([report.title]); sheet.addRow([report.subtitle]); sheet.addRow([]); sheet.addRow(report.headers);
  report.rows.forEach(row => sheet.addRow(row));
  sheet.columns.forEach((column, i) => { column.width = i === 0 ? 27 : 23; });
  sheet.eachRow(row => { row.height = 26; row.eachCell(cell => { cell.font = { name: 'Arial', size: 11 }; cell.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true }; if (typeof cell.value === 'number') cell.numFmt = '#,##0.00;(#,##0.00);"-"'; }); });
  sheet.getRow(4).font = { name: 'Arial', bold: true, size: 11 };
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: report.headers.length } };
  const buffer = await book.xlsx.writeBuffer();
  download(new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${filename}.xlsx`);
}
export async function createReportPDF(report: ReportDocument) {
  const { jsPDF } = await import('jspdf');
  const response = await fetch('/fonts/report.ttf'); if (!response.ok) throw new Error('تعذر تحميل خط التقرير');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = ''; for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const doc = new jsPDF({ orientation: report.headers.length > 5 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  doc.addFileToVFS('Report.ttf', btoa(binary)); doc.addFont('Report.ttf', 'Report', 'normal'); doc.setFont('Report');
  const width = doc.internal.pageSize.getWidth(), height = doc.internal.pageSize.getHeight();
  const arabic = (s: string) => doc.processArabic(s);
  doc.setFontSize(16); doc.text(arabic(report.title), width - 12, 16, { align: 'right' });
  doc.setFontSize(9); doc.text(arabic(report.subtitle), width - 12, 24, { align: 'right' });
  const col = (width - 24) / report.headers.length;
  let y = 36;
  doc.setFontSize(8);
  const line = (row: ReportCell[]) => {
    const wrapped = row.map(cell => doc.splitTextToSize(arabic(String(cell)), col - 4) as string[]);
    const size = Math.max(...wrapped.map(x => x.length)) * 4 + 4;
    if (y + size > height - 16) { doc.addPage(); y = 18; }
    wrapped.forEach((text, i) => { const right = width - 12 - i * col; doc.rect(right - col, y - 4, col, size); doc.text(text, right - 2, y, { align: 'right' }); });
    y += size;
  };
  line(report.headers); report.rows.forEach(line);
  for (let i = 1; i <= doc.getNumberOfPages(); i++) { doc.setPage(i); doc.text(`${i} / ${doc.getNumberOfPages()}`, 12, height - 8); }
  return doc;
}
export async function exportPDF(report: ReportDocument, filename: string) {
  const doc = await createReportPDF(report); download(doc.output('blob'), `${filename}.pdf`);
}