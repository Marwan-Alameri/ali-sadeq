import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportCSV, exportExcel, exportPDF, createReportPDF, type ReportDocument } from '@/lib/report-export';
export function ReportDownloads({ report, filename }: { report: ReportDocument; filename: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const run = async (format: 'csv' | 'xlsx' | 'pdf') => {
    setBusy(true); setError('');
    try { if (format === 'csv') exportCSV(report, filename); else if (format === 'xlsx') await exportExcel(report, filename); else await exportPDF(report, filename); }
    catch { setError('تعذر تجهيز التقرير. حاول مرة أخرى.'); } finally { setBusy(false); }
  };
  const print = async () => {
    const win = window.open('', '_blank'); if (!win) { setError('اسمح بفتح نافذة الطباعة.'); return; }
    setBusy(true);
    try { const pdf = await createReportPDF(report); const url = URL.createObjectURL(pdf.output('blob')); win.location.href = url; setTimeout(() => URL.revokeObjectURL(url), 60000); }
    catch { win.close(); setError('تعذر تجهيز الطباعة.'); } finally { setBusy(false); }
  };
  return <div className="flex flex-wrap items-center gap-2">
    {(['xlsx','csv','pdf'] as const).map(f => <Button key={f} variant="outline" size="sm" disabled={busy} onClick={() => run(f)}><Download className="size-4" /> {f === 'xlsx' ? 'Excel' : f.toUpperCase()}</Button>)}
    <Button variant="outline" size="sm" disabled={busy} onClick={print}><Printer className="size-4" /> طباعة</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}