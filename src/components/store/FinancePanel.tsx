import { useEffect, useState } from 'react';
import { RefreshCw, BarChart3 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ReportDownloads } from './ReportDownloads';
import { MONTHLY_SUBSCRIPTION_USD, isSuccessful, periodBounds } from '@/lib/finance-rules';
import { paymentMethodLabel } from '@/lib/store-rules';
import type { Tables } from '@/integrations/supabase/types';
import type { ReportDocument } from '@/lib/report-export';
type Row = Tables<'orders'> & { order_financials: Tables<'order_financials'> | null };
const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
const labels: Record<string,string> = { awaiting_payment:'بانتظار الدفع', payment_review:'التحقق من الدفع', confirmed:'قيد التجهيز', delivered:'تم التسليم', cancelled:'ملغي' };
export function FinancePanel() {
  const [mode, setMode] = useState<'daily'|'weekly'|'monthly'>('daily');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Aden'}));
  const [rows, setRows] = useState<Row[]>([]), [busy, setBusy] = useState(true), [error, setError] = useState('');
  const load = async () => {
    setBusy(true); setError('');
    try {
      const {data: allowed, error: authError} = await supabase.rpc('is_platform_admin');
      if (authError || !allowed) throw new Error('هذه التقارير لإدارة المنصة حصراً.');
      const {from,to} = periodBounds(date,mode); const all: Row[] = [];
      for (let offset=0;;offset+=1000) {
        const {data,error} = await supabase.from('orders').select('*,order_financials(*)').gte('created_at',from).lt('created_at',to).order('created_at').order('id').range(offset,offset+999);
        if (error) throw error;
        const batch = (data || []) as Row[]; all.push(...batch); if(batch.length<1000) break;
      }
      setRows(all);
    } catch(e) { setError(e instanceof Error ? e.message : 'تعذر تحميل التقارير'); setRows([]); } finally {setBusy(false);}
  };
  useEffect(() => { void load(); }, [date,mode]);
  const successful = rows.filter(o => isSuccessful(o.status));
  const tracked = successful.filter(o => o.order_financials);
  const commission = (method: string) => tracked.filter(o => method === 'credit' ? o.payment_method === 'credit' : o.payment_method !== 'credit').reduce((a,o) => a + Number(o.order_financials?.commission_yer || 0),0);
  const cash = commission('haseb'), credit = commission('credit'), total = cash+credit;
  const sales = successful.reduce((a,o)=>a+Number(o.total_yer),0);
  const title = mode==='daily'?'كشف العمولات اليومي':mode==='weekly'?'المطابقة الأسبوعية':'مطالبة شهرية — محلات علي صادق';
  const report: ReportDocument = { title, subtitle: `${date} — توقيت اليمن — ${mode==='monthly' ? `رقم المطالبة AS-PL-${date.slice(0,7)} — ` : ''}المبالغ YER، والاشتراك USD مستقل`,
    headers:['رقم الفاتورة','التاريخ','الحالة','الدفع','الإجمالي YER','النسبة','صافي التاجر YER','عائد المنصة YER'],
    rows: rows.map(o => { const f=o.order_financials, success=isSuccessful(o.status); return [o.order_number,new Date(o.created_at).toLocaleString('en-GB',{timeZone:'Asia/Aden'}),labels[o.status]||o.status,paymentMethodLabel(o.payment_method),Number(o.total_yer),f?`${Number(f.rate_yer)*100}%`:'غير مسجلة',success&&f?Number(f.base_yer):0,success&&f?Number(f.commission_yer):0]; }) };
  const activity: Record<string,{orders:number;sales:number;cancelled:number}> = {};
  rows.forEach(o => { const day=new Date(o.created_at).toLocaleDateString('en-CA',{timeZone:'Asia/Aden'}); activity[day] ||= {orders:0,sales:0,cancelled:0}; activity[day].orders++; if(isSuccessful(o.status)) activity[day].sales+=Number(o.total_yer); if(o.status==='cancelled') activity[day].cancelled++; });
  const merchantNet = tracked.reduce((sum,o)=>sum+Number(o.order_financials?.base_yer||0),0);
  report.rows.push(['إجمالي المبيعات الناجحة','','','',sales, '',merchantNet,total]);
  if(successful.length!==tracked.length) report.rows.push(['فواتير بلا سجل عمولة',successful.length-tracked.length,'غير مشمولة في صافي التاجر وعائد المنصة','','','','','']);
  if(mode!=='daily') {
    report.rows.push(['النشاط اليومي','اليوم','الطلبات','الملغاة','المبيعات الناجحة','','','']);
    Object.entries(activity).forEach(([day,a]) => report.rows.push(['نشاط الطلبات',day,a.orders,a.cancelled,a.sales,'','','']));
    report.rows.push(['الطلبات الناجحة',successful.length,'الملغاة',rows.filter(o=>o.status==='cancelled').length,'قيد الانتظار',rows.length-successful.length-rows.filter(o=>o.status==='cancelled').length,'','']);
  }
  if(mode==='monthly') report.rows.push(['عمولات الدفع البنكي','','','','','','',cash],['عمولات الآجل','','','','','','',credit],['الاشتراك الشهري USD','','','','','','',MONTHLY_SUBSCRIPTION_USD],['المستحق للشركة YER','','','','','','',total],['المستحق للشركة USD','','','','','','',MONTHLY_SUBSCRIPTION_USD]);
  return <section className="space-y-6 text-foreground">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold flex gap-2 items-center"><BarChart3 /> مالية المنصة</h2><p className="text-sm text-muted-foreground">محلات علي صادق · توقيت اليمن</p></div><Button variant="outline" onClick={load} disabled={busy}><RefreshCw className="size-4"/> تحديث</Button></div>
    <div className="flex flex-wrap gap-2 items-center">{(['daily','weekly','monthly'] as const).map(m=><Button key={m} variant={mode===m?'default':'outline'} onClick={()=>setMode(m)}>{m==='daily'?'يومي':m==='weekly'?'أسبوعي':'شهري'}</Button>)}<label className="text-sm">تاريخ الفترة <input aria-label="تاريخ التقرير" type="date" value={date} onChange={e=>e.target.value && setDate(e.target.value)} className="border border-input rounded-md p-2 bg-background"/></label></div>
    {error?<p role="alert" className="text-destructive">{error}</p>:busy?<p>جاري تحميل التقرير...</p>:<>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-y border-border py-5">{[['مبيعات ناجحة YER',n(sales)],['عائد المنصة YER',n(total)],['طلبات ناجحة',successful.length],['طلبات ملغاة',rows.filter(o=>o.status==='cancelled').length]].map(([label,value])=><div key={String(label)}><p className="text-sm text-muted-foreground">{label}</p><strong className="text-xl">{value}</strong></div>)}</div>
      <div className="flex flex-wrap justify-between gap-3"><h3 className="text-lg font-bold">{title}</h3><ReportDownloads report={report} filename={`platform-${mode}-${date}`}/></div>
      {successful.length!==tracked.length&&<p className="text-destructive text-sm">توجد {successful.length-tracked.length} فواتير قديمة بلا سجل عمولة؛ لم تدخل عمولاتها في المطالبة.</p>}
      <div className="overflow-x-auto"><table className="w-full text-sm text-right"><thead className="bg-muted"><tr>{report.headers.map(h=><th className="p-3 whitespace-nowrap" key={h}>{h}</th>)}</tr></thead><tbody>{report.rows.slice(0,rows.length).map((r,i)=><tr key={i} className="border-b border-border">{r.map((v,j)=><td className="p-3 whitespace-nowrap" key={j}>{typeof v==='number'?n(v):v}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="py-8 text-muted-foreground">لا توجد عمليات خلال هذه الفترة.</p>}</div>
      {mode!=='daily'&&<div className="space-y-3"><h3 className="font-bold">حركة الطلبات اليومية</h3><p className="text-sm text-muted-foreground">العملاء المشترون: {new Set(successful.map(o=>o.user_id)).size} · قيد الانتظار: {rows.length-successful.length-rows.filter(o=>o.status==='cancelled').length}</p>{Object.entries(activity).map(([d,a])=><div key={d} className="flex flex-wrap gap-4 border-b border-border py-2 text-sm"><b>{d}</b><span>{a.orders} طلب</span><span>{a.cancelled} ملغي</span><span>{n(a.sales)} YER مبيعات ناجحة</span></div>)}</div>}
      {mode==='monthly'&&<div className="border-t-2 border-primary pt-5 space-y-2"><h3 className="text-lg font-bold">مطالبة AS-PL-{date.slice(0,7)}</h3><p>عمولات الدفع البنكي: {n(cash)} YER</p><p>عمولات الآجل: {n(credit)} YER</p><p>الخوادم والدعم: {MONTHLY_SUBSCRIPTION_USD} USD</p><p className="font-bold">المستحق للشركة: {n(total)} YER + {MONTHLY_SUBSCRIPTION_USD} USD</p><p className="text-sm text-muted-foreground">الاشتراك منفصل عن العمولة دون تحويل عملة. المطالبة تشمل المؤكد والمسلّم فقط، ولا تثبت تحصيل الشركة للمبلغ.</p></div>}
    </>}
  </section>;
}