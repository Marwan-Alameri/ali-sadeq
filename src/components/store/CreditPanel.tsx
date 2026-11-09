import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ReportDownloads } from './ReportDownloads';
import type { Tables } from '@/integrations/supabase/types';
import type { ReportDocument } from '@/lib/report-export';
import { z } from 'zod';
const money = z.coerce.number().positive().max(1000000000).refine(v=>Math.round(v*100)===v*100,'منزلتان عشريتان فقط');
const n=(v:number)=>v.toLocaleString('en-US',{maximumFractionDigits:2});
const status:Record<string,string>={pending:'قيد الدراسة',approved:'معتمد',rejected:'مرفوض',suspended:'موقوف'};
export function CreditPanel({userId, merchant=false, platform=false}:{userId:string;merchant?:boolean;platform?:boolean}) {
  const [accounts,setAccounts]=useState<Tables<'credit_accounts'>[]>([]),[profiles,setProfiles]=useState<Tables<'profiles'>[]>([]),[ledger,setLedger]=useState<Tables<'credit_ledger'>[]>([]);
  const [selected,setSelected]=useState(userId),[limit,setLimit]=useState(''),[amount,setAmount]=useState(''),[reference,setReference]=useState(''),[note,setNote]=useState('');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
  const [orderNumbers,setOrderNumbers]=useState<Record<string,string>>({});
  const manager=merchant||platform;
  const load=async()=>{
    setError('');
    try {
      let q=supabase.from('credit_accounts').select('*').order('updated_at',{ascending:false}); if(!manager) q=q.eq('user_id',userId);
      const {data,error}=await q; if(error) throw error; setAccounts(data||[]);
      if(manager){const {data,error}=await supabase.from('profiles').select('*').order('full_name');if(error)throw error;setProfiles(data||[]);}
      let l=supabase.from('credit_ledger').select('*').order('created_at').order('id');if(!manager)l=l.eq('user_id',userId);
      const all:Tables<'credit_ledger'>[]=[];
      for(let offset=0;;offset+=1000){const {data,error}=await l.range(offset,offset+999);if(error)throw error;all.push(...(data||[]));if((data||[]).length<1000)break;}
      setLedger(all);
      const ids=[...new Set(all.map(e=>e.order_id).filter((id):id is string=>!!id))];
      const numbers:Record<string,string>={};
      for(let i=0;i<ids.length;i+=100){const {data,error}=await supabase.from('orders').select('id,order_number').in('id',ids.slice(i,i+100));if(error)throw error;data?.forEach(o=>{numbers[o.id]=o.order_number;});}
      setOrderNumbers(numbers);setLoaded(true);
    }catch(e){setError(e instanceof Error?e.message:'تعذر التحميل');}
  };
  useEffect(()=>{void load();},[userId,manager]);
  const account=accounts.find(a=>a.user_id===selected);
  const name=(id:string)=>{const p=profiles.find(p=>p.id===id);return p?.shop_name||p?.full_name||id;};
  let balance=0;
  const entries=ledger.filter(l=>l.user_id===selected);
  const report:ReportDocument={title:`كشف حساب الآجل — ${manager?name(selected):'العميل'}`,subtitle:`${new Date().toLocaleDateString('ar-YE')} — العملة YER — السقف ${n(Number(account?.credit_limit||0))}`,headers:['التاريخ','الحركة','المرجع','دين YER','سداد / تسوية YER','الرصيد YER'],rows:entries.map(l=>{balance+=l.kind==='debt'?Number(l.amount):-Number(l.amount);return[new Date(l.created_at).toLocaleString('en-GB',{timeZone:'Asia/Aden'}),l.kind==='debt'?'فاتورة آجل':l.kind==='payment'?'سداد':'إلغاء دين',l.order_id?(orderNumbers[l.order_id]||l.reference):l.reference,l.kind==='debt'?Number(l.amount):0,l.kind==='debt'?0:Number(l.amount),balance];})};
  const action=async(kind:'request'|'limit'|'approve'|'reject'|'pay')=>{
    setBusy(true);setError('');
    try{
      let result;
      if(kind==='request'||kind==='limit'){const value=money.parse(limit);result=kind==='request'?await supabase.rpc('request_credit',{p_user:selected,p_limit:value}):await supabase.rpc('set_credit_limit',{p_user:selected,p_limit:value});}
      else if(kind==='pay'){const value=money.parse(amount),ref=z.string().trim().min(3).max(100).parse(reference);if(!confirm('هل تأكدت من استلام هذا السداد فعلياً؟'))return;result=await supabase.rpc('record_credit_payment',{p_user:selected,p_amount:value,p_reference:ref});}
      else {if(!platform)throw new Error('الاعتماد لإدارة المنصة حصراً');result=await supabase.rpc('review_credit',{p_user:selected,p_approve:kind==='approve',p_note:z.string().max(1000).parse(note)});}
      if(result.error)throw result.error;setAmount('');setReference('');await load();
    }catch(e){setError(e instanceof z.ZodError?'أدخل مبلغاً موجباً ومرجعاً صحيحاً.':e instanceof Error?e.message:'تعذر حفظ العملية');}finally{setBusy(false);}
  };
  return <section className="space-y-5 text-foreground"><div className="flex justify-between flex-wrap gap-3"><h2 className="font-bold text-2xl">حسابات الآجل</h2><Button variant="outline" onClick={load}>تحديث</Button></div>
    {error&&<p role="alert" className="text-destructive">{error}</p>}
    {manager&&<div className="flex flex-wrap gap-3 items-end border-y border-border py-4"><label className="space-y-1 min-w-0 max-w-full"><span className="block text-sm">العميل</span><select aria-label="عميل الآجل" className="bg-background border border-input rounded-md p-2 max-w-full" value={selected} onChange={e=>{setSelected(e.target.value);const a=accounts.find(a=>a.user_id===e.target.value);setLimit(String(a?.requested_limit||a?.credit_limit||''));}}><option value="">اختر العميل</option>{profiles.map(p=><option key={p.id} value={p.id}>{p.shop_name||p.full_name||p.id}</option>)}</select></label><label className="space-y-1"><span className="block text-sm">السقف الائتماني YER</span><input aria-label="السقف الائتماني" type="number" min="1" max="1000000000" value={limit} onChange={e=>setLimit(e.target.value)} className="bg-background border border-input rounded-md p-2 w-44"/></label><Button disabled={busy||!selected} onClick={()=>action(platform&&account?.status==='approved'?'limit':'request')}>{platform&&account?.status==='approved'?'حفظ السقف المعتمد':account?.status==='approved'?'طلب تعديل السقف':'تقديم طلب اعتماد'}</Button></div>}
    {manager&&accounts.length>0&&<div className="overflow-x-auto"><table className="w-full text-sm text-right"><thead className="bg-muted"><tr><th className="p-3">العميل</th><th>الحالة</th><th>السقف YER</th><th>الدين YER</th><th/></tr></thead><tbody>{accounts.map(a=><tr key={a.user_id} className="border-b border-border"><td className="p-3">{name(a.user_id)}</td><td>{status[a.status]}</td><td>{n(Number(a.credit_limit))}</td><td>{n(Number(a.balance))}</td><td><Button size="sm" variant="ghost" onClick={()=>{setSelected(a.user_id);setLimit(String(a.credit_limit));}}>كشف الحساب</Button></td></tr>)}</tbody></table></div>}
    {account?<>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 border-y border-border py-4">{[['الحالة',status[account.status]],['السقف YER',n(Number(account.credit_limit))],['الدين YER',n(Number(account.balance))],['المتاح YER',n(Math.max(0,Number(account.credit_limit)-Number(account.balance)))]].map(([k,v])=><div key={k}><p className="text-sm text-muted-foreground">{k}</p><strong className="text-lg">{v}</strong></div>)}</div>
      {account.requested_limit!==null&&<p className="text-sm">سقف مقترح بانتظار مراجعة المنصة: <b>{n(Number(account.requested_limit))} YER</b></p>}
      {platform&&<div className="flex flex-wrap gap-2"><input aria-label="ملاحظات دراسة الآجل" value={note} maxLength={1000} onChange={e=>setNote(e.target.value)} placeholder="ملاحظات الدراسة" className="border border-input bg-background rounded-md p-2"/><Button disabled={busy} onClick={()=>action('approve')}>اعتماد من المنصة</Button><Button disabled={busy} variant="destructive" onClick={()=>action('reject')}>{account.status==='approved'&&account.requested_limit!==null?'رفض تعديل السقف':'رفض / إيقاف الآجل'}</Button></div>}
      {account.review_note&&<p className="text-sm text-muted-foreground">ملاحظات الدراسة: {account.review_note}</p>}
      {manager&&<div className="flex flex-wrap gap-3 items-end"><label><span className="block text-sm">السداد YER</span><input aria-label="مبلغ السداد" value={amount} onChange={e=>setAmount(e.target.value)} type="number" min="0.01" step="0.01" className="border border-input bg-background rounded-md p-2 w-40"/></label><label><span className="block text-sm">مرجع السداد</span><input aria-label="مرجع السداد" value={reference} maxLength={100} onChange={e=>setReference(e.target.value)} className="border border-input bg-background rounded-md p-2"/></label><Button disabled={busy} onClick={()=>action('pay')}>تسجيل السداد المستلم</Button></div>}
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold text-lg">الديون والسدادات</h3><ReportDownloads report={report} filename={`credit-statement-${selected}`}/></div>
      <div className="overflow-x-auto"><table className="w-full text-sm text-right"><thead className="bg-muted"><tr>{report.headers.map(h=><th key={h} className="p-3 whitespace-nowrap">{h}</th>)}</tr></thead><tbody>{report.rows.map((r,i)=><tr key={i} className="border-b border-border">{r.map((v,j)=><td key={j} className="p-3 whitespace-nowrap">{typeof v==='number'?n(v):v}</td>)}</tr>)}</tbody></table>{!entries.length&&<p className="py-6 text-muted-foreground">لا توجد حركات حتى الآن.</p>}</div>
    </>:loaded&&<p className="text-muted-foreground">لا يوجد حساب آجل للعميل المحدد.</p>}
  </section>;
}